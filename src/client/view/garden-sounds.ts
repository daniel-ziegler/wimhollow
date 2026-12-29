// The sounds of a garden and a kitchen, made in code like those of mining, but much softer, because Louise asked for that and people hear them all day: nothing begins with a click, nothing is bright, and a harvest and a finished dish have a few quiet notes.
import type { Game } from '../game';
import { MiningSounds, NOTES } from '../mining/sounds';
import { soundVolume } from '../volume';

/** From how far away someone else's garden is heard, in tiles. */
const HEARD = 9;

/** How loud all of it is beside mining, the highest it lets through in hertz, and the shortest that anything takes to begin, in seconds. */
const SOFT = 0.62, DULL = 1900, BEGINS = 0.014;

class GardenSounds extends MiningSounds {
  override wake() {
    const first = !this.audio;
    super.wake();
    if (!first || !this.audio) return;
    // As if it came through a woollen blanket: what is high fades out.
    const wool = this.audio.createBiquadFilter();
    wool.type = 'lowpass'; wool.frequency.value = DULL; wool.Q.value = 0.4;
    this.out.disconnect(); this.out.connect(wool).connect(soundVolume.speakers(this.audio));
  }
  override near(share: number) { super.near(share * SOFT); }
  protected override hiss(when: number, long: number, from: number, to: number, loud: number, attack = BEGINS, sharp = 1) { super.hiss(when, Math.max(long, 0.06), from, to, loud, Math.max(attack, BEGINS), Math.min(sharp, 1)); }
  /** Always a plain, round tone, which swells instead of starting at once. */
  protected override tone(when: number, long: number, from: number, to: number, loud: number) {
    const a = this.audio!, o = a.createOscillator(), g = a.createGain(), rises = Math.min(BEGINS * 1.5, long / 3);
    o.frequency.setValueAtTime(from, when); o.frequency.exponentialRampToValueAtTime(to, when + long);
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(loud, when + rises); g.gain.setTargetAtTime(0, when + rises, (long - rises) / 4);
    o.connect(g).connect(this.out); o.start(when); o.stop(when + long + 0.05);
  }
  /** Like a thumb on a small wooden harp, an octave lower than in mining. */
  protected override bell(when: number, note: number, loud: number, long = 0.7) { this.tone(when, long, note / 2, note / 2, loud); this.tone(when, long * 0.5, note, note, loud * 0.18); }
  /** Whether this place is close enough to hear. What comes next is as loud as it is near. */
  from(game: Game, { x, z }: { x: number; z: number }): this | null {
    const me = game.position, share = 1 - Math.hypot(x - me.x, z - me.z) / HEARD;
    if (this.time === null || share <= 0) return null;
    this.near(Math.min(1, share * 1.25));
    return this;
  }
  /** A stem snaps, leaves rustle, and one note for each plant, up to five. */
  picks(many: number) {
    const t = this.time!;
    this.hiss(t, 0.03, 2600, 1300, 0.4, 0.001, 2); this.tone(t, 0.07, 420, 190, 0.3); this.hiss(t + 0.02, 0.2, 4200, 2300, 0.22, 0.03, 0.8);
    for (let i = 0; i < Math.min(5, many); i++) this.bell(t + 0.05 + i * 0.065, NOTES[[0, 2, 3, 4, 5][i]!]!, 0.13, 0.45);
  }
  /** A seed goes into loose earth, and a hand pats it down. */
  plants() { const t = this.time!; this.hiss(t, 0.1, 900, 420, 0.4, 0.01); this.patter(t + 0.02, 4, 0.1, 0.12); for (const d of [0.14, 0.27]) { this.tone(t + d, 0.09, 150, 75, 0.3); this.hiss(t + d, 0.05, 620, 320, 0.25, 0.003); } }
  /** Water from a pail, as long as its drops fall. */
  pours(long: number) { const t = this.time!; this.hiss(t, long, 1700, 1100, 0.2, 0.12, 0.7); this.trickles(t + 0.2, long, 16, 0.1); }
  /** The pail goes through the water and comes up full. */
  scoops(comesUp: number) { const t = this.time! + comesUp; this.hiss(t - 0.25, 0.3, 500, 1300, 0.26, 0.12, 0.8); this.tone(t, 0.16, 230, 480, 0.28); this.hiss(t, 0.28, 2100, 900, 0.3, 0.01, 0.8); this.trickles(t + 0.1, 0.45, 6, 0.12); }
  /** Three bites and something good. */
  eats(bite: number) {
    const t = this.time!;
    for (const [i, at] of [bite * 1.25, bite * 2.25, bite * 3.25].entries()) { this.hiss(t + at, 0.05, 1900 - i * 200, 800, 0.36, 0.002, 1.5); this.patter(t + at + 0.02, 3, 0.05, 0.14); this.tone(t + at, 0.05, 260, 150, 0.22); }
    this.bell(t + bite * 4.3, NOTES[2]!, 0.1, 0.5); this.bell(t + bite * 4.3 + 0.09, NOTES[4]!, 0.1, 0.8);
  }
  /** All of one dish, from the first thing that goes in: `hop` seconds for each, `simmer` until it is done. */
  cooks(how: 'pot' | 'pan' | 'oven' | 'board', things: number, hop: number, simmer: number, works: boolean) {
    const t = this.time!, on = t + hop * things, done = t + hop * 3 + simmer;
    for (let i = 0; i < things; i++) {
      const at = t + hop * (i + 1);
      if (how === 'pot') { this.tone(at, 0.13, 240 + i * 45, 560 + i * 70, 0.36); this.hiss(at, 0.12, 1500, 700, 0.2, 0.005); } else { this.tone(at, 0.07, 190 + i * 25, 110, 0.28); this.hiss(at, how === 'pan' ? 0.3 : 0.05, 5200, 3600, 0.22, 0.004, 0.7); }
    }
    const long = done - on;
    // Bubbles in the pot, fat that crackles in the pan, a low fire in the oven.
    if (how === 'pot') this.trickles(on, long, 26, 0.15, 170);
    else { this.hiss(on, long, how === 'pan' ? 5200 : 320, how === 'pan' ? 4300 : 240, how === 'pan' ? 0.08 : 0.2, 0.3, 0.6); for (let i = 0; i < 18; i++) this.hiss(on + long * Math.random(), 0.02, 3200 + Math.random() * 2400, 2400, 0.12, 0.001, 3); }
    if (works) { this.hiss(done, 0.25, 900, 3200, 0.16, 0.06); [0, 2, 3, 5].forEach((n, i) => this.bell(done + 0.05 + i * 0.075, NOTES[n]!, 0.17, i > 2 ? 1.3 : 0.7)); } else { this.tone(done, 0.22, 260, 130, 0.32); this.hiss(done, 0.3, 900, 350, 0.25, 0.02); }
  }
  /** Small round drops, each a tone that bends upwards. */
  private trickles(from: number, long: number, many: number, loud: number, low = 420) { for (let i = 0; i < many; i++) { const f = low * (1 + Math.random() * 1.3); this.tone(from + long * (i + Math.random()) / many, 0.05 + Math.random() * 0.04, f, f * 1.7, loud * (0.5 + 0.5 * Math.random())); } }
}
export const garden = new GardenSounds();
// Browsers play nothing before the first press.
for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, () => garden.wake(), { once: true, capture: true });
