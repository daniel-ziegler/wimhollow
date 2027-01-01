// The music behind the game: every region has quiet songs of its own, which take turns and blend into each other, and into the next region's as you walk there. Everyone turns it off and on for themselves, with the note below the map or in the menu.
import type { Land } from '../rules/land';
import { kept } from './ui/pane';
import { musicVolume } from './volume';

/** How loud, next to the files. The sounds of a fight stay well above it. */
const LOUD = 0.22, KEPT = 'music';
/** Opened, the longest song would fill 80 MB. At this rate it is half of that, and it has nothing higher to lose. */
const RATE = 24000;

/** Each file holds the last second of the song, the song, and its first second again. So a loop of exactly the song's length fits together wherever it starts, whatever a browser cuts off an MP3's beginning. docs/guide/music.md says how they are made. */
interface Song {
  readonly file: string;
  /** How long it is and how long one bar, in seconds. */
  readonly long: number; readonly bar: number;
}
const song = (file: string, samples: number, bars: number): Song => ({ file: `/music/${file}.mp3`, long: samples / 44100, bar: samples / 44100 / bars });
const SONGS = {
  'calm-theme': song('calm-theme', 10106905, 80),
  'meadow-walk': song('meadow-walk', 4656960, 44),
  'meadow-trees': song('meadow-trees', 4456421, 32),
  'hollow-tiptoe': song('hollow-tiptoe', 4410000, 40),
  'hollow-glowing': song('hollow-glowing', 4233600, 32),
  'hollow-waltz': song('hollow-waltz', 4284000, 68),
  'meadow-wildflowers': song('meadow-wildflowers', 4019241, 40),
  'mountain-heights': song('mountain-heights', 4456421, 32),
  'mountain-sun': song('mountain-sun', 4704000, 32),
  'mountain-far-drums': song('mountain-far-drums', 4150588, 40),
  'shore-waves': song('shore-waves', 4233600, 64),
  'shore-low-tide': song('shore-low-tide', 4345011, 52),
  // One for each boss.
  'boss-seamantis': song('boss-seamantis', 2646000, 60),
  'boss-wartlock': song('boss-wartlock', 2688000, 32),
  'boss-bellwether': song('boss-bellwether', 2646000, 40),
} as const;
type SongId = keyof typeof SONGS;
export type BossSong = Extract<SongId, `boss-${string}`>;
/** The songs of each region, one after the other and around again. */
const TURNS = {
  start: ['calm-theme'],
  meadow: ['meadow-walk', 'meadow-wildflowers', 'meadow-trees'],
  hollow: ['hollow-tiptoe', 'hollow-waltz', 'hollow-glowing'],
  mountain: ['mountain-sun', 'mountain-far-drums', 'mountain-heights'],
  shore: ['shore-low-tide', 'shore-waves'],
} as const satisfies Record<string, readonly SongId[]>;
export type Region = keyof typeof TURNS;
/** What the music goes by: a region, or a fight with a boss. */
type Place = Region | BossSong;
const isBoss = (id: Place): id is BossSong => id.startsWith('boss-');
/** From one song to the next, in seconds: the old one goes away for `out`, duller and duller, and the new one comes up from `after` on for `into`. Whoever only brushes a border for less than `settle` hears no change, and whoever is back within `back` goes on where the song was. */
const BLEND = { settle: 1.2, out: 3, after: 0.8, into: 2.2, back: 90 };
/** From one song of a region to its next: the old one fades over its last bars, and the new one comes up as it ends. The next is opened `ahead` of that. A song that would end within `least` isn't taken up again. */
const TURN = { out: 5.5, after: 3.5, into: 3.5, ahead: 15, least: 25 };
/** A boss's song comes at once and from its beginning, while the land's goes away for `out`. */
const FIGHT = { out: 1.2, into: 0.05 };

interface Playing { readonly place: Place; readonly song: Song; readonly source: AudioBufferSourceNode; readonly dull: BiquadFilterNode; readonly gain: GainNode; /** When its first bar was, or would have been. */ readonly from: number; }

