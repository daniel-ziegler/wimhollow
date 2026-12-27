// Every sound of cutting wood, made in code. Good work adds the same rising notes as in the mine.
import { MiningSounds, NOTES } from '../mining/sounds';

export class WoodSounds extends MiningSounds {
  private rasp: { loud: GainNode; tone: BiquadFilterNode } | null = null;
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
  /** One tree hits the next. */
  knocks(step: number, perfect: boolean) { const t = this.time; if (t === null) return; this.tone(t, 0.2, 150, 50, 1); this.tone(t, 0.08, 420, 210, 0.45, 'triangle'); this.hiss(t, 0.35, 3400, 1800, 0.3, 0.02, 0.7); if (perfect) this.perfect(step); else this.note(0); }
  /** It lands: a deep thump and a wave of leaves. */
  lands() { const t = this.time; if (t === null) return; this.tone(t, 0.45, 105, 30, 1.3); this.tone(t, 0.14, 230, 80, 0.45, 'triangle'); this.hiss(t, 0.7, 4200, 1700, 0.45, 0.03, 0.6); this.patter(t + 0.12, 6, 0.06, 0.08); }
  jams() { const t = this.time; if (t === null) return; this.tone(t, 0.09, 170, 90, 0.5, 'triangle'); this.hiss(t, 0.06, 900, 500, 0.35, 0.001, 3); }
  /** The rasp of a saw. speed: 0 when it stands still. */
  saw(speed: number, forward: boolean) {
    const a = this.audio; if (!a) return;
    if (!this.rasp) {
      const s = a.createBufferSource(), tone = a.createBiquadFilter(), loud = a.createGain(), teeth = a.createOscillator(), bites = a.createGain();
      s.buffer = this.noise; s.loop = true; tone.type = 'bandpass'; tone.Q.value = 1.3; loud.gain.value = 0; teeth.type = 'sawtooth'; teeth.frequency.value = 46; bites.gain.value = 0;
      const cut = a.createGain(); cut.gain.value = 0.6; teeth.connect(bites); bites.gain.value = 0.4; bites.connect(cut.gain);
      s.connect(tone).connect(cut).connect(loud).connect(this.out); s.start(); teeth.start(); this.rasp = { loud, tone };
    }
    this.rasp.loud.gain.setTargetAtTime(this.on ? Math.min(0.5, speed * 0.14) : 0, a.currentTime, 0.02); this.rasp.tone.frequency.setTargetAtTime((forward ? 1500 : 1050) + speed * 130, a.currentTime, 0.03);
  }
}
