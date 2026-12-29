// Plays the sound files that the server has and the repository can't (rules/sound-files.ts): short ones for a moment, and two that lie quietly under the music where they belong. Whatever isn't there is left out, and the game sounds as it did before.
import { phaseAt } from '../rules/daytime';
import { SOUNDS_PATH, type SoundFile, type SoundList } from '../rules/sound-files';
import type { Game } from './game';
import { music, songAt, type SongId } from './music';
import { moment } from './view/sky';
import { soundVolume } from './volume';

type Around = Extract<SoundFile, 'forest' | 'hollow'>;
/** How loud each is next to its file, so that a moment stands a little over the music and the backgrounds a little under it. */
const LOUD: { readonly [F in SoundFile]: number } = { 'gem-fruit': 0.95, branch: 0.7, craft: 0.7, door: 0.75, puzzle: 0.7, 'sword-hit': 0.55, hog: 0.75, forest: 0.7, hollow: 0.7 };
/** Each time a little higher or lower, by up to this share, so that it doesn't wear out. A melody stays as it is. */
const VARIES: { readonly [F in SoundFile]?: number } = { 'gem-fruit': 0.05, branch: 0.08, door: 0.04, 'sword-hit': 0.09, hog: 0.04 };
/** The shortest time from one to the next of the same, in seconds. */
const APART: { readonly [F in SoundFile]?: number } = { 'gem-fruit': 0.09, branch: 0.09, 'sword-hit': 0.05, hog: 1.2 };
/** How far away something is heard, in tiles. */
const FAR = 14;
/** A background is a loop of this length, in seconds, with a quarter of a second more at each end, whatever a browser cuts off an MP3's beginning. */
const LONG = 1036361 / 44100, EDGE = 0.25;
/** How slowly a background comes and goes, in seconds, and what is left of it while a boss's song plays. */
const SLOWLY = 2.5, HUSHED = 0.2;

class SoundFiles {
  private audio: AudioContext | null = null;
  private list: Promise<SoundList> | null = null;
  private readonly open = new Map<SoundFile, AudioBuffer | 'coming' | 'none'>();
  private readonly last = new Map<SoundFile, number>();
  private readonly beds = new Map<Around, GainNode>();
  private place: SongId | null = null;
  private lookedAt = -Infinity;

  /** The world shows. Browsers allow no sound before the first press, so everything waits for one. */
  begin() {
    if (this.list || typeof AudioContext === 'undefined') return;
    this.list = fetch(SOUNDS_PATH).then(a => (a.ok ? a.json() as Promise<SoundList> : {})).catch(() => ({})); // also when the answer breaks off, or a page made for trying answers with itself
    const go = () => { this.audio ??= new AudioContext(); if (this.audio.state !== 'running' && !document.hidden) void this.audio.resume(); for (const id of Object.keys(LOUD) as SoundFile[]) if (id !== 'forest' && id !== 'hollow') void this.fetch(id); };
    for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) addEventListener(type, () => { if (this.audio?.state !== 'running') go(); }, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) void this.audio?.suspend(); else void this.audio?.resume(); });
    if (navigator.userActivation?.hasBeenActive) go();
  }
  private async fetch(id: SoundFile) {
    if (this.open.has(id)) return;
    this.open.set(id, 'coming');
    try {
      const n = (await this.list)?.[id];
      if (n === undefined) { this.open.set(id, 'none'); return; }
      const answer = await fetch(`${SOUNDS_PATH}?n=${n}`);
      if (!answer.ok) throw new Error(String(answer.status));
      this.open.set(id, await this.audio!.decodeAudioData(await answer.arrayBuffer()));
    } catch { setTimeout(() => this.open.delete(id), 20_000); } // no connection: a later one tries again
  }
  /** Whether this one is there, so that its older sound can stay away. */
  has(id: SoundFile) { return this.open.get(id) instanceof AudioBuffer && this.audio?.state === 'running'; }

  /** Plays one for a moment, and says whether it was there. near: from 0 to 1. */
  play(id: Exclude<SoundFile, Around>, near = 1): boolean {
    const a = this.audio, buffer = this.open.get(id);
    if (a && !buffer) void this.fetch(id);
    if (!a || a.state !== 'running' || !(buffer instanceof AudioBuffer)) return false;
    if (near <= 0 || a.currentTime - (this.last.get(id) ?? -Infinity) < (APART[id] ?? 0.05)) return true;
    this.last.set(id, a.currentTime);
    const s = a.createBufferSource(), out = a.createGain();
    s.buffer = buffer; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * (VARIES[id] ?? 0); out.gain.value = LOUD[id] * near;
    s.connect(out).connect(soundVolume.speakers(a)); s.start();
    return true;
  }
  /** The same for something that stands somewhere. */
  at(id: Exclude<SoundFile, Around>, game: Game, { x, z }: { x: number; z: number }) { return this.play(id, 1 - Math.hypot(x - game.position.x, z - game.position.z) / FAR); }

  /** Call for every picture: which background belongs to where you are, by the same places as the music. */
  around(game: Game, now: number) {
    const a = this.audio;
    if (!a || a.state !== 'running' || now - this.lookedAt < 700) return;
    this.lookedAt = now;
    this.place = songAt(game.land, game.position.x, game.position.z, this.place);
    const { phase } = phaseAt(moment()), here: Around | null = this.place.startsWith('hollow') ? 'hollow' : (this.place.startsWith('meadow') || this.place === 'calm-theme') && phase !== 'night' ? 'forest' : null;
    for (const id of ['forest', 'hollow'] as const) {
      const bed = this.beds.get(id), loud = id === here ? LOUD[id] * (music.dramatic ? HUSHED : 1) : 0;
      if (bed) bed.gain.setTargetAtTime(loud, a.currentTime, SLOWLY);
      else if (loud) {
        const buffer = this.open.get(id);
        if (!buffer) void this.fetch(id);
        else if (buffer instanceof AudioBuffer) {
          const s = a.createBufferSource(), out = a.createGain();
          s.buffer = buffer; s.loop = true; s.loopStart = EDGE; s.loopEnd = EDGE + LONG; out.gain.value = 0;
          s.connect(out).connect(soundVolume.speakers(a)); s.start(0, EDGE);
          out.gain.setTargetAtTime(loud, a.currentTime, SLOWLY); this.beds.set(id, out);
        }
      }
    }
  }
}
export const soundFiles = new SoundFiles();
