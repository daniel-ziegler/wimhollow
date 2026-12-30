// What a chest sounds like as it opens, made in code: the wood creaks under what pushes from inside, the lid flies open, and each thing that comes out has a note, one higher than the last.
import { MiningSounds, NOTES } from './mining/sounds';

export class ChestSounds extends MiningSounds {
  /** It holds its breath. */
  strains() { const t = this.time; if (t === null) return; for (const [d, f] of [[0, 240], [0.09, 275], [0.17, 320]] as const) { this.tone(t + d, 0.05, f, f * 0.8, 0.2, 'triangle'); this.hiss(t + d, 0.03, 1500, 900, 0.22, 0.002, 3); } this.hiss(t, 0.24, 500, 2400, 0.1, 0.2); }
  opens() { const t = this.time; if (t === null) return; this.tone(t, 0.16, 210, 78, 0.75); this.hiss(t, 0.05, 1900, 700, 0.6, 0.001, 1.5); this.hiss(t + 0.02, 0.4, 900, 3800, 0.16, 0.07); this.tone(t + 0.19, 0.08, 165, 95, 0.32); this.hiss(t + 0.19, 0.04, 1300, 600, 0.24, 0.001, 2); for (const [i, n] of [0, 3].entries()) this.bell(t + 0.03 + i * 0.03, NOTES[n]! / 2, 0.13, 1.2); }
  /** step: which one it is. last: the end of the tune, a little fuller. */
  rises(step: number, last: boolean) { const t = this.time; if (t === null) return; const f = NOTES[Math.min(step + 2, NOTES.length - 1)]!; this.bell(t, f, 0.15, last ? 1.1 : 0.55); if (last) this.bell(t + 0.05, f * 1.5, 0.08, 1.1); }
  lands(step: number) { const t = this.time; if (t === null) return; this.tone(t, 0.07, 420 + step * 45, 640 + step * 60, 0.15, 'triangle'); this.hiss(t, 0.02, 2600, 1800, 0.09, 0.001); }
  /** The light goes out and the lid settles: nothing is left. */
  empties() { const t = this.time; if (t === null) return; this.tone(t, 0.22, 300, 150, 0.13); this.tone(t + 0.14, 0.06, 170, 110, 0.22); this.hiss(t + 0.14, 0.03, 1100, 600, 0.14, 0.001, 2); }
  shuts() { const t = this.time; if (t === null) return; this.tone(t, 0.13, 180, 70, 0.5); this.hiss(t, 0.04, 1600, 600, 0.36, 0.001, 1.5); }
}
