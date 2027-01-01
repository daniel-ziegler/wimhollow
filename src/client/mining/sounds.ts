// Every sound of mining, made in code like those of a fight. A blow on stone is a thump, a click and a ring that dies at once. Good blows add a note, one higher each time.
import { soundVolume } from '../volume';

export const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];

export class MiningSounds {
  protected audio: AudioContext | null = null;
  protected out!: GainNode; protected noise!: AudioBuffer;
  private hum: { tones: OscillatorNode[]; loud: GainNode } | null = null;

  /** How loud everything is from now on: less for what someone else does. */
  near(share: number) { if (this.audio) this.out.gain.value = 0.42 * share; }
  /** Call for any press, because browsers play nothing before one. */
  wake() {
    if (!this.audio) {
      if (typeof AudioContext === 'undefined') return;
      const a = this.audio = new AudioContext();
      this.out = a.createGain(); this.out.gain.value = 0.42; this.out.connect(a.createDynamicsCompressor()).connect(soundVolume.speakers(a));
      this.noise = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const data = this.noise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.audio.state === 'suspended') void this.audio.resume();
  }
  protected get time() { return this.audio ? this.audio.currentTime + 0.001 : null; }
  protected hiss(when: number, long: number, from: number, to: number, loud: number, attack = 0.002, sharp = 1) {
    const a = this.audio!, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = sharp; f.frequency.setValueAtTime(from, when); f.frequency.exponentialRampToValueAtTime(to, when + long);
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(loud, when + attack); g.gain.exponentialRampToValueAtTime(0.0001, when + long);
    s.connect(f).connect(g).connect(this.out); s.start(when, Math.random() * 0.6, long + 0.05);
  }
  protected tone(when: number, long: number, from: number, to: number, loud: number, type: OscillatorType = 'sine') {
    const a = this.audio!, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(from, when); o.frequency.exponentialRampToValueAtTime(to, when + long);
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(loud, when + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, when + long);
    o.connect(g).connect(this.out); o.start(when); o.stop(when + long + 0.02);
  }
  protected bell(when: number, note: number, loud: number, long = 0.7) { for (const [k, v, l] of [[1, 1, 1], [2.01, 0.32, 0.6], [3.9, 0.12, 0.25]] as const) this.tone(when, long * l, note * k, note * k, loud * v, k === 1 ? 'triangle' : 'sine'); }

