// How Brightbeard swings his weapons. Every blow goes through him like a throw: he draws it far back and it hangs there for a moment, then his hips go, his chest, his arms, and his weapon comes last and fastest.
// After that it swings on, far around, and comes to rest there. The next blow begins from that place, so nothing stops or turns on the spot between two blows.
// When a blow lands is up to the rules (WATCH), and these keys are placed around that. A mark `d` is 1 for a blow from his right to his left, and -1 for one back.
import { WATCH } from '../../../rules/features/bosses/knightshift';
import { through } from '../moves/whip';

/** hip: how far his hips are ahead of his chest. around: where his hands are on their way around him, and out: how far from him. x, y, z: where his right hand is, where a blow doesn't go around. The others are as in his pose. */
type Part = 'high' | 'ahead' | 'side' | 'lean' | 'twist' | 'hip' | 'bank' | 'nod' | 'around' | 'out' | 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'ground' | 'u' | 'rz' | 'ry' | 'lz' | 'ly' | 'blown' | 'spun' | 'strains';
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

/** One cut around him. back: when it is drawn back. at: when it lands. far: when it has swung out. slow: how much longer it takes than one with his sword. */
interface Cut { d: number; back: number; at: number; far: number; slow?: number; big?: number }
const cut = ({ d, back: b, at: t, far: f, slow: s = 1, big = 1 }: Cut): Keys => ({
  hip: [[b, 0], [t - 0.17 * s, 0.06 * d], [t - 0.075 * s, 0.46 * d], [t + 0.05 * s, 0.08 * d], [f, 0]],
  twist: [[b, -0.68 * d * big], [t - 0.13 * s, -0.86 * d * big], [t - 0.02 * s, 0.05 * d], [t + 0.1 * s, 0.56 * d * big], [f, 0.7 * d * big]],
  around: [[b, -1.12 * d], [t - 0.1 * s, -1.3 * d], [t - 0.01 * s, 0], [t + 0.07 * s, 0.85 * d], [f, 1.16 * d]],
  out: [[b, 0.92], [t - 0.1 * s, 0.9], [t, 1.3], [t + 0.12 * s, 1.12], [f, 0.95]],
  yaw: [[b, -2.05 * d * big], [t - 0.078 * s, -2.42 * d * big], [t, -0.05 * d], [t + 0.05 * s, 1.5 * d], [t + 0.15 * s, 2.1 * d * big], [f, 2.36 * d * big]],
  pitch: [[b, 0.46], [t - 0.09 * s, 0.56], [t - 0.01 * s, 0.05], [t + 0.05 * s, 0.05], [f, 0.42]],
  y: [[b, 0.2], [t - 0.1 * s, 0.24], [t, 0.12], [f, 0.18]],
  high: [[b, -0.08], [t - 0.12 * s, -0.2], [t + 0.04 * s, -0.12], [f, -0.09]],
  ahead: [[b, -0.09], [t - 0.15 * s, -0.15], [t - 0.01 * s, 0.24], [t + 0.12 * s, 0.3], [f, 0.18]],
  side: [[b, -0.07 * d], [t - 0.13 * s, -0.1 * d], [t + 0.1 * s, 0.09 * d], [f, 0.07 * d]],
  lean: [[b, 0.04], [t - 0.14 * s, 0], [t, 0.2], [f, 0.12]],
  bank: [[b, 0.08 * d], [t - 0.11 * s, 0.12 * d], [t + 0.03 * s, -0.1 * d], [f, -0.09 * d]],
  // The foot behind the blow steps through with his hips.
  [d > 0 ? 'rz' : 'lz']: [[b, -0.38], [t - 0.16 * s, -0.4], [t, 0.38], [f, 0.4]], [d > 0 ? 'ry' : 'ly']: [[b, 0], [t - 0.16 * s, 0], [t - 0.08 * s, 0.13], [t, 0], [f, 0]],
  [d > 0 ? 'lz' : 'rz']: [[b, 0.36], [t - 0.14 * s, 0.34], [t + 0.02 * s, -0.24], [f, -0.34]], [d > 0 ? 'ly' : 'ry']: [[b, 0], [f, 0]],
  blown: [[b, 0.3], [t - 0.1 * s, 0.3], [t + 0.04 * s, 1.35], [f, 0.45]],
});

