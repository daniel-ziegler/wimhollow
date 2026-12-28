// The light on the longer first trail (worlds with `intro`). It goes with the story instead of the clock, so that everyone sees each part at its best:
// people wake in the mist of dawn, learn by day, meet the Seamantis in the last sun, and sew by night among the lamps she woke. Then a new day comes.
// Only this browser's picture: what the rules do at night still goes by the clock.
import { DAY, middleOf, ROUND_MS, type Phase } from '../rules/daytime';
import { stepsOf, type GuideStep } from '../rules/features/guide-steps';
import { clock, tellTime } from './view/sky';

const STEPS = stepsOf(true);
const SECOND = 1000;
const startOf = (phase: Phase) => middleOf(phase) - DAY.find(([p]) => p === phase)![1] / 2;
/** The light from each of these steps on, until the next one here. */
const LIGHT: readonly (readonly [GuideStep, number])[] = [
  ['puzzle', middleOf('dawn')],
  ['bench', startOf('day') + 12 * SECOND],
  ['wood', middleOf('day')],
  // Late in the day, so that the sun can sink while people walk to her.
  ['garden3', startOf('dusk') - 42 * SECOND],
  // The last sun, but not all of dusk: the red ground of the fight has to show.
  ['mantis', startOf('dusk') + 8 * SECOND],
  ['sew', startOf('night') + 40 * SECOND],
];
/** How many times faster than the clock the light goes to the next one, and back to everyone's clock at the end. */
const PACE = 7, HOME = 10;
/** The new day at the end: the light goes on to the middle of dawn, and stays about there for so long. */
const DAWN = ROUND_MS + middleOf('dawn'), RESTS = 40 * SECOND;
/** How long the night after the Seamantis lasts for whoever sews no patch on. Nobody has to, so morning comes without it too. */
const NIGHT = 180 * SECOND;

export class StoryLight {
  private at: number | null = null;
  private last: GuideStep | null = null;
  private rested = 0;
  /** How long this night has lasted. */
  private slept = 0;
  /** now: where the group is, or null where the light follows the clock. */
  frame(now: GuideStep | null, elapsedMs: number) {
    this.slept = now === 'sew' ? this.slept + elapsedMs : 0;
    const step = this.slept > NIGHT ? 'done' : now;
    const before = this.last;
    this.last = step;
    if (step === null || (step === 'done' && this.at === null)) { this.at = null; this.rested = 0; tellTime(null); return; }
    if (step === 'done' && this.at! < DAWN) this.at = Math.min(DAWN, this.at! + elapsedMs * HOME);
    else if (step === 'done' && this.rested < RESTS) { this.rested += elapsedMs; this.at! += elapsedMs * 0.3; }
    else if (step === 'done') {
      // And on until it is as late as for everyone else.
      const left = ((clock() - this.at!) % ROUND_MS + ROUND_MS) % ROUND_MS;
      if (left < elapsedMs * HOME) { this.at = null; tellTime(null); return; }
      this.at! += elapsedMs * HOME;
    } else {
      const to = LIGHT.findLast(([from]) => STEPS.indexOf(from) <= STEPS.indexOf(step))![1];
      // At once for whoever comes in the middle of it, or starts over.
      this.at = this.at === null || before === null || this.at > to ? to : Math.min(to, this.at + elapsedMs * PACE);
    }
    tellTime(this.at!);
  }
}