  swing(heavy: number) { const t = this.time; if (t !== null) this.hiss(t, 0.12, 420 / heavy, 1700 / heavy, 0.24, 0.05); }
  /** hard: 0 for a plain blow, 1 for a good one. step: how many good ones in a row. */
  strike(hard: number, step: number, heavy: number, rings = false) {
    const t = this.time; if (t === null) return;
    const p = 0.95 + Math.random() * 0.1;
    this.tone(t, 0.15 + 0.08 * hard, 170 * p / heavy, 48, 0.75 + 0.35 * hard);
    this.hiss(t, 0.035, 4600 * p, 2200, 0.65 + 0.2 * hard, 0.001); this.hiss(t, 0.09, 1300 * p, 380, 0.5, 0.002);
    for (const [f, v, l] of [[1730, 0.11, 0.09], [2790, 0.07, 0.06], [4130, 0.035, 0.05]] as const) this.tone(t, l * (1 + hard * 0.8), f * p, f * p * 0.99, v);
    if (hard) this.bell(t + 0.012, NOTES[Math.min(step, NOTES.length - 1)]!, 0.17);
    if (rings) this.bell(t + 0.006, NOTES[Math.min(Math.max(step, 0) + 2, 7)]! * 2, 0.07 + 0.05 * hard, 1.5);
    this.patter(t + 0.07, 3 + hard * 2, 0.12, 0.1);
  }
  /** Too hard: a high, sour clink that doesn't ring on, and the handle that rattles after it. */
  clinks() {
    const t = this.time; if (t === null) return; const p = 0.97 + Math.random() * 0.06;
    this.hiss(t, 0.02, 7200, 4200, 0.7, 0.001); this.tone(t, 0.06, 260 * p, 120, 0.45);
    for (const [f, v, l] of [[2310, 0.2, 0.2], [3390, 0.15, 0.15], [5170, 0.08, 0.1]] as const) this.tone(t, l, f * p, f * p * 0.94, v, 'triangle');
    for (let i = 0; i < 4; i++) this.hiss(t + 0.06 + i * 0.038, 0.022, 1300 - i * 140, 700, 0.16 * (1 - i / 5), 0.001, 5);
  }
  /** On top of a good blow: a bright bell, its fifth and its octave, and a shimmer. */
  perfect(step: number) { const t = this.time; if (t === null) return; const f = NOTES[Math.min(Math.max(step, 0), 7)]!; [2, 3, 4].forEach((k, i) => this.bell(t + 0.02 + i * 0.045, f * k, 0.15 - i * 0.03, 1.1)); this.hiss(t + 0.02, 0.35, 6500, 9000, 0.07, 0.02, 2); }
  /** Small stones that land. */
  protected patter(t: number, count: number, over: number, loud: number) { for (let i = 0; i < count; i++) { const f = 900 + Math.random() * 1900, w = t + over * (i + Math.random()); this.hiss(w, 0.03, f, f * 0.7, loud * (0.5 + Math.random()), 0.001, 4); } }
  /** A crack that runs on for this long, in seconds. */
  runs(long: number) { const t = this.time; if (t === null) return; for (let d = 0, i = 0; d < long; d += 0.018 + Math.random() * 0.03, i++) { this.hiss(t + d, 0.022, 2400 + 1500 * d / long, 1500, 0.32, 0.001, 3); if (i % 3 === 0) this.tone(t + d, 0.03, 240 + 160 * d / long, 110, 0.18, 'square'); } }
  falls() { const t = this.time; if (t === null) return; this.tone(t + 0.24, 0.1, 190, 80, 0.35); this.hiss(t + 0.24, 0.07, 900, 350, 0.3); this.patter(t + 0.28, 3, 0.05, 0.12); }
  breaks(flawless: boolean, heavy: number) {
    const t = this.time; if (t === null) return;
    this.tone(t, 0.42, 118 / heavy, 30, 1.25); this.tone(t, 0.16, 240, 70, 0.5, 'triangle'); this.hiss(t, 0.06, 5200, 1500, 0.9, 0.001); this.hiss(t, 0.42, 1500, 190, 0.7, 0.004);
    for (let i = 0; i < 16; i++) { const w = t + 0.03 + 0.55 * (i / 16) ** 1.4 + Math.random() * 0.03, f = 500 + Math.random() * 1500; this.hiss(w, 0.05, f, f * 0.5, 0.34 * (1 - i / 20), 0.001, 2.5); if (i % 4 === 0) this.tone(w, 0.06, 210 - i * 5, 80, 0.25); }
    if (flawless) [0, 2, 4, 5].forEach((n, i) => this.bell(t + 0.1 + i * 0.055, NOTES[n]!, 0.12, 0.8));
  }
  /** Dawnsilver comes free: a slow chord of small bells. */
  dawn() { const t = this.time; if (t !== null) [0, 2, 3, 5, 7].forEach((n, i) => this.bell(t + 0.18 + i * 0.11, NOTES[n]!, 0.1, 1.9)); }
  pick(step: number, gem: boolean) { const t = this.time; if (t === null) return; const f = NOTES[Math.min(step, 7)]!; if (gem) this.bell(t, f * 2, 0.12, 0.5); else { this.tone(t, 0.09, f * 0.75, f * 1.02, 0.16, 'triangle'); this.hiss(t, 0.02, 2600, 1800, 0.12, 0.001); } }
  /** Something rare comes out: a quick run up, and its last two notes held. */
  star() { const t = this.time; if (t === null) return; [0, 2, 4, 5, 7].forEach((n, i) => this.bell(t + i * 0.07, NOTES[n]! * 2, 0.12, i > 2 ? 1.8 : 0.9)); this.bell(t + 0.3, NOTES[0]!, 0.14, 2); this.hiss(t + 0.05, 0.9, 5200, 9500, 0.06, 0.1, 2); }
  /** Something legendary: a deep hit, a slow wide chord that opens upwards, and glitter over it for a while. */
  epic() {
    const t = this.time; if (t === null) return;
    this.tone(t, 0.9, 98, 36, 1.1); this.hiss(t, 1.1, 2600, 7800, 0.22, 0.01, 0.7);
    for (const [k, f] of [130.81, 196, 261.63, 329.63, 392].entries()) this.tone(t + 0.04 + k * 0.05, 3, f, f, 0.13, 'triangle');
    [0, 2, 3, 5, 6, 7].forEach((n, i) => this.bell(t + 0.12 + i * 0.13, NOTES[n]! * (i > 3 ? 2 : 1), 0.17, 2.4));
    for (let i = 0; i < 16; i++) this.bell(t + 1 + i * 0.11 + Math.random() * 0.05, NOTES[[0, 2, 3, 5, 7][Math.floor(Math.random() * 5)]!]! * 4, 0.045 * (1 - i / 20), 0.7);
  }
  /** Before that: light builds up inside the rock for this long, in seconds. */
  swells(long: number, epic: boolean) {
    const t = this.time; if (t === null) return;
    const a = this.audio!, out = a.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(epic ? 0.2 : 0.13, t + long * 0.95); out.gain.exponentialRampToValueAtTime(0.0001, t + long + 0.05); out.connect(this.out);
    for (const k of epic ? [1, 1.5, 2, 3] : [2, 3]) { const o = a.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(130 * k, t); o.frequency.exponentialRampToValueAtTime(262 * k, t + long); o.connect(out); o.start(t); o.stop(t + long + 0.1); }
    this.hiss(t, long, 900, 7000, epic ? 0.2 : 0.12, long * 0.9, 1.5);
    for (let i = 0; i < (epic ? 9 : 4); i++) this.hiss(t + long * (i / 9) ** 0.7, 0.03, 2600, 1500, 0.2, 0.001, 3);
  }
  /** It goes into the bag. */
  kept(epic: boolean) { const t = this.time; if (t !== null) [2, 5, 7].forEach((n, i) => this.bell(t + i * 0.06, NOTES[n]! * (epic ? 2 : 1), 0.13, 0.9)); }
  grows() { const t = this.time; if (t === null) return; this.tone(t, 0.2, 90, 55, 0.22); this.hiss(t, 0.22, 380, 200, 0.16, 0.05); }
  /** The ring locks into the gold: a short, dry click with a bright edge. */
  lock() { const t = this.time; if (t === null) return; this.hiss(t, 0.018, 5200, 3600, 0.5, 0.001, 3); this.tone(t, 0.03, 1900, 1500, 0.22, 'square'); this.bell(t, 2093, 0.07, 0.16); }
  /** Out of breath: two soft puffs. */
  tired() { const t = this.time; if (t !== null) for (const d of [0.3, 0.95]) { this.hiss(t + d, 0.32, 700, 420, 0.14, 0.12); this.hiss(t + d + 0.34, 0.26, 460, 300, 0.08, 0.08); } }
  /** The strain of a raised pickaxe. share: how far along, from 0 to 1, or null when it is over. */
  strain(share: number | null) {
    const a = this.audio;
    if (share === null || !a) { if (this.hum && a) { const { tones, loud } = this.hum; loud.gain.setTargetAtTime(0.0001, a.currentTime, 0.02); for (const o of tones) o.stop(a.currentTime + 0.15); } this.hum = null; return; }
    if (!this.hum) {
      const loud = a.createGain(); loud.gain.value = 0.0001; loud.connect(this.out);
      this.hum = { loud, tones: [1, 1.5].map(() => { const o = a.createOscillator(); o.type = 'triangle'; o.connect(loud); o.start(); return o; }) };
    }
    this.hum.loud.gain.setTargetAtTime(0.02 + 0.07 * share, a.currentTime, 0.03);
    this.hum.tones.forEach((o, i) => o.frequency.setTargetAtTime((130 + 262 * share) * (i ? 1.5 : 1), a.currentTime, 0.02));
  }
}
