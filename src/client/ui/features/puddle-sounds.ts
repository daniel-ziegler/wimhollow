// Someone hops into a puddle and walks through it: round little bubbles, "plip" with one foot and "plop" with the other. Made in code. The other versions that Becca heard are named in docs/guide/music.md.
/** Each step is a little higher or lower than the last one. */
const PITCHES = [0.88, 0.94, 1, 1.07, 1.14];
/** The drawing splashes about every 0.1 s, which is too fast for ears: the shortest time between two steps of one person, in seconds. */
const APART = 0.24;

export class PuddleSounds {
  private last = 0;
  private readonly feet = new Map<number, { at: number; left: boolean }>();

  /** big: from 0 to 1, where 1 is the hop into the puddle. near: from 0 to 1. */
  play(audio: AudioContext, out: AudioNode, noise: AudioBuffer, who: number, big: number, near: number) {
    const t = audio.currentTime + 0.001, hop = big >= 1, was = this.feet.get(who);
    if (!hop && was && t - was.at < APART) return;
    const left = !was?.left;
    this.feet.set(who, { at: t, left });
    // Never the same pitch twice in a row.
    this.last = (this.last + 1 + Math.floor(Math.random() * (PITCHES.length - 1))) % PITCHES.length;
    const p = PITCHES[this.last]!;
    const fade = (g: GainNode, when: number, long: number, loud: number, attack: number) => {
      g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, loud * near), when + attack); g.gain.exponentialRampToValueAtTime(0.0001, when + long);
    };
    /** A round tone that rises as the bubble closes. */
    const bubble = (after: number, long: number, from: number, up: number, loud: number) => {
      const o = audio.createOscillator(), g = audio.createGain(), when = t + after;
      o.frequency.setValueAtTime(from * p, when); o.frequency.exponentialRampToValueAtTime(from * p * up, when + long * 0.8);
      fade(g, when, long, loud, 0.006); o.connect(g).connect(out); o.start(when); o.stop(when + long + 0.02);
    };
    /** The water around it, soft and dull. */
    const water = (long: number, from: number, to: number, loud: number) => {
      const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
      s.buffer = noise; f.type = 'lowpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + long);
      fade(g, t, long, loud, 0.013); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5, long + 0.05);
    };
    if (hop) {
      // One deep "ploop", and four drops that fall back in.
      bubble(0, 0.2, 215, 2.3, 0.58); water(0.2, 1100, 380, 0.29);
      bubble(0.13, 0.08, 760, 1.5, 0.19); bubble(0.2, 0.08, 1010, 1.5, 0.145); bubble(0.29, 0.08, 880, 1.5, 0.1); bubble(0.37, 0.08, 1240, 1.5, 0.065);
    } else {
      bubble(0, left ? 0.085 : 0.11, left ? 610 : 400, 1.65, 0.16); bubble(0.07, 0.06, left ? 1050 : 820, 1.4, 0.056); water(0.09, 900, 420, 0.08);
    }
  }
}
