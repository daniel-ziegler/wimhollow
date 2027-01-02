// The right click of the Silver Staff: how they draw it back while it is charged, step by step, and how they throw what has grown on it. Its left click is in storm-dance.ts.
// It is the big fourth swing of that combo, held: the crystal hangs high behind the shoulder and the ball grows on its tip. With each of the five steps they sink lower and haul it further back with a jerk. Let go, and they draw back one last bit while the ball swells, and then the whole staff whips through past the front and hurls it off the tip. Nobody turns around.
import { chargeOf, jumpsOf, STORM } from '../../../rules/features/storm-staff';
import { clamp, mix } from '../../../rules/numbers';
import { tuned } from '../../tune';
import type { Blade } from '../../game';
import type { Stance } from '../features/combat';
import { still } from '../features/bow-pose';
import type { Moment } from './storm-dance';

const MOVES = tuned('storm_staff', 'Right click: how they move', { deep: 1, jerk: 1, shake: 1, lunge: 1, pulls: 1 }, { deep: ['How far they wind up', 0, 1.6], jerk: ['Jerk with each step', 0, 3], shake: ['Trembling when full', 0, 3], lunge: ['Step into the throw', 0, 2], pulls: ['Last pull back before it', 0, 2] });
/** yaw and rise: where the crystal's end points, 0 is ahead. hand: which way the arms reach, and far: how far. slide: how far the hands have slid down to the other end, in tiles. lunge: how far the body is ahead of the feet, in the figure's own units. */
interface Hold { lunge?: number; yaw: number; rise: number; hand: readonly [number, number]; far: number; slide: number; body: Stance }
/** As the button goes down, when it is full, and the last bit further back after letting go. */
const DRAWN: Hold = { yaw: -1.75, rise: 0.62, hand: [-0.75, 0.25], far: 1.3, slide: 0.1, body: [-0.85, 0.08, 3.6, -0.9, 0, 0, 0, 0, 0.12] };
const FULL: Hold = { yaw: -2.25, rise: 0.5, hand: [-1, 0.26], far: 1.2, slide: 0.06, body: [-1.4, 0.13, 7, -1.5, 0, 0, 0, 0, 0.28], lunge: -1.5 };
const PULLED: Hold = { yaw: -2.65, rise: 0.4, hand: [-1.15, 0.2], far: 1.15, slide: 0.1, body: [-1.7, 0.06, 8.6, -1.7, 0, 0, 0, 0, 0.34], lunge: -5 };
/** The ball leaves as the crystal passes the front, the staff runs out to the other side, and there they come up again. */
const THROWN: Hold = { yaw: 0, rise: 0, hand: [0.08, -0.08], far: 2.1, slide: 0.42, body: [0.55, 0.42, 7.2, 2, 0, 0, 0, 0, 0.44], lunge: 8 };
const THROUGH: Hold = { yaw: 0.95, rise: -0.14, hand: [0.72, -0.18], far: 2, slide: 0.42, body: [1.1, 0.4, 7.4, 2.1, 0, 0, 0, 0, 0.45], lunge: 9 };
const SETTLES: Hold = { yaw: 0.8, rise: 0.2, hand: [0.7, -0.02], far: 1.7, slide: 0.3, body: [0.7, 0.2, 3.8, 1.5, 0, 0, 0, 0, 0.14], lunge: 2 };

const numbersOf = ({ yaw, rise, hand, far, slide, body, lunge = 0 }: Hold) => [yaw, rise, hand[0], hand[1], far, slide, ...Array.from({ length: 9 }, (_, i) => body[i] ?? 0), 0, lunge];
const momentOf = (n: readonly number[], glow: number): Moment => ({ stance: n.slice(6, 15) as unknown as Stance, hop: 0, blade: { yaw: n[0]!, elev: n[1]!, wrist: 0, roll: n[15]!, hands: { yaw: n[2]!, elev: n[3]! }, far: n[4]!, slide: n[5]!, glow }, more: { ...still, z: n[16]! * MOVES.lunge } });
const between = (a: readonly number[], b: readonly number[], t: number) => a.map((v, i) => mix(v, b[i]!, t));
const soft = (t: number) => t * t * (3 - 2 * t), quick = (t: number) => 1 - (1 - t) ** 3;
const [drawn, full, pulled, thrown, through, settles] = [DRAWN, FULL, PULLED, THROWN, THROUGH, SETTLES].map(numbersOf) as [number[], number[], number[], number[], number[], number[]];

