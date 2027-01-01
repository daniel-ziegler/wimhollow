// The sounds of the garden: a plant comes out of the soil, seeds fall on it, and a pail pours. Recordings that are hardly changed, much quieter than a fight.
// Nobody has said yes to them yet, so the game is silent there: only the list of things to try turns them on (/?test=garden-feel, ui/features/craft-try.ts).
import type { Game } from './game';
import { soundVolume } from './volume';

export type GardenMoment = 'reap' | 'sow' | 'pour';
/** How loud each is next to its recording. */
const LOUD: { readonly [M in GardenMoment]: number } = { reap: 0.3, sow: 0.18, pour: 0.4 };
/** How far away one is heard, in tiles. */
const FAR = 12;
/** In milliseconds: the same again within this time is softer each time, down to a share of it. */
const SOON = 900, SOFTER = 0.82, LEAST = 0.5;
const FILES = Object.entries(import.meta.glob('./garden-clips/*.mp3', { eager: true, import: 'default', query: '?url' })).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -4), url as string] as const);

class GardenSounds {
  private audio: AudioContext | null = null;
  private clips: Map<GardenMoment, AudioBuffer[]> | null = null;
  private readonly last = new Map<GardenMoment, { at: number; share: number; nth: number }>();
  private heard = false;
  get on() { return this.heard; }
  set on(on: boolean) { this.heard = on; if (on) this.wake(); }

  private readonly resume = () => { if (this.audio?.state === 'suspended') void this.audio.resume(); };
  private wake() {
    if (this.audio || typeof AudioContext === 'undefined') return;
    const a = this.audio = new AudioContext(), clips = this.clips = new Map<GardenMoment, AudioBuffer[]>();
    // Browsers play nothing before a press.
    for (const type of ['pointerdown', 'keydown'] as const) addEventListener(type, this.resume, true);
    for (const [name, url] of FILES) void fetch(url).then(r => r.arrayBuffer()).then(data => a.decodeAudioData(data)).then(clip => {
      const moment = name.slice(0, name.indexOf('-')) as GardenMoment;
      clips.set(moment, [...clips.get(moment) ?? [], clip]);
    }).catch(() => { /* Without it this one is silent. */ });
  }

  /** later: in how many milliseconds. Gives back what ends it early. */
  play(moment: GardenMoment, game: Game, at: { x: number; z: number }, later = 0): () => void {
    const a = this.audio, clips = this.clips?.get(moment), near = 1 - Math.hypot(at.x - game.position.x, at.z - game.position.z) / FAR;
    if (!this.heard || !a || a.state !== 'running' || !clips?.length || near <= 0) return () => {};
    const begins = performance.now() + later, was = this.last.get(moment), share = was && begins - was.at < SOON ? Math.max(LEAST, was.share * SOFTER) : 1, nth = (was?.nth ?? -1) + 1;
    this.last.set(moment, { at: begins, share, nth });
    const s = a.createBufferSource(), g = a.createGain();
    s.buffer = clips[nth % clips.length]!; s.playbackRate.value = 0.95 + Math.random() * 0.1;
    g.gain.value = LOUD[moment] * share * near;
    s.connect(g).connect(soundVolume.speakers(a)); s.start(a.currentTime + later / 1000);
    return () => { g.gain.setTargetAtTime(0, a.currentTime, 0.05); s.stop(a.currentTime + 0.3); };
  }
}
export const gardenSounds = new GardenSounds();
