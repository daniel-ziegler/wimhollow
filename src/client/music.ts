// The music behind the game: every part of the land has a quiet song of its own, which blends into the next one's as you walk there. Everyone turns it off and on for themselves, with the note below the map or in the menu.
import { AREAS } from '../rules/areas-map';
import type { Land } from '../rules/land';
import { onMountain } from '../rules/mountain';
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
  'mountain-heights': song('mountain-heights', 4456421, 32),
  'mountain-sun': song('mountain-sun', 4704000, 32),
  'shore-waves': song('shore-waves', 4233600, 64),
  'shore-low-tide': song('shore-low-tide', 4345011, 52),
  // One for each boss.
  'boss-seamantis': song('boss-seamantis', 2646000, 60),
  'boss-wartlock': song('boss-wartlock', 2688000, 32),
  'boss-bellwether': song('boss-bellwether', 2646000, 40),
} as const;
export type SongId = keyof typeof SONGS;
export type BossSong = Extract<SongId, `boss-${string}`>;
const isBoss = (id: SongId): id is BossSong => id.startsWith('boss-');
/** From one song to the next, in seconds: the old one goes away for `out`, duller and duller, and the new one comes up from `after` on for `into`. Whoever only brushes a border for less than `settle` hears no change, and whoever is back within `back` goes on where the song was. */
const BLEND = { settle: 1.2, out: 3, after: 0.8, into: 2.2, back: 90 };
/** A boss's song comes at once and from its beginning, while the land's goes away for `out`. */
const FIGHT = { out: 1.2, into: 0.05 };

interface Playing { readonly id: SongId; readonly song: Song; readonly source: AudioBufferSourceNode; readonly dull: BiquadFilterNode; readonly gain: GainNode; /** When its first bar was, or would have been. */ readonly from: number; }

