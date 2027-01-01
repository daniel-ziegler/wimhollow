// How Brightbeard swings his weapons. Every blow goes through him like a throw: he draws it far back and it hangs there for a moment, then his hips go, his chest, his arms, and his weapon comes last and fastest.
// After that it swings on, far around, and comes to rest there. The next blow begins from that place, so nothing stops or turns on the spot between two blows.
// When a blow lands is up to the rules (WATCH), and these keys are placed around that. A mark `d` is 1 for a blow from his right to his left, and -1 for one back.
import { WATCH } from '../../../rules/features/bosses/knightshift';
import { through } from '../moves/whip';

/** hip: how far his hips are ahead of his chest. around: where his hands are on their way around him, and out: how far from him. x, y, z: where his right hand is, where a blow doesn't go around. The others are as in his pose. */
type Part = 'high' | 'ahead' | 'side' | 'lean' | 'twist' | 'hip' | 'bank' | 'nod' | 'around' | 'out' | 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'rz' | 'ry' | 'lz' | 'ly' | 'blown' | 'spun' | 'strains';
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
  // He draws back further and further until it goes, and is through in less than a tenth of a second.
  hip: [[b, 0], [t - 0.16 * s, -0.12 * d], [t - 0.06 * s, 0.56 * d], [t + 0.04 * s, 0.1 * d], [f, 0]],
  twist: [[b, -0.78 * d * big], [t - 0.09 * s, -1.08 * d * big], [t - 0.015 * s, 0.05 * d], [t + 0.05 * s, 0.68 * d * big], [t + 0.15 * s, 0.86 * d * big], [f, 0.9 * d * big]],
  around: [[b, -1.15 * d], [t - 0.062 * s, -1.42 * d], [t - 0.004 * s, 0], [t + 0.042 * s, 0.95 * d], [t + 0.14 * s, 1.2 * d], [f, 1.26 * d]],
  out: [[b, 0.92], [t - 0.06 * s, 0.86], [t, 1.34], [t + 0.1 * s, 1.14], [f, 0.95]],
  yaw: [[b, -2.05 * d * big], [t - 0.05 * s, -2.55 * d * big], [t, -0.05 * d], [t + 0.034 * s, 1.75 * d], [t + 0.12 * s, 2.4 * d * big], [f, 2.66 * d * big]],
  pitch: [[b, 0.5], [t - 0.055 * s, 0.68], [t - 0.005 * s, 0.05], [t + 0.034 * s, 0.05], [t + 0.14 * s, 0.4], [f, 0.52]],
  y: [[b, 0.22], [t - 0.07 * s, 0.3], [t, 0.12], [f, 0.22]],
  high: [[b, -0.08], [t - 0.09 * s, -0.26], [t + 0.03 * s, -0.16], [f, -0.12]],
  ahead: [[b, -0.1], [t - 0.1 * s, -0.22], [t - 0.005 * s, 0.26], [t + 0.12 * s, 0.38], [f, 0.26]],
  side: [[b, -0.07 * d], [t - 0.09 * s, -0.12 * d], [t + 0.1 * s, 0.1 * d], [f, 0.08 * d]],
  lean: [[b, 0.04], [t - 0.1 * s, -0.04], [t, 0.24], [f, 0.16]],
  bank: [[b, 0.08 * d], [t - 0.08 * s, 0.15 * d], [t + 0.03 * s, -0.12 * d], [f, -0.11 * d]],
  // The foot behind the blow steps through with his hips.
  [d > 0 ? 'rz' : 'lz']: [[b, -0.38], [t - 0.14 * s, -0.44], [t, 0.4], [f, 0.44]], [d > 0 ? 'ry' : 'ly']: [[b, 0], [t - 0.14 * s, 0], [t - 0.07 * s, 0.14], [t, 0], [f, 0]],
  [d > 0 ? 'lz' : 'rz']: [[b, 0.36], [t - 0.12 * s, 0.34], [t + 0.02 * s, -0.26], [f, -0.36]], [d > 0 ? 'ly' : 'ry']: [[b, 0], [f, 0]],
  blown: [[b, 0.3], [t - 0.07 * s, 0.3], [t + 0.04 * s, 1.45], [f, 0.45]],
});

