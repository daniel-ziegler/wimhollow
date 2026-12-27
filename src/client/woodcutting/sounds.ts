// Every sound of cutting wood, made in code. Good work adds the same rising notes as in the mine.
import { MiningSounds, NOTES } from '../mining/sounds';

export class WoodSounds extends MiningSounds {
  /** An axe in wood: a short knock with a hollow note, and a few chips. */
  chop(hard: number) {
    const t = this.time; if (t === null) return;
    const p = 0.94 + Math.random() * 0.12;
    this.tone(t, 0.1, 210 * p, 82, 0.8 + 0.3 * hard); this.tone(t, 0.06, 540 * p, 330, 0.3, 'triangle'); this.hiss(t, 0.05, 2300 * p, 700, 0.55, 0.001); this.hiss(t + 0.02, 0.07, 900, 400, 0.25, 0.002);
    this.patter(t + 0.08, 2 + hard * 2, 0.1, 0.05);
  }
  note(step: number) { const t = this.time; if (t !== null) this.bell(t + 0.012, NOTES[Math.min(step, 7)]!, 0.17); }
  /** A wedge splits out: two dry cracks. */
  splits(wide: number) { const t = this.time; if (t === null) return; for (const d of [0, 0.045]) { this.hiss(t + d, 0.05, 1500, 600, 0.6 * (0.5 + wide), 0.001, 2); this.tone(t + d, 0.07, 330 - d * 1500, 140, 0.4 * (0.5 + wide), 'triangle'); } this.patter(t + 0.12, 4, 0.05, 0.09); }
  /** The tree gives way: groaning wood. */
  creaks() { const t = this.time; if (t === null) return; for (let i = 0, d = 0; i < 11; i++) { d += 0.075 * (1 - i / 18); this.tone(t + d, 0.05, 150 + i * 9 + Math.random() * 30, 95, 0.2, 'sawtooth'); this.hiss(t + d, 0.03, 700, 420, 0.22, 0.001, 4); } }
  /** It lands: a deep thump and a wave of leaves. */
  lands() { const t = this.time; if (t === null) return; this.tone(t, 0.45, 105, 30, 1.3); this.tone(t, 0.14, 230, 80, 0.45, 'triangle'); this.hiss(t, 0.7, 4200, 1700, 0.45, 0.03, 0.6); this.patter(t + 0.12, 6, 0.06, 0.08); }
  /** The air as an axe cuts through it. hard: from 0 to 1. */
  slash(hard: number, echo = false) { const t = this.time; if (t === null) return; this.hiss(t, 0.16 + 0.1 * hard, 6200, 1300, 0.28 + 0.25 * hard, 0.004, 0.9); if (hard > 0.5) this.bell(t + 0.01, echo ? 2093 : 1568, 0.07, 0.6); }
  /** One beat, `after` seconds from now. The longer someone stays on it, the more plays along: first a wooden tick, then a low note, a soft shaker between the beats, and last a small melody. */
  beat(after: number, long: number, beat: number, streak: number, big: boolean) {
    const now = this.time; if (now === null) return; const t = now + after, bar = ((beat % 16) + 16) % 16, low = [130.81, 130.81, 196, 196, 220, 220, 174.61, 196][bar >> 1]!;
    this.tone(t, 0.05, big ? 1180 : 880, big ? 900 : 700, big ? 0.16 : 0.09, 'triangle');
    if (streak >= 2) this.tone(t, 0.34, low, low, 0.24, 'triangle');
    if (streak >= 4) { this.hiss(t + long / 2, 0.05, 6500, 5200, 0.09, 0.004); this.hiss(t + long * 0.75, 0.035, 7000, 6000, 0.05, 0.004); }
    if (streak >= 6) { const up = [0, 2, 3, 4, 7, 4, 3, 2][beat & 7]!; this.bell(t, NOTES[up]!, 0.06, 0.5); this.bell(t + long / 2, NOTES[(up + 2) % 8]!, 0.045, 0.4); }
  }
  /** A find that is nice, but not yet rare. */
  nice() { const t = this.time; if (t !== null) [2, 4, 5].forEach((n, i) => this.bell(t + i * 0.07, NOTES[n]!, 0.14, 0.9)); }
}
