// How Brightbeard swings his weapons. Every blow has three clear beats, as Tobias asked: he snaps into the windup in a few pictures, stands there loaded while his weapon swells with light, and then slashes through in one go, far past whoever he hits.
// Nothing drifts: where he stands still he really does, and between that he is fast. In a windup he is wound up like somebody who throws a hammer: deep in his knees, his back turned to whoever he hits, one foot far behind him, and his weapon stretched out beside and behind him, where it shows from every side. The third cut is a leap.
// Within a blow his hips go first, then his chest, his arms, and his weapon comes last and fastest.
// When a blow lands is up to the rules (WATCH), and these keys are placed around that. A mark `d` is 1 for a blow from his right to his left, and -1 for one back.
import { WATCH } from '../../../rules/features/bosses/knightshift';
import { through } from '../moves/whip';

/** hip: how far his hips are ahead of his chest. around: where his hands are on their way around him, and out: how far from him. x, y, z: where his right hand is, where a blow doesn't go around. The others are as in his pose. */
type Part = 'high' | 'ahead' | 'side' | 'lean' | 'twist' | 'hip' | 'bank' | 'nod' | 'around' | 'out' | 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'rz' | 'ry' | 'lz' | 'ly' | 'blown' | 'spun' | 'strains' | 'loads';
type Key = readonly [at: number, value: number];
type Keys = Partial<Record<Part, Key[]>>;
export type Swing = (part: Part, age: number) => number;

function played(all: readonly Keys[]): Swing {
  const by: Partial<Record<Part, (at: number) => number>> = {};
  for (const keys of all) for (const part of Object.keys(keys) as Part[]) if (!by[part]) {
    const line: Key[] = []; for (const k of all) for (const key of k[part] ?? []) if (!line.length || key[0] > line.at(-1)![0] + 0.012) line.push(key);
    by[part] = through(line);
  }
  return (part, age) => by[part]?.(age) ?? 0;
}

/** How long it takes him to get into a windup, in seconds. */
const SNAP = 0.075;
/** How much light is in his weapon: a little as he is ready, more and more of it while he holds, all of it right before he lets go, and nothing once it goes. */
const loads = (set: number, t: number): Key[] => [[set - SNAP, 0], [set, 0.3], [set + 0.08, 0.34], [t - 0.16, 0.82], [t - 0.055, 1], [t - 0.005, 0]];
/** Into a windup a little too far, back, and then he winds himself up tighter and tighter, like a spring, until it goes. */
const holds = (set: number, goes: number, at: number, over = 1.07): Key[] => [[set, at * over], [set + 0.055, at * 0.97], [goes, at * 1.1]];