const S = WATCH.slices.lands, T = WATCH.thrusts.lands, P = WATCH.pounds.lands;
/** Right, left, right. Then he coils up where the third has ended, and whirls around once with everything that he has. */
export const slices = played([
  cut({ d: 1, back: S[0] - 0.25, at: S[0], far: S[0] + 0.28 }), cut({ d: -1, back: S[0] + 0.28, at: S[1], far: S[1] + 0.3 }), cut({ d: 1, back: S[1] + 0.3, at: S[2], far: S[2] + 0.34 }),
  ((t: number): Keys => ({
    spun: [[0, 0], [t - 0.5, 0], [t - 0.36, 0.12], [t - 0.2, -0.7], [t + 0.03, -5], [t + 0.2, -6.5], [t + 0.42, -6.62], [t + 0.65, -Math.PI * 2]],
    hip: [[t - 0.5, 0.12], [t - 0.26, -0.5], [t, -0.2], [t + 0.25, 0]],
    twist: [[t - 0.42, 0.95], [t - 0.24, 0.85], [t, 0.1], [t + 0.16, -0.5], [t + 0.42, -0.66]],
    around: [[t - 0.42, 1.25], [t - 0.16, 1.2], [t + 0.06, 0.1], [t + 0.17, -0.7], [t + 0.42, -1.1]],
    out: [[t - 0.42, 0.9], [t - 0.15, 1], [t, 1.32], [t + 0.16, 1.2], [t + 0.42, 1]],
    yaw: [[t - 0.42, 2.45], [t - 0.16, 2.3], [t + 0.04, 0.7], [t + 0.13, -1], [t + 0.24, -1.9], [t + 0.46, -2.25]],
    pitch: [[t - 0.42, 0.3], [t - 0.16, 0.12], [t, 0.03], [t + 0.14, 0.06], [t + 0.46, 0.42]],
    y: [[t - 0.42, 0.12], [t, 0.14], [t + 0.42, 0.2]],
    high: [[t - 0.42, -0.34], [t - 0.22, -0.3], [t, -0.08], [t + 0.2, -0.2], [t + 0.46, -0.14]],
    ahead: [[t - 0.42, -0.04], [t, 0.08], [t + 0.42, 0.12]], side: [[t - 0.42, 0.06], [t + 0.42, -0.06]],
    lean: [[t - 0.42, 0.2], [t, 0.1], [t + 0.2, 0.18], [t + 0.46, 0.12]], bank: [[t - 0.42, -0.1], [t, 0.12], [t + 0.42, 0.08]],
    rz: [[t - 0.42, 0.3], [t - 0.1, 0.12], [t + 0.2, -0.3]], ry: [[t - 0.3, 0], [t - 0.05, 0.24], [t + 0.14, 0]], lz: [[t - 0.42, -0.3], [t - 0.1, -0.05], [t + 0.2, 0.36]], ly: [[t - 0.3, 0], [t + 0.4, 0]],
    blown: [[t - 0.42, 0.3], [t - 0.1, 1.2], [t + 0.05, 1.7], [t + 0.5, 0.4]],
  }))(S[3]),
]);

/** Straight through somebody: his spear far back beside him, all of him behind it, and then he stays stretched out for a moment. */
const stab = (back: number, t: number, stays: number): Keys => ({
  hip: [[back, -0.05], [t - 0.13, 0], [t - 0.06, 0.44], [t + 0.04, 0.05], [stays, 0]],
  twist: [[back, -0.82], [t - 0.1, -1], [t - 0.005, 0.35], [t + 0.05, 0.62], [stays, 0.6]],
  x: [[back, -0.44], [t - 0.09, -0.46], [t, -0.12], [stays, -0.08]], y: [[back, 0.2], [t - 0.09, 0.18], [t, 0.34], [stays, 0.36]], z: [[back, -0.34], [t - 0.085, -0.5], [t + 0.005, 0.7], [t + 0.05, 0.86], [stays, 0.84]],
  high: [[back, -0.1], [t - 0.1, -0.17], [t + 0.03, -0.18], [stays, -0.2]], ahead: [[back, -0.17], [t - 0.12, -0.24], [t, 0.32], [t + 0.06, 0.44], [stays, 0.42]], lean: [[back, 0.02], [t - 0.12, -0.04], [t, 0.24], [stays, 0.27]],
  rz: [[back, -0.4], [stays, -0.5]], ry: [[back, 0], [stays, 0]], lz: [[back, 0.14], [t - 0.12, 0.12], [t - 0.01, 0.6], [stays, 0.64]], ly: [[back, 0], [t - 0.12, 0], [t - 0.06, 0.14], [t, 0], [stays, 0]],
  blown: [[back, 0.3], [t - 0.08, 0.3], [t + 0.04, 1.3], [stays, 0.8]],
});
export const stabs = played([stab(T[0] - 0.3, T[0], T[0] + 0.15), stab(T[1] - 0.15, T[1], T[1] + 0.15), stab(T[2] - 0.15, T[2], T[2] + 0.26)]);
/** And then the whole length of the shaft, around him. */
export const sweeps = played([cut({ d: 1, back: T[3] - 0.45, at: T[3], far: T[3] + 0.42, slow: 1.25, big: 1.06 })]);