class Music {
  /** Whoever had turned the sound off before there was music doesn't get any by surprise. */
  on = kept.read<boolean>(KEPT) ?? !soundIsOff();
  /** Decided once and kept, or turning off the other sounds would take the music along at the next start. */
  constructor() { kept.write(KEPT, this.on); }
  /** For the button and the menu, which show the same. */
  readonly changed: (() => void)[] = [];
  /** Where you are, given the place whose song plays now. */
  where: (now: Region | null) => Place = () => 'start';
  private audio: AudioContext | null = null;
  private out!: GainNode;
  private begun = false;
  private playing: Playing | null = null;
  /** Whether a boss's song is heard right now. */
  get dramatic() { return this.rests || this.on && !!this.playing && isBoss(this.playing.place) && musicVolume.share > 0; }
  /** Something with a song of its own runs, such as Wim's memory. */
  private rests = false;
  /** Fades out for that, and in again after it. */
  rest(rests: boolean) {
    this.rests = rests;
    if (this.audio) this.out.gain.setTargetAtTime(rests ? 0 : LOUD * this.soft, this.audio.currentTime, rests ? 0.35 : 1);
  }
  /** How much of its loudness is left beside something quiet that is to be heard, such as the Mender's humming. 1 is all. */
  private soft = 1;
  soften(soft: number) {
    if (Math.abs(soft - this.soft) < 0.01 && soft !== 1 || soft === this.soft) return;
    this.soft = soft;
    if (this.audio && !this.rests) this.out.gain.setTargetAtTime(LOUD * soft, this.audio.currentTime, 0.8);
  }
  private busy = false;
  /** The place that you are in and don't hear yet, and since when. */
  private entered: { place: Place; at: number } | null = null;
  /** The song that each region played last, and where it was if you left the region meanwhile. */
  private readonly last = new Map<Region, { id: SongId; left?: { at: number; into: number } }>();
  /** The next song of the region, opened while the one before it ends. */
  private ahead: { id: SongId; buffer: Promise<AudioBuffer> } | null = null;
  /** The boss's song that was opened last, so that it is there when the fight begins. */
  private kept: { id: BossSong; buffer: Promise<AudioBuffer> } | null = null;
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
    if (!this.audio) { this.audio = new AudioContext(); this.out = this.audio.createGain(); this.out.gain.value = this.rests ? 0 : LOUD; this.out.connect(musicVolume.speakers(this.audio)); }
    void this.audio.resume().then(() => this.look());
  }
  /** Whether another song should come now. All its times are the sound's own, which stand still while it rests. */
  private look() {
    const { audio, playing } = this;
    if (!audio || audio.state !== 'running' || this.busy || audio.currentTime < this.again) return;
    const now = audio.currentTime, place = this.where(playing && !isBoss(playing.place) ? playing.place : null);
    if (!playing) { void this.change(place, () => audio.currentTime); return; }
    // At a bar, so that nothing is cut off in the middle.
    const bar = (from: number) => playing.from + Math.ceil((from - playing.from) / playing.song.bar - 0.001) * playing.song.bar, soon = () => bar(audio.currentTime + 0.1);
    if (place === playing.place) {
      this.entered = null;
      if (isBoss(place) || TURNS[place].length < 2) return;
      const ends = bar(playing.from + playing.song.long - TURN.out), id = this.next(place);
      if (now > ends - TURN.ahead && this.ahead?.id !== id) {
        const ahead = this.ahead = { id, buffer: this.open(id) };
        ahead.buffer.catch(() => { if (this.ahead === ahead) this.ahead = null; this.again = audio.currentTime + 10; });
      }
      // Without a connection it goes on from its beginning meanwhile.
      if (now > ends - 1) void this.change(place, () => Math.max(ends, soon()));
      return;
    }
    if (this.entered?.place !== place) this.entered = { place, at: now };
    if (!isBoss(place) && now - this.entered.at < BLEND.settle) return;
    this.entered = null;
    void this.change(place, isBoss(place) ? () => audio.currentTime + 0.05 : soon);
  }
  /** The song after the one that a region played last. Its first one is any of them, so that a short visit isn't always the same. */
  private next(region: Region): SongId {
    const turns: readonly SongId[] = TURNS[region], last = this.last.get(region);
    return turns[last ? (turns.indexOf(last.id) + 1) % turns.length : Math.floor(Math.random() * turns.length)]!;
  }
  /** A boss is near, so its song may be needed soon. */
  expect(id: BossSong) { if (this.on && this.audio?.state === 'running' && this.kept?.id !== id) void this.open(id).catch(() => {}); }
  private open(id: SongId): Promise<AudioBuffer> {
    if (this.kept?.id === id) return this.kept.buffer;
    if (this.ahead?.id === id) return this.ahead.buffer;
    const buffer = (async () => {
      const answer = await fetch(SONGS[id].file);
      if (!answer.ok) throw new Error(String(answer.status));
      return new OfflineAudioContext(2, 1, RATE).decodeAudioData(await answer.arrayBuffer());
    })();
    if (id.startsWith('boss-')) { this.kept = { id: id as BossSong, buffer }; buffer.catch(() => { if (this.kept?.buffer === buffer) this.kept = null; }); }
    return buffer;
  }
  /** Opens the song of a place while the one before goes on, and then blends the two. `when` says from which moment on. */
  private async change(place: Place, when: () => number) {
    const audio = this.audio!, fight = isBoss(place), turns = this.playing?.place === place, blend = turns ? TURN : BLEND;
    this.busy = true;
    try {
      // Whoever is back soon goes on where the song was, unless it was about to end.
      const last = fight ? undefined : this.last.get(place), left = !turns && last?.left && audio.currentTime - last.left.at < BLEND.back && SONGS[last.id].long - last.left.into > (TURNS[place as Region].length > 1 ? TURN.least : 0) ? last.left : null;
      const id = fight ? place : left ? last!.id : this.next(place), song = SONGS[id], buffer = await this.open(id);
      const old = this.playing, at = when(), start = old && !fight ? at + blend.after : at, up = fight ? FIGHT.into : old ? blend.into : 1.5, out = fight ? FIGHT.out : blend.out;
      const into = left ? Math.floor(left.into / song.bar) * song.bar : 0;
      const source = audio.createBufferSource(), dull = audio.createBiquadFilter(), gain = audio.createGain();
      source.buffer = buffer; source.loop = true; source.loopStart = 0.5; source.loopEnd = 0.5 + song.long;
      dull.type = 'lowpass'; dull.frequency.value = RATE / 2;
      source.connect(dull).connect(gain).connect(this.out);
      gain.gain.value = 0; gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(1, start + up);
      source.start(start, 1 + into);
      this.playing = { place, song, source, dull, gain, from: start - into };
      if (this.ahead?.id === id || !turns) this.ahead = null;
      if (old && !isBoss(old.place) && !turns) { const was = this.last.get(old.place); if (was) was.left = { at, into: (((at - old.from) % old.song.long) + old.song.long) % old.song.long }; }
      if (!isBoss(place)) this.last.set(place, { id });
      if (old) {
        old.gain.gain.cancelScheduledValues(at); old.gain.gain.setValueAtTime(1, at); old.gain.gain.linearRampToValueAtTime(0, at + out);
        old.dull.frequency.setValueAtTime(RATE / 2, at); old.dull.frequency.exponentialRampToValueAtTime(700, at + out);
        old.source.stop(at + out + 0.1);
        old.source.onended = () => old.gain.disconnect();
      }
      // One blend at a time.
      const wait = () => { if (audio.currentTime < start + up) setTimeout(wait, 300); else this.busy = false; };
      wait();
    } catch { this.busy = false; this.again = audio.currentTime + 10; }
  }
}

