// Every sound of cutting wood, made in code. Good work adds the same rising notes as in the mine.
import { MiningSounds, NOTES } from '../mining/sounds';

export class WoodSounds extends MiningSounds {
  /** Too hard: a hollow knock, a sour clink of the blade, and the handle that rattles after it. */
  knocks() {
    const t = this.time; if (t === null) return; const p = 0.97 + Math.random() * 0.06;
    this.tone(t, 0.09, 620 * p, 410, 0.6, 'triangle'); this.tone(t, 0.07, 250 * p, 150, 0.5); this.hiss(t, 0.02, 5200, 3000, 0.45, 0.001);
    for (const [f, v, l] of [[1980, 0.13, 0.18], [3130, 0.08, 0.12]] as const) this.tone(t, l, f * p, f * p * 0.94, v, 'triangle');
    for (let i = 0; i < 4; i++) this.hiss(t + 0.06 + i * 0.038, 0.022, 1100 - i * 120, 600, 0.16 * (1 - i / 5), 0.001, 5);
  }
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
  /** The light passes the trunk, `after` seconds from now. The more perfect ones in a row, the more plays along: first a wooden tick, then a low note, and last a small melody. */
  beat(after: number, beat: number, streak: number, big: boolean) {
    const now = this.time; if (now === null) return; const t = now + after, low = [130.81, 196, 220, 174.61][((beat % 8) + 8) % 8 >> 1]!;
    this.tone(t, big ? 0.09 : 0.05, big ? 620 : 880, big ? 440 : 700, big ? 0.17 : 0.09, 'triangle');
    if (streak >= 2) this.tone(t, big ? 0.6 : 0.34, big ? low / 2 : low, big ? low / 2 : low, 0.24, 'triangle');
    if (streak >= 4) this.bell(t, NOTES[[0, 2, 3, 4, 7, 4, 3, 2][beat & 7]!]!, 0.06, 0.5);
  }
  /** A tree gets away: a soft run of notes up into the air, `after` seconds from now. */
  flees(after: number) { const t = this.time; if (t !== null) { [0, 1, 2, 4, 5, 7].forEach((n, i) => this.bell(t + after + i * 0.06, NOTES[n]! * 2, 0.07, 0.9)); this.hiss(t + after, 0.6, 1800, 6500, 0.1, 0.1, 0.7); } }
  /** A rare tree is won. */
  gives() { const t = this.time; if (t !== null) [0, 2, 4, 5, 7].forEach((n, i) => this.bell(t + i * 0.08, NOTES[n]!, 0.15, 1.3)); }
  /** A find that is nice, but not yet rare. */
  nice() { const t = this.time; if (t !== null) [2, 4, 5].forEach((n, i) => this.bell(t + i * 0.07, NOTES[n]!, 0.14, 0.9)); }
}