/** How long ago the last step came, in milliseconds, or null before the first. */
export const stepAgo = (ms: number) => { const steps = jumpsOf(chargeOf(ms)); return steps ? ms - STORM.held - steps * (STORM.full - STORM.held) / STORM.jumps : null; };
/** How long a step takes until they are still again. */
const JERK = 230;

/** How they hold it after so many milliseconds of charging. */
export function charging(ms: number, calm: boolean): { stance: Stance; blade: Blade } {
  const much = chargeOf(ms), steps = jumpsOf(much), ago = stepAgo(ms), q = ago === null ? 1 : clamp(ago / JERK);
  // Each step hauls it back at once, a little too far, and in between it creeps on.
  const at = ((ago === null ? 0 : steps - 1 + quick(q)) * 0.8 + much * STORM.jumps * 0.2) / STORM.jumps * MOVES.deep, jerk = ago === null || calm ? 0 : Math.sin(Math.PI * q) * (1 - q) * MOVES.jerk * (steps === STORM.jumps ? 1.6 : 1);
  const n = between(drawn, full, at), shake = calm ? 0 : Math.sin(ms / 11) * 0.03 * much ** 2 * MOVES.shake;
  n[0]! -= jerk * 0.3; n[1]! += shake - jerk * 0.1; n[6]! -= jerk * 0.28; n[8]! += jerk * 1.1; n[14]! += jerk * 0.1;
  return momentOf(n, 0.15 + 0.85 * much);
}

/** How long the swing goes on after the ball has left, at most, and how long they take to come up again, in milliseconds. And where the staff is as a ball flies off it: still on its way to the front, because there its end moves the way the ball goes. */
const RUNS_OUT = 320, COMES_UP = 280, LEAVES = -0.8;
/** How they go on once it goes off, from however they stood. contact: when what is on the tip leaves. early: how long before that they swing forward. much: how far it was charged. ball: whether a ball flies off. Anything else leaves as the staff points ahead. pours: whether something still pours out of it, which they lean against.
 * The staff speeds up until it leaves and only then slows down again, in one curve without a corner. */
export function shooting(was: Moment, much: number, contact: number, early: number, ball: boolean, pours: boolean): (ms: number) => Moment {
  const from = numbersOf({ yaw: was.blade.yaw, rise: was.blade.elev, hand: [was.blade.hands?.yaw ?? was.blade.yaw, was.blade.hands?.elev ?? was.blade.elev], far: was.blade.far, slide: was.blade.slide ?? 0, body: was.stance }), { deep } = MOVES;
  // Back past their right side, and never the long way around.
  const back = between(between(drawn, pulled, 0.55 + 0.45 * much), pulled, clamp(MOVES.pulls - 1)).map((v, i) => mix(from[i]!, v, clamp(MOVES.pulls) * clamp(deep)));
  from[0]! -= Math.round((from[0]! - pulled[0]!) / (Math.PI * 2)) * Math.PI * 2; if (MOVES.pulls >= 1 && deep >= 1) back[0] = mix(drawn[0]!, pulled[0]!, 0.55 + 0.45 * much);
  const begins = contact - early, first = back[0]!, last = through[0]!, leaves = ball ? LEAVES : 0;
  // As fast after it as before it: the way that is left, at three times its average, takes so long.
  const fast = 2 * (leaves - first) / early, out = Math.min(RUNS_OUT, 3 * (last - leaves) / fast);
  /** Where everything is once the staff has come around so far. */
  const at = (yaw: number) => (yaw < 0 ? between(back, thrown, clamp((yaw - first) / -first)) : between(thrown, through, clamp(yaw / last)));
  const swung = (ms: number) => { const q = (ms - begins) / early, s = clamp((ms - contact) / out); return ms < contact ? first + (leaves - first) * q ** 2 : leaves + (last - leaves) * (1 - (1 - s) ** 3); };
  return ms => {
    if (ms <= begins) return momentOf(between(from, back, soft(clamp(ms / begins))), 0.4 + 0.6 * much);
    if (pours && ms >= contact) return momentOf(thrown, 1);
    const since = ms - contact, glow = since < 0 ? 1 : clamp(1 - since / 260);
    if (since < out) {
      // Hips and chest go first, and the hands a little ahead of the staff, which whips through behind them.
      const staff = at(swung(ms)), hands = at(swung(ms + 12)), body = at(swung(ms + 28 * clamp((ms - begins) / 60)));
      return momentOf(staff.map((v, i) => (i < 2 || i === 5 ? v : i < 5 ? hands[i]! : body[i]!)), glow);
    }
    return momentOf(between(through, settles, soft(clamp((since - out) / COMES_UP))), glow);
  };
}
