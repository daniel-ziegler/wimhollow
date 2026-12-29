// The music behind the game: every region has quiet songs of its own, which blend into each other as you walk from one to the next. Everyone turns it off and on for themselves, with the note below the map or in the menu.
import { DEEP_RIVER } from '../rules/divided-map';
import type { Land } from '../rules/land';
import { kept } from './ui/pane';
import { musicVolume } from './volume';

/** How loud, next to the files. The sounds of a fight stay well above it. */
const LOUD = 0.22, KEPT = 'music';
/** Opened, the longest song would fill 80 MB. At this rate it is half of that, and it has nothing higher to lose. */
const RATE = 24000;

export type Region = 'meadow' | 'hollow' | 'mountain' | 'shore';
/** Each file holds the last second of the song, the song, and its first second again. So a loop of exactly the song's length fits together wherever it starts, whatever a browser cuts off an MP3's beginning. docs/guide/music.md says how they are made. */
interface Song {
  readonly file: string; readonly region: Region;
  /** How long it is and how long one bar, in seconds. */
  readonly long: number; readonly bar: number;
  /** How many sharps its key has, or flats below 0. Two songs with nearly the same number go well into each other. */
  readonly key: number;
  /** How often it plays before the region's next one. */
  readonly rounds: number;
}
const song = (file: string, region: Region, samples: number, bars: number, key: number, rounds = 2): Song => ({ file: `/music/${file}.mp3`, region, long: samples / 44100, bar: samples / 44100 / bars, key, rounds });
/** The first one is what everyone begins with. */
const SONGS: readonly Song[] = [
  song('calm-theme', 'meadow', 10106905, 80, 1, 1),
  song('meadow-walk', 'meadow', 4656960, 44, -1),
  song('meadow-trees', 'meadow', 4456421, 32, -2),
  song('hollow-tiptoe', 'hollow', 4410000, 40, -2),
  song('hollow-glowing', 'hollow', 4233600, 32, 1),
  song('mountain-heights', 'mountain', 4456421, 32, -1),
  song('mountain-sun', 'mountain', 4704000, 32, -3),
  song('shore-waves', 'shore', 4233600, 64, 2),
  song('shore-low-tide', 'shore', 4345011, 52, 1),
];
/** From one song to the next, in seconds: the old one goes away for `out`, duller and duller, and the new one comes up from `after` on for `into`. Whoever only brushes a border for less than `settle` hears no change, and whoever is back within `back` goes on where the region's song was. */
const BLEND = { settle: 1.2, out: 3, after: 0.8, into: 2.2, back: 90 };

interface Playing { readonly song: Song; readonly source: AudioBufferSourceNode; readonly dull: BiquadFilterNode; readonly gain: GainNode; /** When its first bar was, or would have been. */ readonly from: number; /** When it began to be heard. */ readonly since: number }

class Music {
  /** Whoever had turned the sound off before there was music doesn't get any by surprise. */
  on = kept.read<boolean>(KEPT) ?? !soundIsOff();
  /** For the button and the menu, which show the same. */
  readonly changed: (() => void)[] = [];
  /** Which region you are in, given the one whose songs play now. */
  where: (now: Region | null) => Region = () => 'meadow';
  private audio: AudioContext | null = null;
  private out!: GainNode;
  private begun = false;
  private playing: Playing | null = null;
  private busy = false;
  /** The region that you are in and don't hear yet, and since when. */
  private entered: { region: Region; at: number } | null = null;
  /** Where each song was when it went away. */
  private readonly left = new Map<Song, { at: number; into: number }>();
  /** No connection: when to try again. */
  private again = 0;

