// The Emberwood Greatbow, the largest thing that anyone carries: as tall as its owner. It is a recurve bow, so it is broad seen from the front and thin from the side, and its ends curl away from the string.
// Two woods are glued in layers: white birch with its bark on, and ember wood that was charred black, which shows between the layers, runs out of the grip into both limbs, and makes the ends. Its grip is below the middle, so that it is this large and still stays off the ground.
import * as THREE from 'three';
import type { Shape } from '../items';
import { ball, bare, join, O, piece, rod, wound, type Flat } from './pieces';

/** Birch: its bark, the shade of it toward the string, and the dark marks across it. */
export const BIRCHBARK = { PALE: 0xfffaee, SHADE: 0xe9dcc6 } as const;
/** Ember wood that was charred black: the wood, where light falls on it, and the red heart that shows where it was cut. */
export const CHARRED = { COAL: 0x292029, LIT: 0x4a3a42, HEART: 0xc4573a } as const;
const { PALE, SHADE } = BIRCHBARK, { COAL, LIT, HEART } = CHARRED;
/** How far from the grip its string is tied, up and down, in tiles. See `TIED` in people.ts. */
export const GREATBOW = { up: 0.98, low: 0.56 } as const;

/** A thin board that follows a curve in x and y: `wide(t)` to each side in z, `thick(t)` to the front and back, and its middle `out(t)` toward the target. Only the part from `from` to `to`. */
function lath(line: THREE.CatmullRomCurve3, s: 1 | -1, wide: (t: number) => number, thick: (t: number) => number, out: (t: number) => number = () => 0, from = 0, to = 1, rows = 22): THREE.BufferGeometry {
  // Its faces are a little round, and its edges thin.
  const SECTION = [[1, 0], [0.72, 0.8], [0, 1], [-0.72, 0.8], [-1, 0], [-0.72, -0.8], [0, -1], [0.72, -0.8]] as const, at: number[] = [];
  const row = Array.from({ length: rows + 1 }, (_, i) => {
    const t = from + (to - from) * i / rows, p = line.getPointAt(t), go = line.getTangentAt(t), nx = go.y * s, ny = -go.x * s, w = wide(t), h = thick(t), o = out(t);
    return SECTION.map(([z, n]) => [p.x + nx * (o + n * h), p.y + ny * (o + n * h), z * w] as const);
  });
  const face = (a: readonly number[], b: readonly number[], c: readonly number[]) => at.push(...(s > 0 ? [...a, ...b, ...c] : [...a, ...c, ...b]));
  for (let i = 0; i < rows; i++) for (let k = 0; k < 8; k++) { const n = (k + 1) % 8, a = row[i]![k]!, b = row[i]![n]!, c = row[i + 1]![n]!, d = row[i + 1]![k]!; face(a, b, c); face(a, c, d); }
  for (let k = 1; k < 7; k++) { face(row[0]![0]!, row[0]![k + 1]!, row[0]![k]!); face(row[rows]![0]!, row[rows]![k]!, row[rows]![k + 1]!); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}

export function emberwoodGreatbow(string = true): Shape {
  const y = 0.16;
  /** One limb, whose string is tied so far from the grip. */
  const limb = (s: 1 | -1, long: number) => {
    const way: Flat = ([[0.04, 0.04], [0.085, 0.2], [0.095, 0.4], [0.045, 0.62], [-0.06, 0.82], [-0.15, 0.94], [-0.175, 1.03], [-0.125, 1.13], [-0.03, 1.19]] as const).map(([x, k]) => [x, y + s * k * long]), line = new THREE.CatmullRomCurve3(way.map(([a, b]) => new THREE.Vector3(a, b, 0)));
    const wide = (t: number) => 0.05 + 0.058 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.92)) ** 0.9, thick = (t: number) => 0.025 * (1 - t * 0.35);
    // The bark's dark marks, across the front and the back.
    const marks = ([[0.3, -0.35, 0.05], [0.37, 0.45, 0.034], [0.45, -0.1, 0.07], [0.54, 0.5, 0.036], [0.6, -0.45, 0.044], [0.69, 0.2, 0.05]] as const).flatMap(([t, across, wideOf]) => {
      const p = line.getPointAt(t), go = line.getTangentAt(t), lean = Math.atan2(go.y, go.x);
      return [1, -1].map(front => { const n = front * (thick(t) * 2 - 0.004); return bare(piece(new THREE.CapsuleGeometry(0.0095, wideOf, 3, 6).rotateX(Math.PI / 2), COAL, [p.x + go.y * s * n, p.y - go.x * s * n, across * wide(t) * front], [0, 0, lean])); });
    });
    /** The black wood of the grip runs out into the limb and ends in a point, on both faces. */
    const tongue = (front: 1 | -1, to: number, w: number, color: number, more: number) => piece(lath(line, s, t => 0.004 + wide(t) * w * Math.max(0, 1 - (t / to) ** 1.6), () => 0.009, t => front * (thick(t) * 1.75 + more), 0, to, 14), color);
    return [
      piece(lath(line, s, t => wide(t) * 1.06, t => thick(t) * 0.62), COAL),
      piece(lath(line, s, t => wide(t) * 0.94, t => thick(t) * 0.8, t => thick(t) * 1.02, 0, 0.84), PALE), piece(lath(line, s, t => wide(t) * 0.94, t => thick(t) * 0.8, t => -thick(t) * 1.02, 0, 0.84), SHADE),
      ...marks, tongue(1, 0.3, 0.98, COAL, 0), tongue(-1, 0.3, 0.98, COAL, 0), bare(tongue(1, 0.2, 0.42, HEART, 0.006)),
      // Its end is all black, and the string is tied around where it begins.
      piece(lath(line, s, t => wide(t) * 1.12, t => thick(t) * 2.3, () => 0, 0.8, 1, 10), COAL), bare(piece(lath(line, s, t => wide(t) * 0.5, () => 0.006, t => thick(t) * 2.25, 0.84, 0.97, 8), LIT)),
      piece(ball(10, 7), PALE, [way[8]![0], way[8]![1], 0], O, [0.03, 0.026, 0.05]),
      piece(new THREE.TorusGeometry(0.05, 0.014, 6, 14), SHADE, [-0.165, y + s * long, 0], [1.571, s * -0.5, 0], [0.85, 1.25, 1]),
    ];
  };
  return { solid: join([
    ...limb(1, GREATBOW.up), ...limb(-1, GREATBOW.low),
    // The grip, narrow where the hand is.
    rod([[0.07, y - 0.15, 0], [0.045, y - 0.07, 0], [0.034, y, 0], [0.045, y + 0.07, 0], [0.07, y + 0.15, 0]], t => 0.052 + 0.01 * Math.sin(Math.PI * 2 * Math.abs(t - 0.5)), COAL, 14), ...wound(y - 0.064, 5, 0.058, SHADE).map(o => o.translate(0.036, 0, 0)),
    ...(string ? [rod([[-0.17, y + GREATBOW.up, 0], [-0.17, y - GREATBOW.low, 0]], 0.01, 0xfff0d8, 2, 5)] : []),
  ]) };
}
