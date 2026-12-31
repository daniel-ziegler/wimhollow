// What is heard as the spirit deer runs over a pond, made in code: a foot that steps on water and a drop that falls into it, in a place as large and old as a cave. No notes and no scale (Becca, 30 December 2026).
import { soundVolume } from '../volume';

export const TUNES = ['Cave drip', 'Deep well', 'Ghost drip'] as const;
export type Tune = (typeof TUNES)[number];
/** The least time between two steps that are heard, in seconds. */
const APART = 0.19;
/** For each: how low its drops are, in hertz, how much of the foot itself is heard, how much of the cave, and how loud it is. */
const KINDS: Record<Tune, { low: number; foot: number; cave: number; loud: number }> = {
  'Cave drip': { low: 820, foot: 1, cave: 0.85, loud: 1 },
  'Deep well': { low: 370, foot: 1.2, cave: 1.15, loud: 1 },
  'Ghost drip': { low: 640, foot: 0.7, cave: 1.5, loud: 0.85 },
};
type Audio = BaseAudioContext;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** The cave: single echoes from the walls nearby, then a dark tail that takes long to go. Returns where to send what sounds in it. */
export function cave(a: Audio, out: AudioNode) {
  const long = 2.6, rate = a.sampleRate, tail = a.createBuffer(2, Math.floor(long * rate), rate), room = a.createConvolver(), into = a.createGain();
  for (let c = 0; c < 2; c++) {
    const d = tail.getChannelData(c); let dull = 0;
    // The longer it rings, the duller it gets, as between old stones.
    for (let i = 0; i < d.length; i++) { const t = i / rate, open = 0.05 + 0.5 * Math.exp(-t * 3.2); dull += ((Math.random() * 2 - 1) - dull) * open; d[i] = dull * Math.exp(-t * 2.3) * Math.min(1, t / 0.03) * 0.5; }
    for (const [t, much] of [[0.061, 0.8], [0.113, 0.6], [0.187, 0.62], [0.291, 0.42], [0.43, 0.3]] as const) { const at = Math.floor((t + c * 0.009) * rate); for (let i = 0; i < 40; i++) d[at + i]! += much * 0.16 * Math.exp(-i / 9); }
  }
  room.normalize = false; room.buffer = tail; const level = a.createGain(); level.gain.value = 0.075; into.connect(room).connect(level).connect(out);
  return into;
}
/** One step. big: from 0 to 1. */
export function drip(a: Audio, out: AudioNode, far: AudioNode, noise: AudioBuffer, tune: Tune, big: number, t: number) {
  const k = KINDS[tune], loud = 0.6 * k.loud * (0.6 + 0.4 * big), side = a.createStereoPanner(), into = a.createGain(), send = a.createGain();
  side.pan.value = rnd(-0.35, 0.35); into.connect(side).connect(out); send.gain.value = k.cave; side.connect(send).connect(far);
  const shape = (at: number, much: number, rise: number, long: number, to: AudioNode = into) => { const g = a.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(much * loud, at + rise); g.gain.exponentialRampToValueAtTime(1e-4, at + long); g.connect(to); return g; };
  /** A bubble that closes under a drop: it goes up fast, and is gone at once. */
  const drop = (at: number, from: number, much: number, long: number, up: number) => { const o = a.createOscillator(); o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(from * up, at + long); o.connect(shape(at, much, 0.003, long)); o.start(at); o.stop(at + long + 0.02); };
  const water = (at: number, type: BiquadFilterType, from: number, to: number, sharp: number, much: number, rise: number, long: number, where: AudioNode = into) => { const s = a.createBufferSource(), f = a.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = sharp; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + long); s.connect(f).connect(shape(at, much, rise, long, where)); s.start(at, Math.random() * 0.9); s.stop(at + long + 0.05); };
  // The foot: a soft slap, and the water that closes over it.
  water(t, 'lowpass', 1500, 320, 0.6, 0.3 * k.foot, 0.006, 0.13 + 0.09 * big); water(t + 0.03, 'bandpass', 700, 1500, 1.6, 0.13 * k.foot, 0.03, 0.17);
  // The drop: a hollow "plonk" right after it, never twice the same, and a smaller one that falls a little later.
  const low = k.low * rnd(0.78, 1.3), at = t + rnd(0.035, 0.06);
  drop(at, low, 0.34, 0.075, rnd(1.5, 1.95)); drop(at, low * 0.5, 0.13, 0.09, 1.3);
  if (Math.random() < 0.55) drop(at + rnd(0.09, 0.2), low * rnd(1.35, 2.1), 0.13, 0.045, rnd(1.3, 1.7));
  // Something breathes back out of the dark, only as an echo.
  if (tune === 'Ghost drip') water(t + 0.08, 'bandpass', rnd(420, 620), rnd(300, 380), 5, 0.4, 0.22, 0.8, send);
}

class Water {
  tune: Tune = TUNES[0]; private audio: AudioContext | null = null; private out!: AudioNode; private far!: AudioNode; private noise!: AudioBuffer; private last = 0;
  constructor() { try { const kept = localStorage.getItem('steed-water') as Tune; if (TUNES.includes(kept)) this.tune = kept; } catch { /* private browsing */ } }
  pick(tune: Tune) { this.tune = tune; try { localStorage.setItem('steed-water', tune); } catch { /* private browsing */ } }
  /** Call for any press: browsers let nothing sound before one. */
  wake() {
    if (typeof AudioContext === 'undefined') return;
    if (!this.audio) {
      const a = this.audio = new AudioContext(), all = a.createDynamicsCompressor(); all.connect(soundVolume.speakers(a)); this.out = all; this.far = cave(a, all);
      this.noise = a.createBuffer(1, a.sampleRate, a.sampleRate); const data = this.noise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.audio.state === 'suspended') void this.audio.resume();
  }
  /** A hoof comes down. After a leap it is a few drops at once. */
  step(big: number, after = 0) {
    const a = this.audio; if (!a || a.state !== 'running') return; const t = a.currentTime + 0.005 + after; if (t - this.last < APART) return; this.last = t;
    drip(a, this.out, this.far, this.noise, this.tune, big, t); if (big >= 1) for (const later of [0.05, 0.13]) drip(a, this.out, this.far, this.noise, this.tune, 0.3, t + later);
  }
  /** A few steps to hear how it sounds. */
  taste() { this.wake(); const go = () => [0, 0.33, 0.66, 0.99].forEach(after => this.step(0.5, after)); if (this.audio?.state === 'running') go(); else void this.audio?.resume().then(go); }
}
export const water = new Water();
