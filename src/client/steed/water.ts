// What is heard as the spirit deer runs over a pond: one quiet drop into still water for each hoof that comes down, with no echo (Becca, 30 December 2026). The drops are recordings, in drops.ts.
import { soundVolume } from '../volume';
import { DROPS } from './drops';

type Drop = keyof typeof DROPS;
/** The one that takes any of the drops for each hoof. */
const MIXED = 'All mixed';
export type Tune = Drop | typeof MIXED;
const ALL = Object.keys(DROPS) as Drop[];
export const TUNES: readonly Tune[] = [...ALL, MIXED];
/** How loud a drop is at its loudest. The steps through a puddle reach 0.06. */
const LOUD = 0.05;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function dropOf(a: BaseAudioContext, tune: Drop) {
  const raw = atob(DROPS[tune]), n = raw.length >> 1, sound = a.createBuffer(1, n, 22050), data = sound.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = ((raw.charCodeAt(i * 2) | (raw.charCodeAt(i * 2 + 1) << 8)) << 16 >> 16) / 32768;
  return sound;
}
/** One step. big: from 0 to 1, where a landing after a leap is a slightly fuller, lower drop. */
export function drip(a: BaseAudioContext, out: AudioNode, sound: AudioBuffer, big: number, t: number) {
  const s = a.createBufferSource(), g = a.createGain(), side = a.createStereoPanner(); s.buffer = sound; s.playbackRate.value = rnd(0.88, 1.14) * (big >= 1 ? 0.8 : 1);
  g.gain.value = LOUD * (big >= 1 ? 1.4 : rnd(0.7, 1)); side.pan.value = rnd(-0.2, 0.2); s.connect(g).connect(side).connect(out); s.start(t);
}

class Water {
  tune: Tune = TUNES[0]!; private audio: AudioContext | null = null; private out!: AudioNode; private readonly sounds = new Map<Drop, AudioBuffer>(); private before: Drop | null = null;
  constructor() { try { const kept = localStorage.getItem('steed-water') as Tune; if (TUNES.includes(kept)) this.tune = kept; } catch { /* private browsing */ } }
  pick(tune: Tune) { this.tune = tune; try { localStorage.setItem('steed-water', tune); } catch { /* private browsing */ } }
  /** Call for any press: browsers let nothing sound before one. */
  wake() {
    if (typeof AudioContext === 'undefined') return;
    if (!this.audio) { const a = this.audio = new AudioContext(); this.out = soundVolume.speakers(a); for (const tune of ALL) this.sounds.set(tune, dropOf(a, tune)); }
    if (this.audio.state === 'suspended') void this.audio.resume();
  }
  /** A hoof comes down. */
  step(big: number, after = 0) {
    const a = this.audio; if (!a || a.state !== 'running') return;
    let drop = this.tune as Drop; if (this.tune === MIXED) { do drop = ALL[Math.floor(Math.random() * ALL.length)]!; while (drop === this.before); this.before = drop; }
    drip(a, this.out, this.sounds.get(drop)!, big, a.currentTime + 0.003 + after);
  }
  /** A few steps to hear how it sounds. */
  taste() { this.wake(); const go = () => [0, 0.2, 0.4, 0.6].forEach(after => this.step(0.5, after)); if (this.audio?.state === 'running') go(); else void this.audio?.resume().then(go); }
}
export const water = new Water();