/** The two long beaches: the trader's in the west, and the one below the birches. The short ones elsewhere are too small for a song, and so are the cliffs. */
const isWest = (x: number, z: number) => x < 60 && z < 240, isEast = (x: number, z: number) => x > 370 && z < 290;
/** The deepest part of the Hollow, with its clearings. In tiles to the right and down the screen. */
const isDeepest = (u: number, v: number) => v > 760 && u > -60 && u < 180;
/** Which region one spot belongs to, or null in the sea. */
function regionOf(land: Land, x: number, z: number): Region | null {
  const { wild, market } = land.map;
  if (market && land.inMarket(x, z)) return 'start';
  if (land.beyond(x, z)) return 'mountain';
  if (!wild) return 'start';
  // The lines below are for the land as it was first. What has moved since keeps its songs.
  const { coast } = wild, [wx, wz] = land.map.moved?.from(x, z) ?? [x, z];
  if (coast && coast.misty(x, z) < 0.5 && coast.sand(x, z) > -2 && (isWest(wx, wz) || isEast(wx, wz))) return 'shore';
  if (coast && coast.land(x, z) < 0) return null;
  if ((wild.hollow?.(x, z) ?? 0) > 0.5 || isDeepest(wx * 0.7431 - wz * 0.6691, wx * 0.6691 + wz * 0.7431)) return 'hollow';
  return wild.start?.(x, z) ? 'start' : 'meadow';
}
/** What is looked at around someone, in tiles: near and further off, so that a clearing, a gap or a single headland is no place of its own. */
const AROUND = [0, 9, 18].flatMap(far => (far ? Array.from({ length: 8 }, (_, i) => [far * Math.sin(i * Math.PI / 4 + far), far * Math.cos(i * Math.PI / 4 + far)] as const) : [[0, 0] as const]));
/** Which region a place belongs to: that of most of what is around it. The one whose song plays goes on until another has clearly more, so that nobody who walks along a border hears both in turns. */
export function regionAt(land: Land, x: number, z: number, now: Region | null): Region {
  const counts = new Map<Region, number>();
  for (const [a, b] of AROUND) { const id = regionOf(land, x + a, z + b); if (id) counts.set(id, (counts.get(id) ?? 0) + 1); }
  // A beach is narrow, so whoever stands on its sand hears it.
  const here = regionOf(land, x, z);
  if (here === 'shore') return here;
  let best: Region = now ?? here ?? 'start', most = (counts.get(best) ?? 0) + (now ? 3 : 0);
  for (const [id, count] of counts) if (id !== 'shore' && count > most) { best = id; most = count; }
  return best;
}
function soundIsOff() { try { return localStorage.getItem('sound') === 'off'; } catch { return false; } }
export const music = new Music();