class Music {
  /** Whoever had turned the sound off before there was music doesn't get any by surprise. */
  on = kept.read<boolean>(KEPT) ?? !soundIsOff();
  /** Decided once and kept, or turning off the other sounds would take the music along at the next start. */
  constructor() { kept.write(KEPT, this.on); }
  /** For the button and the menu, which show the same. */
  readonly changed: (() => void)[] = [];
  /** Which song belongs to where you are, given the one that plays now. */
  where: (now: SongId | null) => SongId = () => 'calm-theme';
  private audio: AudioContext | null = null;
  private out!: GainNode;
  private begun = false;
  private playing: Playing | null = null;
  /** Whether a boss's song is heard right now. */
  get dramatic() { return this.rests || this.on && !!this.playing && isBoss(this.playing.id) && musicVolume.share > 0; }
  /** Something with a song of its own runs, such as Wim's memory. */
  private rests = false;
  /** Fades out for that, and in again after it. */
  rest(rests: boolean) {
    this.rests = rests;
    if (this.audio) this.out.gain.setTargetAtTime(rests ? 0 : LOUD, this.audio.currentTime, rests ? 0.35 : 1);
  }
  private busy = false;
  /** The song of the place that you are in and don't hear yet, and since when. */
  private entered: { id: SongId; at: number } | null = null;
  /** Where each song was when it went away. */
  private readonly left = new Map<Song, { at: number; into: number }>();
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
    const now = audio.currentTime, id = this.where(playing && !isBoss(playing.id) ? playing.id : null);
    if (!playing) { void this.change(id, () => audio.currentTime); return; }
    if (id === playing.id) { this.entered = null; return; }
    if (this.entered?.id !== id) this.entered = { id, at: now };
    if (!isBoss(id) && now - this.entered.at < BLEND.settle) return;
    this.entered = null;
    if (isBoss(id)) { void this.change(id, () => audio.currentTime + 0.05); return; }
    // At the next bar, so that nothing is cut off in the middle.
    void this.change(id, () => { const soon = audio.currentTime + 0.1; return playing.from + Math.ceil((soon - playing.from) / playing.song.bar) * playing.song.bar; });
  }
  /** A boss is near, so its song may be needed soon. */
  expect(id: BossSong) { if (this.on && this.audio?.state === 'running' && this.kept?.id !== id) void this.open(id).catch(() => {}); }
  private open(id: SongId): Promise<AudioBuffer> {
    if (this.kept?.id === id) return this.kept.buffer;
    const buffer = (async () => {
      const answer = await fetch(SONGS[id].file);
      if (!answer.ok) throw new Error(String(answer.status));
      return new OfflineAudioContext(2, 1, RATE).decodeAudioData(await answer.arrayBuffer());
    })();
    if (isBoss(id)) { this.kept = { id, buffer }; buffer.catch(() => { if (this.kept?.buffer === buffer) this.kept = null; }); }
    return buffer;
  }
  /** Opens a song while the one before goes on, and then blends the two. `when` says from which moment on. */
  private async change(id: SongId, when: () => number) {
    const audio = this.audio!, song = SONGS[id];
    this.busy = true;
    try {
      const buffer = await this.open(id), fight = isBoss(id);
      const old = this.playing, at = when(), start = old && !fight ? at + BLEND.after : at, up = fight ? FIGHT.into : old ? BLEND.into : 1.5, out = fight ? FIGHT.out : BLEND.out;
      const left = this.left.get(song), into = left && !fight && at - left.at < BLEND.back ? Math.floor(left.into / song.bar) * song.bar : 0;
      const source = audio.createBufferSource(), dull = audio.createBiquadFilter(), gain = audio.createGain();
      source.buffer = buffer; source.loop = true; source.loopStart = 0.5; source.loopEnd = 0.5 + song.long;
      dull.type = 'lowpass'; dull.frequency.value = RATE / 2;
      source.connect(dull).connect(gain).connect(this.out);
      gain.gain.value = 0; gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(1, start + up);
      source.start(start, 1 + into);
      this.playing = { id, song, source, dull, gain, from: start - into };
      if (old) {
        this.left.set(old.song, { at, into: (((at - old.from) % old.song.long) + old.song.long) % old.song.long });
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
/** South of this line, in tiles down the screen, the Hollow opens up behind its neck. And on the mountain, what lies further up than this is high. */
const DEEPER = 605, HIGH = -118;
/** What lies between the giant trees or the birches and the sea goes with them. In tiles to the right and down the screen. */
const behindTrees = (u: number, v: number) => (u < -235 && v > 260 && v < 720) || (u < -205 && v > 270 && v < 300) || (u < -140 && v > 290 && v < 400) || (u > 360 && v < 640);
/** The way from the Hollow's neck to the Shelf Stumps, which have the same song. */
const toStumps = (u: number, v: number) => v < 690 && u > -14 && u < 74;
/** The deepest part of the Hollow, with its clearings. */
const isDeepest = (u: number, v: number) => v > 760 && u > -60 && u < 180;
/** The Mushroom Forest, west of the Shelf Stumps, with the gaps in it. */
const inForest = (u: number, v: number) => u < -20 && v < 840;
/** Which song belongs to one spot, or null in the sea. */
function songOf(land: Land, x: number, z: number): SongId | null {
  const { wild, market } = land.map;
  if (market && land.inMarket(x, z)) return 'calm-theme';
  if (land.beyond(x, z)) return onMountain(x, z).v < HIGH ? 'mountain-heights' : 'mountain-sun';
  if (!wild) return 'calm-theme';
  // The lines below are for the land as it was first. What has moved since keeps its song.
  const { coast } = wild, [wx, wz] = land.map.moved?.from(x, z) ?? [x, z];
  if (coast && coast.misty(x, z) < 0.5 && coast.sand(x, z) > -2 && (isWest(wx, wz) || isEast(wx, wz))) return isWest(wx, wz) ? 'shore-low-tide' : 'shore-waves';
  if (coast && coast.land(x, z) < 0) return null;
  const area = AREAS[wild.area?.(x, z) ?? -1]?.id;
  const u = wx * 0.7431 - wz * 0.6691, v = wx * 0.6691 + wz * 0.7431;
  if ((wild.hollow?.(x, z) ?? 0) > 0.5 || isDeepest(u, v)) return v <= DEEPER || area === 'shelves' || toStumps(u, v) ? 'hollow-tiptoe' : area === 'caps' || (area !== 'glow' && inForest(u, v)) ? 'hollow-waltz' : 'hollow-glowing';
  if (wild.start?.(x, z)) return 'calm-theme';
  // A few birches also stand further north, too few for a song.
  return area === 'giants' || (area === 'birches' && x > 370) || behindTrees(u, v) ? 'meadow-trees' : 'meadow-walk';
}
/** What is looked at around someone, in tiles: near and further off, so that a clearing, a gap or a single headland is no place of its own. */
const AROUND = [0, 9, 18].flatMap(far => (far ? Array.from({ length: 8 }, (_, i) => [far * Math.sin(i * Math.PI / 4 + far), far * Math.cos(i * Math.PI / 4 + far)] as const) : [[0, 0] as const]));
/** Which song belongs to a place: the one of most of what is around it. The one that plays goes on until another has clearly more, so that nobody who walks along a border hears both in turns. */
export function songAt(land: Land, x: number, z: number, now: SongId | null): SongId {
  const counts = new Map<SongId, number>();
  for (const [a, b] of AROUND) { const id = songOf(land, x + a, z + b); if (id) counts.set(id, (counts.get(id) ?? 0) + 1); }
  // A beach is narrow, so whoever stands on its sand hears it.
  const here = songOf(land, x, z);
  if (here?.startsWith('shore')) return here;
  let best: SongId = now ?? here ?? 'calm-theme', most = (counts.get(best) ?? 0) + (now ? 3 : 0);
  for (const [id, count] of counts) if (!id.startsWith('shore') && count > most) { best = id; most = count; }
  return best;
}
function soundIsOff() { try { return localStorage.getItem('sound') === 'off'; } catch { return false; } }
export const music = new Music();