/** One cut around him. set: when he stands in his windup. at: when it lands. far: until when he stays where it has swung out. from, to: how high it points before and after, and lifts, ends: how high his hands are then. slow: how much longer it takes than one with his sword. */
interface Cut { d: number; set: number; at: number; far: number; from: number; to: number; lifts: number; ends: number; slow?: number; big?: number; /** How high he leaps into it. */ leaps?: number }
const cut = ({ d, set, at: t, far: f, from, to, lifts, ends, slow: s = 0.7, big = 1, leaps = 0 }: Cut): Keys => ({
  hip: [[set, -0.3 * d], [t - 0.13 * s, -0.34 * d], [t - 0.045 * s, 0.6 * d], [t + 0.04 * s, 0.12 * d], [f, 0]],
  twist: [...holds(set, t - 0.085 * s, -1.5 * d * big), [t - 0.01 * s, 0.1 * d], [t + 0.05 * s, 0.86 * d * big], [t + 0.12 * s, 1.1 * d * big], [f, 1.12 * d * big]],
  around: [...holds(set, t - 0.06 * s, -1.05 * d), [t - 0.004 * s, 0], [t + 0.042 * s, 1], [t + 0.11 * s, 1.34], [f, 1.38]].map(([a, b], i) => [a!, i > 3 ? b! * d : b!] as const),
  out: [[set, 0.82], [t - 0.06 * s, 0.78], [t, 1.36], [t + 0.1 * s, 1.24], [f, 1.16]],
  // His chest turns along, so the end of a blow is out beside him and not behind his back, where nobody would see it.
  yaw: [...holds(set, t - 0.052 * s, -0.95 * d * big, 1.05), [t, -0.05 * d], [t + 0.036 * s, 1.05 * d], [t + 0.1 * s, 1.5 * d * big], [f, 1.56 * d * big]],
  pitch: [...holds(set, t - 0.055 * s, from, 1.1), [t, 0.05], [t + 0.05 * s, to * 0.7], [t + 0.12 * s, to], [f, to]],
  y: [[set, lifts], [t - 0.065 * s, lifts * 1.05], [t, 0.14], [t + 0.11 * s, ends], [f, ends]],
  high: leaps ? [[set, -0.44], [t - 0.25, -0.5], [t - 0.1, leaps], [t - 0.03, leaps * 0.7], [t + 0.05, -0.4], [t + 0.13, -0.46], [f, -0.42]] : [[set - 0.05, 0.05], [set, -0.44], [set + 0.07, -0.4], [t - 0.1 * s, -0.46], [t + 0.02 * s, -0.2], [t + 0.12 * s, -0.38], [f, -0.36]],
  ahead: [...holds(set, t - 0.1 * s, -0.54), [t, 0.36], [t + 0.1 * s, 0.72], [f, 0.74]],
  side: [[set, -0.14 * d], [t - 0.09 * s, -0.16 * d], [t + 0.1 * s, 0.14 * d], [f, 0.14 * d]],
  lean: [[set, 0.2], [t - 0.1 * s, 0.16], [t, 0.34], [t + 0.1 * s, 0.44], [f, 0.42]],
  bank: [[set, 0.26 * d], [t - 0.08 * s, 0.3 * d], [t + 0.04 * s, -0.14 * d], [f, -0.16 * d]],
  // The foot behind the blow steps through with his hips.
  [d > 0 ? 'rz' : 'lz']: [[set, -0.86], [t - 0.12 * s, -0.88], [t + 0.01 * s, 0.7], [f, 0.74]], [d > 0 ? 'ry' : 'ly']: leaps ? [[set, 0], [t - 0.25, 0], [t - 0.1, leaps + 0.3], [t + 0.02, 0], [f, 0]] : [[set, 0], [t - 0.12 * s, 0], [t - 0.055 * s, 0.2], [t + 0.01 * s, 0], [f, 0]],
  [d > 0 ? 'lz' : 'rz']: [[set, 0.38], [t - 0.1 * s, 0.38], [t + 0.03 * s, -0.56], [f, -0.66]], [d > 0 ? 'ly' : 'ry']: leaps ? [[set, 0], [t - 0.22, 0], [t - 0.09, leaps + 0.1], [t + 0.03, 0], [f, 0]] : [[set - 0.1, 0], [set - 0.05, 0.16], [set, 0], [f, 0]],
  blown: [[set, 0.25], [t - 0.07 * s, 0.25], [t + 0.04 * s, 1.5], [f, 0.5]],
  strains: [[set, 0], [set + 0.08, 0.25], [t - 0.12 * s, 1.5], [t - 0.06 * s, 0], [f, 0]], loads: loads(set, t),
});

