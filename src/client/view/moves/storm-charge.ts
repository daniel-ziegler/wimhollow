// The right click of the Silver Staff: how they draw it back while it is charged, step by step, and what it does to them when it goes off. Its left click is in storm-dance.ts.
// The back end points where the bolt will go all the time. With each of the five steps they sink lower, haul the staff further back with a jerk and turn it over in their hands, and once it is full it keeps turning. Then the whole body lunges behind it and drives it forward, the bolt leaves its tip as it is all the way out, and it kicks back. After a longer charge that throws them around once, staff and all.
import { chargeOf, jumpsOf, STORM } from '../../../rules/features/storm-staff';
import { clamp, mix } from '../../../rules/numbers';
import { tuned } from '../../tune';
import type { Blade } from '../../game';
import type { Stance } from '../features/combat';
import { still } from '../features/bow-pose';
import type { Moment } from './storm-dance';

const MOVES = tuned('storm_staff', 'Right click: how they move', { deep: 1, jerk: 1, shake: 1, lunge: 1, kick: 1, turns: 1 }, { deep: ['How far they wind up', 0, 1.6], jerk: ['Jerk with each step', 0, 3], shake: ['Trembling when full', 0, 3], lunge: ['Lunge that throws the bolt', 0, 2], kick: ['Kick when it goes off', 0, 2], turns: ['Turning in the hands when full', 0, 3] });
/** yaw and rise: where the crystal's end points. hand: which way the arms reach, and far: how far. slide: how far the staff is hauled back through the hands, in tiles. lunge: how far the body is ahead of the feet, in the figure's own units. */
interface Hold { lunge?: number; yaw: number; rise: number; hand: readonly [number, number]; far: number; slide: number; body: Stance }
const BACK = -Math.PI;
/** As the button goes down, and when it is full. */
const DRAWN: Hold = { yaw: BACK, rise: 0.14, hand: [-1.05, -0.45], far: 1.1, slide: 0, body: [-0.6, 0.12, 2.4, 0.8, 0, 0, 0, 0, 0] };
const FULL: Hold = { yaw: BACK, rise: 0.3, hand: [-1.5, -0.3], far: 1.2, slide: 0.3, body: [-1.3, 0.04, 6.6, 1.7, 0, 0, 0, 0, 0.12] };
/** The staff all the way out in front of them, thrown back by what left it, wide beside them while they whirl around, and at rest between two blows. */
const OUT: Hold = { yaw: BACK, rise: 0.02, hand: [-0.3, -0.18], far: 1.65, slide: -0.3, body: [0.95, 0.42, 4.6, 2.3, 0, 0, 0, 0, 0.14], lunge: 9 };
const KICKED: Hold = { yaw: BACK + 0.12, rise: -0.42, hand: [-0.7, 0.15], far: 1.2, slide: 0.1, body: [-0.25, -0.16, 1.6, 1.3, 0, 0, 0, 0, -0.18], lunge: -2 };
const WHIRLS: Hold = { yaw: -2.1, rise: 0.08, hand: [-1.2, 0.05], far: 1.7, slide: 0.15, body: [-0.35, 0.02, 2.6, 0.4, 0, 0, 0, 0, 0] };
const REST: Hold = { yaw: -1.15, rise: 0.5, hand: [0.3, -0.3], far: 1.25, slide: 0.35, body: [-0.2, 0.08, 1.2, 0.6, 0, 0, 0, 0, 0] };
/** Without a real charge it only gives a little, and goes back the short way. */
const EASED: Hold = { yaw: BACK, rise: 0.1, hand: [-0.45, -0.25], far: 1.35, slide: 0, body: [0.5, 0.2, 2.8, 1.5, 0, 0, 0, 0, 0], lunge: 3 };