/** The hammer from where it lies behind him, around him to where it lies on the other side. It doesn't want to move, so he hangs his weight on it. His hips tear it loose, it comes late and fast, and it takes him along. u: how far it is on its way, see `carry` in the figure. */
const heave = (d: number, back: number, t: number, lies: number): Keys => ({
  u: [[back, d > 0 ? 0 : 1], [t - 0.4, d > 0 ? -0.05 : 1.05], [t - 0.17, d > 0 ? 0.05 : 0.95], [t - 0.005, d > 0 ? 0.5 : 0.58], [t + 0.075, d > 0 ? 0.86 : 0.14], [t + 0.2, d > 0 ? 1.01 : -0.01], [lies, d > 0 ? 1.05 : -0.05]],
  hip: [[back, 0], [t - 0.42, -0.1 * d], [t - 0.17, 0.52 * d], [t + 0.02, 0.12 * d], [t + 0.25, 0]],
  twist: [[back, -0.45 * d], [t - 0.34, -0.92 * d], [t - 0.17, -0.7 * d], [t, 0.2 * d], [t + 0.15, 0.72 * d], [t + 0.34, 0.86 * d], [lies, 0.62 * d]],
  high: [[back, -0.12], [t - 0.36, -0.3], [t - 0.12, -0.12], [t + 0.05, 0], [t + 0.24, -0.16], [lies, -0.12]],
  ahead: [[back, 0.06], [t - 0.36, 0.16], [t - 0.12, 0.24], [t + 0.06, 0.12], [t + 0.26, 0.2], [lies, 0.12]],
  side: [[back, 0.04 * d], [t - 0.36, 0.2 * d], [t, 0], [t + 0.24, 0.17 * d], [lies, 0.05 * d]],
  lean: [[back, 0.14], [t - 0.34, 0.32], [t - 0.1, 0.16], [t + 0.05, 0.08], [t + 0.24, 0.24], [lies, 0.16]],
  bank: [[back, -0.05 * d], [t - 0.34, -0.2 * d], [t, 0.1 * d], [t + 0.2, 0.18 * d], [lies, 0]],
  nod: [[back, 0], [t - 0.34, 0.12], [t, -0.08], [lies, 0]],
  strains: [[back, 0], [t - 0.55, 0.2], [t - 0.32, 1], [t - 0.14, 0]],
  ground: [[back, 1], [t - 0.22, 1], [t - 0.1, 0], [t + 0.12, 0], [t + 0.24, 1], [lies, 1]],
  [d > 0 ? 'rz' : 'lz']: [[back, -0.34], [t - 0.22, -0.38], [t, 0.46], [lies, 0.48]], [d > 0 ? 'ry' : 'ly']: [[back, 0], [t - 0.22, 0], [t - 0.1, 0.17], [t, 0], [lies, 0]],
  [d > 0 ? 'lz' : 'rz']: [[back, 0.34], [t - 0.16, 0.34], [t + 0.06, -0.26], [lies, -0.34]], [d > 0 ? 'ly' : 'ry']: [[back, 0], [lies, 0]],
  blown: [[back, 0.3], [t - 0.16, 0.35], [t + 0.03, 1.5], [t + 0.35, 0.5], [lies, 0.35]],
});
export const heaves = played([heave(1, 0.3, P[0], P[0] + 0.5), heave(-1, P[0] + 0.55, P[1], P[1] + 0.45)]);