  /** The world shows. Browsers allow no sound before the first press, so it waits for one. */
  begin() {
    if (this.begun) return;
    this.begun = true;
    for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) addEventListener(type, () => { if (this.audio?.state !== 'running') this.go(); }, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => this.go());
    setInterval(() => this.look(), 500);
    if (navigator.userActivation?.hasBeenActive) this.go();
  }
  toggle() {
    this.on = !this.on; kept.write(KEPT, this.on);
    this.go();
    for (const changed of this.changed) changed();
  }

  /** Plays, or rests where it is, as it should be now: it rests while muted and while nobody sees the page. */
  private go() {
    if (!this.begun || typeof AudioContext === 'undefined') return;
    if (!this.on || document.hidden) { void this.audio?.suspend(); return; }
    if (!this.audio) { this.audio = new AudioContext(); this.out = this.audio.createGain(); this.out.gain.value = LOUD; this.out.connect(musicVolume.speakers(this.audio)); }
    void this.audio.resume().then(() => this.look());
  }
  /** Whether another song should come now. All its times are the sound's own, which stand still while it rests. */
  private look() {
    const { audio, playing } = this;
    if (!audio || audio.state !== 'running' || this.busy || audio.currentTime < this.again) return;
    const now = audio.currentTime, region = this.where(playing?.song.region ?? null);
    if (!playing) { void this.change(SONGS.find(s => s.region === region)!, () => audio.currentTime); return; }
    if (region !== playing.song.region) {
      if (this.entered?.region !== region) this.entered = { region, at: now };
      if (now - this.entered.at < BLEND.settle) return;
      this.entered = null;
      // At the next bar, so that nothing is cut off in the middle.
      void this.change(this.fitting(region, playing.song, now), () => { const soon = audio.currentTime + 0.1; return playing.from + Math.ceil((soon - playing.from) / playing.song.bar) * playing.song.bar; });
      return;
    }
    this.entered = null;
    // After its last round, where the song would begin again: it is quiet there, and so is every song's beginning.
    const { song } = playing, end = playing.from + Math.max(1, Math.ceil((playing.since - playing.from) / song.long + song.rounds - 0.5)) * song.long;
    if (now < end - 8) return;
    const own = SONGS.filter(s => s.region === region), next = own[(own.indexOf(song) + 1) % own.length]!;
    void this.change(next, () => Math.max(audio.currentTime + 0.1, end - BLEND.after));
  }
  /** The region's song that you were just hearing, or else the one whose key is closest to what plays. */
  private fitting(region: Region, from: Song, now: number) {
    const own = SONGS.filter(s => s.region === region), just = own.find(s => now - (this.left.get(s)?.at ?? -Infinity) < BLEND.back);
    return just ?? own.reduce((best, s) => { const a = Math.abs(s.key - from.key), b = Math.abs(best.key - from.key); return a < b || (a === b && (this.left.get(s)?.at ?? 0) < (this.left.get(best)?.at ?? 0)) ? s : best; });
  }
  /** Opens a song while the one before goes on, and then blends the two. `when` says from which moment on. */
  private async change(song: Song, when: () => number) {
    const audio = this.audio!;
    this.busy = true;
    try {
      const answer = await fetch(song.file);
      if (!answer.ok) throw new Error(String(answer.status));
      const buffer = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await answer.arrayBuffer());
      const old = this.playing, at = when(), start = old ? at + BLEND.after : at, up = old ? BLEND.into : 1.5;
      const left = this.left.get(song), into = left && at - left.at < BLEND.back ? Math.floor(left.into / song.bar) * song.bar : 0;
      const source = audio.createBufferSource(), dull = audio.createBiquadFilter(), gain = audio.createGain();
      source.buffer = buffer; source.loop = true; source.loopStart = 0.5; source.loopEnd = 0.5 + song.long;
      dull.type = 'lowpass'; dull.frequency.value = RATE / 2;
      source.connect(dull).connect(gain).connect(this.out);
      gain.gain.value = 0; gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(1, start + up);
      source.start(start, 1 + into);
      this.playing = { song, source, dull, gain, from: start - into, since: start };
      if (old) {
        this.left.set(old.song, { at, into: (((at - old.from) % old.song.long) + old.song.long) % old.song.long });
        old.gain.gain.cancelScheduledValues(at); old.gain.gain.setValueAtTime(1, at); old.gain.gain.linearRampToValueAtTime(0, at + BLEND.out);
        old.dull.frequency.setValueAtTime(RATE / 2, at); old.dull.frequency.exponentialRampToValueAtTime(700, at + BLEND.out);
        old.source.stop(at + BLEND.out + 0.1);
        old.source.onended = () => old.gain.disconnect();
      }
      // One blend at a time.
      const wait = () => { if (audio.currentTime < start + up) setTimeout(wait, 300); else this.busy = false; };
      wait();
    } catch { this.busy = false; this.again = audio.currentTime + 10; }
  }
}

/** Which region's songs belong to a place. A border needs a few steps past it before the next region's come, so that nobody who walks along one hears both in turns. */
export function regionAt(land: Land, x: number, z: number, now: Region | null): Region {
  const wild = land.map.wild;
  if (land.inMarket(x, z)) return 'meadow';
  if (land.beyond(x, z)) return 'mountain';
  if (!wild) return 'meadow';
  const { coast } = wild, deep = wild.hollow?.(x, z) ?? 0, there = now === 'shore';
  // The sand and the water everywhere, and a strip along the cliffs of the Meadow. The Hollow keeps its own songs up to its edge.
  const edge = coast ? coast.land(x, z) : 99, cliffs = edge < 0 || (deep < 0.15 && edge < (there ? 14 : 8));
  // The deep river around the start is a piece of sea, but whoever crosses it goes from one part of the Meadow to the other.
  if (coast && coast.misty(x, z) < 0.5 && (coast.sand(x, z) > (there ? -7 : -2) || (cliffs && !(wild.start && byDeepRiver(x, z))))) return 'shore';
  if (deep > (now === 'hollow' ? 0.15 : 0.6)) return 'hollow';
  // A clearing with the Hollow on nearly every side belongs to it.
  return wild.hollow && AROUND.filter(([a, b]) => wild.hollow!(x + a, z + b) > 0.6).length >= 6 ? 'hollow' : 'meadow';
}
const AROUND = [[24, 0], [17, 17], [0, 24], [-17, 17], [-24, 0], [-17, -17], [0, -24], [17, -17]] as const;
/** Whether the middle of the deep river is closer than its water and the strips along both sides are wide. */
const byDeepRiver = (x: number, z: number) => DEEP_RIVER.some(([a, b], i) => {
  const [c, d] = DEEP_RIVER[i + 1] ?? [a, b], long = (c - a) ** 2 + (d - b) ** 2 || 1, t = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / long));
  return Math.hypot(a + t * (c - a) - x, b + t * (d - b) - z) < 26;
});
function soundIsOff() { try { return localStorage.getItem('sound') === 'off'; } catch { return false; } }
export const music = new Music();
