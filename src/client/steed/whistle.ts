// What the Spirit Whistle sounds like as it calls the mount, made in code: two soft, breathy notes, the second one higher.
import { MiningSounds } from '../mining/sounds';

class Whistle extends MiningSounds {
  private note(when: number, long: number, from: number, to: number, loud: number) {
    const a = this.audio!, o = a.createOscillator(), g = a.createGain(), sways = a.createOscillator(), much = a.createGain();
    o.frequency.setValueAtTime(from, when); o.frequency.exponentialRampToValueAtTime(to, when + 0.09); sways.frequency.value = 5.5; much.gain.value = to * 0.006; sways.connect(much).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(loud, when + 0.05); g.gain.setValueAtTime(loud, when + long * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, when + long);
    o.connect(g).connect(this.out); for (const one of [o, sways]) { one.start(when); one.stop(when + long + 0.02); }
    this.hiss(when, long * 0.7, to * 2, to * 2.1, loud * 0.35, 0.03, 4);
  }
  blow() { this.wake(); const t = this.time; if (t === null) return; this.note(t, 0.2, 700, 784, 0.13); this.note(t + 0.17, 0.5, 990, 1175, 0.15); }
}
export const whistle = new Whistle();
