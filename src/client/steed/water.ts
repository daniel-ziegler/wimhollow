// What is heard as the spirit deer runs over a pond, made in code. Notes of one soft scale that begin gently and ring into each other, with an echo that drifts away, so that a gallop floats instead of tapping.
import { soundVolume } from '../volume';

export const TUNES = ['Moon bells', 'Singing glass', 'Spirit breath', 'Deep dream'] as const;
export type Tune = (typeof TUNES)[number];
/** Notes that sound well together in any order, in half tones above the lowest. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19] as const;
/** The least time between two steps that are heard, in seconds. */
const APART = 0.17;

/** So that all of them are about as loud to ears. */
const EVEN: Record<Tune, number> = { 'Moon bells': 0.65, 'Singing glass': 0.75, 'Spirit breath': 1.9, 'Deep dream': 0.7 };

type Audio = BaseAudioContext;
/** An echo that gets duller each time. Returns where to send the sound. */
export function echo(a: Audio, out: AudioNode) {
  const into = a.createGain(), late = a.createDelay(1), dull = a.createBiquadFilter(), again = a.createGain(), wet = a.createGain();
  late.delayTime.value = 0.29; dull.type = 'lowpass'; dull.frequency.value = 1900; again.gain.value = 0.46; wet.gain.value = 0.42;
  into.connect(out); into.connect(late); late.connect(dull).connect(again).connect(late); dull.connect(wet).connect(out);
  return into;
}
/** One step. note: its place in the scale. big: from 0 to 1. */
export function sing(a: Audio, out: AudioNode, noise: AudioBuffer, tune: Tune, note: number, big: number, t: number) {
  const hz = (low: number) => low * 2 ** (SCALE[note]! / 12), loud = (0.55 + 0.45 * big) * EVEN[tune];
  const swell = (much: number, rise: number, long: number, side = 0) => { const g = a.createGain(), p = a.createStereoPanner(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(much * loud, t + rise); g.gain.setTargetAtTime(0, t + rise, (long - rise) / 4.5); p.pan.value = side; g.connect(p).connect(out); return g; };
  const tone = (from: number, to: number, much: number, rise: number, long: number, side = 0, glide = long * 0.6) => { const o = a.createOscillator(); o.frequency.setValueAtTime(from, t); if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + glide); o.connect(swell(much, rise, long, side)); o.start(t); o.stop(t + long + 0.1); };
  const air = (at: number, sharp: number, much: number, rise: number, long: number, to = at) => { const s = a.createBufferSource(), f = a.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = sharp; f.frequency.setValueAtTime(at, t); f.frequency.exponentialRampToValueAtTime(to, t + long); s.connect(f).connect(swell(much, rise, long)); s.start(t, note * 0.09); s.stop(t + long + 0.1); };
  const side = (note % 3 - 1) * 0.3;
  if (tune === 'Moon bells') { // Small round bells, far away.
    const f = hz(523); tone(f, f, 0.15, 0.014, 1.1, side); tone(f * 2.004, f * 2.004, 0.045, 0.02, 0.7, -side); tone(f * 3.01, f * 3.01, 0.014, 0.01, 0.35, side); air(1500, 0.8, 0.02, 0.03, 0.25, 900);
  } else if (tune === 'Singing glass') { // A finger on the rim of a glass: it swells, and two tones beat against each other.
    const f = hz(392); tone(f, f, 0.085, 0.13, 1.3, side); tone(f * 1.006, f * 1.006, 0.085, 0.15, 1.3, -side); tone(f * 2.76, f * 2.76, 0.012, 0.1, 0.8);
  } else if (tune === 'Spirit breath') { // Mostly air, that only just has a note in it.
    const f = hz(440); air(f, 26, 0.75, 0.07, 0.75, f * 1.03); air(f * 2, 20, 0.3, 0.1, 0.6); tone(f, f, 0.028, 0.08, 0.8, side); air(700, 0.7, 0.035, 0.05, 0.4, 1800);
  } else { // Low and round, as if heard from under the water, with a faint high shine that rises out of it.
    const f = hz(196); tone(f * 1.12, f, 0.24, 0.03, 0.85, side, 0.16); tone(f * 2, f * 2, 0.06, 0.09, 0.9, -side); tone(f * 6, f * 6.05, 0.011, 0.2, 1);
  }
}

class Water {
  tune: Tune = TUNES[0]; private audio: AudioContext | null = null; private out!: AudioNode; private noise!: AudioBuffer; private last = 0; private note = 3;
  constructor() { try { const kept = localStorage.getItem('steed-water') as Tune; if (TUNES.includes(kept)) this.tune = kept; } catch { /* private browsing */ } }
  pick(tune: Tune) { this.tune = tune; try { localStorage.setItem('steed-water', tune); } catch { /* private browsing */ } }
  /** Call for any press: browsers let nothing sound before one. */
  wake() {
    if (typeof AudioContext === 'undefined') return;
    if (!this.audio) {
      const a = this.audio = new AudioContext(), all = a.createDynamicsCompressor(); all.connect(soundVolume.speakers(a)); this.out = echo(a, all);
      this.noise = a.createBuffer(1, a.sampleRate, a.sampleRate); const data = this.noise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.audio.state === 'suspended') void this.audio.resume();
  }
  /** A hoof comes down. A landing from a leap is a few notes at once. */
  step(big: number, after = 0) {
    const a = this.audio; if (!a || a.state !== 'running') return; const t = a.currentTime + 0.005 + after; if (t - this.last < APART) return; this.last = t;
    // It wanders up and down the scale in small steps, so that it is a melody without a tune.
    const go = 1 + Math.floor(Math.random() * 2), up = this.note < 2 || (this.note < SCALE.length - 2 && Math.random() < 0.5); this.note = Math.max(0, Math.min(SCALE.length - 1, this.note + (up ? go : -go)));
    sing(a, this.out, this.noise, this.tune, this.note, big, t);
    if (big >= 1) for (const [i, more] of [2, 4].entries()) sing(a, this.out, this.noise, this.tune, (this.note + more) % SCALE.length, 0.4, t + 0.07 * (i + 1));
  }
  /** A few steps to hear how it sounds. */
  taste() { this.wake(); const go = () => [0, 0.24, 0.48, 0.72, 0.96].forEach(after => this.step(0.5, after)); if (this.audio?.state === 'running') go(); else void this.audio?.resume().then(go); }
}
export const water = new Water();