const S = WATCH.slices.lands, T = WATCH.thrusts.lands, P = WATCH.pounds.lands;
/** For how long he stays where a blow ended, and then the next windup is there. */
const STAYS = 0.19, NEXT = STAYS + SNAP;
/** Down from his right shoulder, down from his left, and once more from the right with all his weight. Each ends low and out beside him, so getting up into the next windup is a big, quick move of its own. Then he coils up low where that has ended, and whirls around once with everything that he has. */
export const slices = played([
  cut({ d: 1, set: 0.02, at: S[0], far: S[0] + STAYS, from: 0.42, to: -0.08, lifts: 0.34, ends: 0.02 }), cut({ d: -1, set: S[0] + NEXT, at: S[1], far: S[1] + STAYS, from: 0.42, to: -0.08, lifts: 0.34, ends: 0.02 }), cut({ d: 1, set: S[1] + NEXT, at: S[2], far: S[2] + STAYS + 0.08, from: 0.62, to: -0.14, lifts: 0.5, ends: -0.04, big: 1.08, leaps: 0.7 }),
  ((t: number, set: number): Keys => ({
    spun: [[0, 0], [set - SNAP, 0], [set, 0.62], [t - 0.13, 0.7], [t + 0.02, -4.9], [t + 0.11, -6.5], [t + 0.5, -6.6], [t + 0.64, -Math.PI * 2]],
    hip: [[set, 0.2], [t - 0.16, 0.2], [t - 0.08, -0.5], [t, -0.2], [t + 0.2, 0]],
    twist: [...holds(set, t - 0.12, 1.3), [t, 0.1], [t + 0.12, -0.8], [t + 0.45, -0.84]],
    around: [...holds(set, t - 0.11, 1.4, 1.03), [t + 0.03, 0.1], [t + 0.13, -1.1], [t + 0.45, -1.2]],
    out: [[set, 0.9], [t - 0.11, 0.9], [t, 1.36], [t + 0.13, 1.24], [t + 0.45, 1.1]],
    yaw: [...holds(set, t - 0.1, 2.5, 1.04), [t, 0.7], [t + 0.06, -1.2], [t + 0.14, -2.2], [t + 0.45, -2.3]],
    pitch: [[set, -0.06], [t - 0.1, -0.06], [t, 0.04], [t + 0.14, 0.24], [t + 0.45, 0.3]],
    y: [[set, -0.04], [t - 0.1, -0.06], [t, 0.14], [t + 0.14, 0.3], [t + 0.45, 0.3]],
    high: [...holds(set, t - 0.16, -0.56), [t - 0.04, 0.16], [t + 0.04, 0], [t + 0.14, -0.22], [t + 0.46, -0.2]],
    ahead: [[set, -0.16], [t - 0.12, -0.2], [t, 0.1], [t + 0.45, 0.16]], side: [[set, 0.14], [t - 0.1, 0.15], [t + 0.14, -0.08], [t + 0.45, -0.08]],
    lean: [[set, 0.34], [t - 0.12, 0.38], [t, 0.1], [t + 0.14, 0.24], [t + 0.46, 0.2]], bank: [[set, -0.16], [t - 0.12, -0.18], [t, 0.14], [t + 0.45, 0.1]],
    rz: [[set, 0.5], [t - 0.12, 0.5], [t + 0.12, -0.42], [t + 0.45, -0.44]], ry: [[set, 0], [t - 0.12, 0], [t - 0.02, 0.26], [t + 0.1, 0]], lz: [[set, -0.76], [t - 0.12, -0.76], [t + 0.12, 0.44], [t + 0.45, 0.44]], ly: [[set, 0], [t + 0.45, 0]],
    blown: [[set, 0.2], [t - 0.12, 0.25], [t + 0.03, 1.8], [t + 0.5, 0.4]],
    strains: [[set, 0], [set + 0.15, 0.3], [t - 0.2, 1], [t - 0.12, 0], [t + 0.45, 0]], loads: loads(set, t - 0.05),
  }))(S[3], S[2] + STAYS + 0.08 + SNAP),
]);

