// How a hero is knocked out, lies there and gets up again on the spot.
// The way back with Wim is in view/features/revive.ts. How long all of it takes is in the rules: here is only how the body moves.
// They lie on their back by turning around their feet (`lie`), so whatever they wear comes along and the arms stay at the shoulders.
import { clamp, between as smooth } from '../../../rules/numbers';
import type { More, Pose } from '../../game';

/** When the body comes down on the ground, in milliseconds after the last hit, and when the weapon leaves the hand. */
export const LANDS = 430, LETS_GO = 40;
/** Getting up on the spot, in milliseconds. */
export const GETS_UP = 820;
/** How far the last hit throws them, in tiles. */
const FAR = 0.85;

const { sin, cos, PI } = Math, wrap = (a: number) => Math.atan2(sin(a), cos(a));
type Keys = readonly (readonly [ms: number, value: number])[];
/** Softly from each key to the next, and at rest for a moment in each. */
function along(keys: Keys, ms: number): number {
  if (ms <= keys[0]![0]) return keys[0]![1];
  for (let i = 1; i < keys.length; i++) {
    const [to, value] = keys[i]!, [from, was] = keys[i - 1]!;
    if (ms <= to) { const t = (ms - from) / (to - from); return was + (value - was) * t * t * (3 - 2 * t); }
  }
  return keys.at(-1)![1];
}
/** One jump of a thrown thing: 0 at both ends and `high` in the middle. */
const arc = (ms: number, from: number, to: number, high: number) => { const t = (ms - from) / (to - from); return t > 0 && t < 1 ? 4 * high * t * (1 - t) : 0; };
const bump = (ms: number, at: number, wide: number) => Math.exp(-(((ms - at) / wide) ** 2));
const more = (part: Partial<More>): More => ({ side: 0, x: 0, z: 0, give: 0, head: [0, 0, 0], free: { yaw: 0, elev: 0, far: 1, much: 0 }, feet: [[0, 0, 0, 0], [0, 0, 0, 0]], ...part });
const foot = (z: number, y = 0) => [0, y, z, 0] as const;

/** The body has something to it on the ground, so it lies this far above it, in tiles. */
const THICK = 0.2;
/** Slow breaths, and every few seconds a hand that comes up, asks for help and drops again. since: milliseconds on the ground. */
function lying(since: number): { breath: number; hand: number } {
  const calm = clamp((since - 500) / 500), t = (since - 550) % 2300;
  return { breath: calm * sin(since / 420), hand: since < 550 ? 0 : along([[0, 0], [330, 1], [520, 0.8], [700, 1], [880, 0.8], [1000, 0.9], [1190, 0]], t) };
}

/** What is there to know of a fall: which way they looked, and which way the last hit pushed them. */
export interface Fall { facing: number; push: number }

/** The last hit throws them onto their back. */
export function falls(ms: number, { facing, push }: Fall): Pose {
  const lands = LANDS, since = ms - lands, { breath, hand } = lying(since), turns = wrap(push + PI - facing);
  const lie = along([[0, 0], [90, 0.1], [lands, 1]], ms);
  // The legs go on up as the back hits the ground, and flop down one after the other.
  const legs = (late: number) => along([[60, 0], [250, 4], [lands, 3], [lands + 130 + late, 11], [lands + 340 + late, 0], [lands + 420 + late, 2], [lands + 500 + late, 0]], ms);
  return {
    turn: facing + turns * smooth(0, 230, ms), lie, asleep: ms > 70, step: -FAR * (0.86 * clamp((ms - 30) / (lands - 30)) + 0.14 * smooth(lands, lands + 280, ms)),
    lift: THICK * lie + arc(ms, 40, lands, 0.5) + arc(ms, lands, lands + 210, 0.15) + arc(ms, lands + 210, lands + 320, 0.04) + 0.012 * breath,
    bend: along([[0, 0], [100, 0.5], [lands - 60, 0.3], [lands + 60, -0.12], [lands + 200, 0.22], [lands + 330, 0]], ms) + 0.025 * breath,
    lean: -0.06 * bump(ms, 60, 40), twist: along([[0, 0], [160, 0.3], [lands + 100, 0.1], [lands + 330, 0.14]], ms),
    // Flung out in front while the body is already on its way, and then over the head.
    arms: [{ up: along([[0, 0], [120, 1.15], [lands - 60, 1.05], [lands + 110, 1.85], [lands + 230, 1.5], [lands + 330, 1.78]], ms), out: 0.35 * bump(ms, 150, 90) }, { up: along([[0, 0], [130, 1.05], [lands - 30, 1.1], [lands + 170, 1.5], [lands + 290, 0.3], [lands + 350, 0.42], [lands + 420, 0.34]], ms) + 0.72 * hand, out: 0.3 * bump(ms, 160, 90) }],
    more: more({ feet: [foot(legs(0)), foot(legs(90))], give: 0.12 * bump(ms, lands + 25, 45) }),
  };
}

/** Up again on the spot: they push themselves up, crouch, hop onto their feet and shake their head. was: how they lay there. facing: which way they look now. */
export function getsUp(ms: number, was: Pose, facing: number): Pose {
  const sits = smooth(0, 230, ms), stands = smooth(190, 410, ms), left = 1 - sits, push = smooth(0, 120, ms) * (1 - smooth(260, 420, ms)), shakes = smooth(560, 620, ms) * (1 - smooth(720, GETS_UP, ms));
  const from = was.turn ?? facing, arm = (up = 0) => ({ up: up * left + 0.75 * push + 0.5 * bump(ms, 480, 70), out: 0 });
  return {
    turn: from + wrap(facing - from) * smooth(200, 560, ms), asleep: ms < 200, lie: (was.lie ?? 0) * (1 - 0.55 * sits) * (1 - stands), step: (was.step ?? 0) * (1 - smooth(120, 460, ms)),
    lift: (was.lift ?? 0) * (1 - stands) + arc(ms, 410, 580, 0.16), bend: (was.bend ?? 0) * left + 0.45 * push, lean: 0.24 * smooth(200, 330, ms) * (1 - smooth(380, 520, ms)),
    drop: along([[150, 0], [340, 7], [450, 0], [580, 0], [630, 3.4], [760, 0]], ms), twist: (was.twist ?? 0) * left + 0.3 * shakes * sin(ms / 26), arms: [arm(was.arms?.[0].up), arm(was.arms?.[1].up)],
    more: more({ give: -0.07 * bump(ms, 480, 60) + 0.08 * bump(ms, 625, 40) }),
  };
}