const S = WATCH.slices.lands, T = WATCH.thrusts.lands, P = WATCH.pounds.lands;
/** Right, left, right. Then he coils up where the third has ended, and whirls around once with everything that he has. */
export const slices = played([
  cut({ d: 1, back: S[0] - 0.42, at: S[0], far: S[0] + 0.32 }), cut({ d: -1, back: S[0] + 0.33, at: S[1], far: S[1] + 0.32 }), cut({ d: 1, back: S[1] + 0.33, at: S[2], far: S[2] + 0.42 }),
  ((t: number): Keys => ({
    spun: [[0, 0], [t - 0.7, 0], [t - 0.2, 0.42], [t - 0.12, 0], [t + 0.02, -5.2], [t + 0.12, -6.6], [t + 0.42, -6.8], [t + 0.65, -Math.PI * 2]],
    hip: [[t - 0.5, 0.12], [t - 0.26, -0.5], [t, -0.2], [t + 0.25, 0]],
    twist: [[t - 0.42, 0.95], [t - 0.24, 0.85], [t, 0.1], [t + 0.16, -0.5], [t + 0.42, -0.66]],
    around: [[t - 0.42, 1.25], [t - 0.16, 1.2], [t + 0.06, 0.1], [t + 0.17, -0.7], [t + 0.42, -1.1]],
    out: [[t - 0.42, 0.9], [t - 0.15, 1], [t, 1.32], [t + 0.16, 1.2], [t + 0.42, 1]],
    yaw: [[t - 0.5, 2.5], [t - 0.12, 2.72], [t + 0.01, 0.7], [t + 0.07, -1.2], [t + 0.18, -2.2], [t + 0.46, -2.6]],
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
  twist: [[back, -0.88], [t - 0.07, -1.16], [t - 0.005, 0.4], [t + 0.04, 0.72], [stays, 0.76]],
  x: [[back, -0.44], [t - 0.09, -0.46], [t, -0.12], [stays, -0.08]], y: [[back, 0.2], [t - 0.09, 0.18], [t, 0.34], [stays, 0.36]], z: [[back, -0.36], [t - 0.05, -0.62], [t, 0.72], [t + 0.04, 0.92], [stays, 0.96]],
  high: [[back, -0.1], [t - 0.1, -0.17], [t + 0.03, -0.18], [stays, -0.2]], ahead: [[back, -0.18], [t - 0.09, -0.32], [t, 0.34], [t + 0.06, 0.5], [stays, 0.54]], lean: [[back, 0.02], [t - 0.12, -0.04], [t, 0.24], [stays, 0.27]],
  rz: [[back, -0.4], [stays, -0.5]], ry: [[back, 0], [stays, 0]], lz: [[back, 0.14], [t - 0.12, 0.12], [t - 0.01, 0.6], [stays, 0.64]], ly: [[back, 0], [t - 0.12, 0], [t - 0.06, 0.14], [t, 0], [stays, 0]],
  blown: [[back, 0.3], [t - 0.08, 0.3], [t + 0.04, 1.3], [stays, 0.8]],
});
export const stabs = played([stab(T[0] - 0.4, T[0], T[0] + 0.2), stab(T[1] - 0.2, T[1], T[1] + 0.2), stab(T[2] - 0.2, T[2], T[2] + 0.28)]);
/** And then the whole length of the shaft, around him. */
export const sweeps = played([cut({ d: 1, back: T[3] - 0.6, at: T[3], far: T[3] + 0.45, slow: 1.1, big: 1.06 })]);

/** The hammer around him. He hauls it back over his shoulder, and it hangs there while he strains against its weight. Then his hips tear it loose, it comes last and all at once, and takes him along behind it. */
const heave = (d: number, back: number, t: number, lies: number): Keys => ({
  ...cut({ d, back, at: t, far: lies, slow: 1.2 }),
  yaw: [[back, -1.75 * d], [t - 0.3, -2.15 * d], [t - 0.06, -2.3 * d], [t, -0.05 * d], [t + 0.045, 1.6 * d], [t + 0.16, 2.1 * d], [t + 0.4, 2.3 * d], [lies, 2.1 * d]],
  pitch: [[back, 0.5], [t - 0.3, 0.72], [t - 0.07, 0.84], [t - 0.005, -0.12], [t + 0.04, -0.02], [t + 0.17, 0.42], [t + 0.42, 0.62], [lies, 0.5]],
  y: [[back, 0.16], [t - 0.3, 0.34], [t - 0.08, 0.4], [t, 0.06], [t + 0.17, 0.24], [lies, 0.22]],
  high: [[back, -0.12], [t - 0.36, -0.3], [t - 0.1, -0.34], [t + 0.04, -0.06], [t + 0.24, -0.2], [lies, -0.12]],
  side: [[back, 0.04 * d], [t - 0.3, 0.16 * d], [t, 0], [t + 0.24, 0.24 * d], [lies, 0.06 * d]],
  lean: [[back, 0.1], [t - 0.3, -0.06], [t - 0.1, -0.1], [t + 0.03, 0.3], [t + 0.3, 0.26], [lies, 0.14]],
  nod: [[back, 0], [t - 0.3, 0.1], [t, -0.08], [lies, 0]],
  strains: [[back, 0], [t - 0.5, 0.3], [t - 0.2, 1], [t - 0.07, 0]],
});
export const heaves = played([heave(1, 0.35, P[0], P[0] + 0.55), heave(-1, P[0] + 0.62, P[1], P[1] + 0.5)]);