const numbersOf = ({ yaw, rise, hand, far, slide, body, lunge = 0 }: Hold) => [yaw, rise, hand[0], hand[1], far, slide, ...Array.from({ length: 9 }, (_, i) => body[i] ?? 0), 0, lunge];
const momentOf = (n: readonly number[], glow: number): Moment => ({ stance: n.slice(6, 15) as unknown as Stance, hop: 0, blade: { yaw: n[0]!, elev: n[1]!, wrist: 0, roll: n[15]!, hands: { yaw: n[2]!, elev: n[3]! }, far: n[4]!, slide: n[5]!, glow }, more: { ...still, z: n[16]! * MOVES.lunge } });
const between = (a: readonly number[], b: readonly number[], t: number) => a.map((v, i) => mix(v, b[i]!, t));
const soft = (t: number) => t * t * (3 - 2 * t), quick = (t: number) => 1 - (1 - t) ** 3;
const [drawn, full, out, kicked, wide, rest, eased] = [DRAWN, FULL, OUT, KICKED, WHIRLS, REST, EASED].map(numbersOf) as [number[], number[], number[], number[], number[], number[], number[]];

/** Its crystal looks the same after half a turn, so nobody has to see it go back all the way. */
export const settled = (roll: number) => roll - Math.round(roll / Math.PI) * Math.PI;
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
  n[1]! += shake + jerk * 0.1; n[5]! += jerk * 0.18; n[6]! -= jerk * 0.28; n[8]! += jerk * 1.1; n[14]! += jerk * 0.1;
  if (!calm) n[15] = Math.PI * (ago === null ? 0 : steps - 1 + soft(q)) + (steps === STORM.jumps ? Math.max(0, ago! - JERK) / 95 * MOVES.turns : 0);
  return momentOf(n, 0.15 + 0.85 * much);
}

/** How long they push on after the bolt, and when the kick is over, in milliseconds after it left. */
const HOLDS = 80, BACK_AT = 190;
/** How they go on once it goes off, from however they stood. contact: when the bolt leaves. much: how far it was charged. pours: whether something still pours out of it, which they lean against. */
export function shooting(was: Moment, much: number, contact: number, pours: boolean): (ms: number) => Moment {
  const from = numbersOf({ yaw: was.blade.yaw, rise: was.blade.elev, hand: [was.blade.hands?.yaw ?? was.blade.yaw, was.blade.hands?.elev ?? was.blade.elev], far: was.blade.far, slide: was.blade.slide ?? 0, body: was.stance });
  from[15] = settled(was.blade.roll);
  // Never the long way around into the thrust.
  from[0]! -= Math.round((from[0]! - BACK) / (Math.PI * 2)) * Math.PI * 2;
  const begins = contact * 0.45, whirls = much > 0.15 && !pours, strong = (0.45 + 0.55 * much) * MOVES.kick, back = between(eased, kicked, strong), thrust = between(eased, out, 0.6 + 0.4 * much);
  const onward = thrust.slice(); onward[5]! -= 0.08; onward[16]! += 1.5;
  // One last bit further back before it shoots forward.
  const coil = between(from, [...drawn.slice(0, 5), 0.25, -1.1, ...drawn.slice(7, 16), -5], much ? 0.15 : 0.75);
  if (much) coil[16] = -5;
  return ms => {
    if (ms < begins) return momentOf(between(from, coil, soft(clamp(ms / begins))), 0.3 + 0.7 * much);
    if (ms < contact) return momentOf(between(coil, thrust, clamp((ms - begins) / (contact - begins)) ** 1.6), 1);
    const since = ms - contact, glow = clamp(1 - since / 260);
    if (pours) return momentOf(thrust, 1);
    // They push on after it for a moment, and then it throws them back.
    if (since < HOLDS) return momentOf(between(thrust, onward, quick(since / HOLDS)), glow);
    if (since < BACK_AT) return momentOf(between(onward, back, soft(clamp((since - HOLDS) / (BACK_AT - HOLDS)))), glow);
    if (!whirls) return momentOf(back, glow);
    // Around once with the whole body. It sets off as the kick runs out, and slows down into the way it is held between two blows.
    const t = clamp((since - BACK_AT + 15) / 345), turned = t < 0.4 ? t * t / 0.4 : 1 - (1 - t) ** 2 / 0.6;
    const held = t < 0.4 ? between(back, wide, soft(t / 0.4)) : between(wide, rest, soft((t - 0.4) / 0.6));
    return { ...momentOf(held, glow), spin: Math.PI * 2 * turned, hop: 2.2 * much * Math.sin(Math.PI * clamp(t * 1.5)) };
  };
}