/** Straight through somebody: his spear far back beside him, all of him behind it, and then he stays stretched out for a moment. */
const stab = (set: number, t: number, stays: number): Keys => ({
  hip: [[set, -0.1], [t - 0.11, -0.1], [t - 0.05, 0.44], [t + 0.04, 0.05], [stays, 0]],
  twist: [...holds(set, t - 0.065, -1.4), [t - 0.005, 0.44], [t + 0.04, 0.8], [stays, 0.84]],
  x: [[set, -0.46], [t - 0.07, -0.47], [t, -0.12], [stays, -0.08]], y: [[set, 0.26], [t - 0.07, 0.26], [t, 0.34], [stays, 0.35]], z: [...holds(set, t - 0.05, -0.66, 1.1), [t, 0.74], [t + 0.04, 0.98], [stays, 1]],
  high: [[set, -0.36], [t - 0.09, -0.4], [t - 0.03, -0.16], [t + 0.03, -0.46], [stays, -0.48]], ahead: [...holds(set, t - 0.08, -0.5), [t, 0.42], [t + 0.05, 0.74], [stays, 0.78]], lean: [[set, 0.1], [t - 0.09, 0.08], [t, 0.4], [stays, 0.5]],
  rz: [[set, -0.84], [t, -0.8], [stays, -0.72]], ry: [[set, 0], [stays, 0]], lz: [[set, 0.1], [t - 0.09, 0.1], [t, 1.04], [stays, 1.08]], ly: [[set, 0], [t - 0.09, 0], [t - 0.045, 0.28], [t, 0], [stays, 0]],
  blown: [[set, 0.25], [t - 0.07, 0.25], [t + 0.04, 1.4], [stays, 0.8]],
  strains: [[set, 0], [t - 0.1, 0.8], [t - 0.05, 0], [stays, 0]], loads: loads(set, t),
});
export const stabs = played([stab(0.02, T[0], T[0] + 0.15), stab(T[0] + 0.26, T[1], T[1] + 0.15), stab(T[1] + 0.26, T[2], T[2] + 0.28)]);
/** And then the whole length of the shaft, around him. */
export const sweeps = played([cut({ d: 1, set: T[2] + 0.34, at: T[3], far: T[3] + 0.45, from: 0.2, to: 0.1, lifts: 0.26, ends: 0.14, slow: 0.8, big: 1.06 })]);

/** The hammer around him. He throws it up over his shoulder, and it hangs there while he strains against its weight. Then his hips tear it loose, it comes last and all at once, and takes him along behind it. */
const heave = (d: number, set: number, t: number, lies: number): Keys => ({
  ...cut({ d, set, at: t, far: lies, from: 0.5, to: 0.12, lifts: 0.3, ends: 0.1, slow: 0.84 }),
  yaw: [...holds(set, t - 0.05, -1 * d, 1.06), [t, -0.05 * d], [t + 0.038, 1.05 * d], [t + 0.12, 1.5 * d], [t + 0.3, 1.64 * d], [lies, 1.62 * d]],
  pitch: [...holds(set, t - 0.055, 0.42, 1.2), [t - 0.002, -0.1], [t + 0.05, -0.04], [t + 0.16, 0.1], [lies, 0.14]],
  high: [[set, -0.34], [set + 0.08, -0.5], [t - 0.12, -0.54], [t + 0.02, -0.02], [t + 0.16, -0.4], [lies, -0.38]],
  side: [[set, -0.14 * d], [t - 0.1, -0.14 * d], [t, 0], [t + 0.2, 0.28 * d], [lies, 0.24 * d]],
  lean: [[set, 0.16], [t - 0.1, 0.12], [t + 0.03, 0.36], [t + 0.2, 0.46], [lies, 0.42]],
  nod: [[set, 0.08], [t - 0.1, 0.1], [t, -0.08], [lies, 0]],
  strains: [[set, 0], [t - 0.35, 0.7], [t - 0.12, 1.9], [t - 0.05, 0], [lies, 0]],
});
export const heaves = played([heave(1, 0.06, P[0], P[0] + 0.38), heave(-1, P[0] + 0.54, P[1], P[1] + 0.38)]);
