// Building blocks for the items of worlds with gear. What people hold or wear has the clean steps and ink lines of shapes.ts, like the Thistle Sword.
// Charms, hearts and materials have the softer look of soft.ts, like everything else that people gather.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { bare, join, part, put } from '../shapes';
import { faceted, rings, soft, tube, turned, type Corner, type Three, type Tones } from '../soft';

export type Flat = readonly (readonly [x: number, y: number])[];
export const TAU = Math.PI * 2, O: Three = [0, 0, 0];
export const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
export const ball = (wide = 16, high = 11) => new THREE.SphereGeometry(1, wide, high);
const plain = (g: THREE.BufferGeometry) => { g.deleteAttribute('aLocal'); return g; };

/** A clean part: stretched, turned, moved, and in one color. */
export const piece = (shape: THREE.BufferGeometry, color: number, at: Three = O, turn: Three = O, size: Three | number = 1) => part(put(plain(shape), at, turn, size), color);
/** A soft part, in tones that blend. */
export const round = (shape: THREE.BufferGeometry, tones: Tones, at: Three = O, turn: Three = O, size: Three | number = 1, paint?: (corner: Corner) => void) => soft(put(shape, at, turn, size), tones, paint);
/** A clean stick along points. */
export const rod = (points: readonly Three[], thick: number | ((t: number) => number), color: number, rows = 10, sides = 8) => piece(tube(points, typeof thick === 'number' ? () => thick : thick, rows, sides), color);
/** Turned on a lathe, from its outline. */
export const lathe = (points: Flat, color: number, at: Three = O, turn: Three = O, size: Three | number = 1, sides = 22) => piece(turned(points, 14, sides), color, at, turn, size);

export function outline(points: Flat, smooth = false): THREE.Shape {
  const at = points.map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.Shape(smooth ? new THREE.SplineCurve([...at, at[0]!]).getPoints(points.length * 5).slice(0, -1) : at);
}
/** A flat shape with some depth and a cut edge, facing +z, with its middle at z = 0. */
export const slab = (shape: THREE.Shape, deep: number, cut = 0.01, curves = 14) =>
  new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: cut > 0, bevelSize: cut, bevelThickness: cut, bevelOffset: -cut, bevelSegments: 1, curveSegments: curves }).translate(0, 0, -deep / 2);

/** One side of something flat with a ridge along its middle, such as a blade: from the ridge, which follows `way`, `wide(t)` far to one side. */
export function flank(way: Flat, wide: (t: number) => number, thick: (t: number) => number, side: 1 | -1, rows = 18): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(way.map(([x, y]) => V(x, y))), at: number[] = [], up = V(0, 0, 1), rows3 = Array.from({ length: rows + 1 }, (_, i) => {
    const t = i / rows, mid = curve.getPointAt(t), across = curve.getTangentAt(t).cross(up).multiplyScalar(side * wide(t));
    return { mid, edge: mid.clone().add(across), z: thick(t) };
  });
  for (let i = 0; i < rows; i++) for (const face of [1, -1]) {
    const a = rows3[i]!, b = rows3[i + 1]!, corners = [[a.mid.x, a.mid.y, a.z * face], [a.edge.x, a.edge.y, 0], [b.edge.x, b.edge.y, 0], [b.mid.x, b.mid.y, b.z * face]] as const;
    for (const k of side * face > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) at.push(...corners[k]!);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}

const { woods, golds, teals } = COLORS;
const TWINE = 0xe6d9ba;
/** Rounds of twine for a grip that stands upright. */
export const wound = (from: number, count: number, wide: number, color = TWINE, gap = 0.032) => Array.from({ length: count }, (_, i) => piece(new THREE.TorusGeometry(wide, 0.015, 6, 14), color, [0, from + i * gap, 0], [1.571 + (i % 2 ? 0.1 : -0.1), 0, 0]));
/** The scales of an acorn's cup, on the upper half of an egg around 0. Only as many rows as show. */
export const scales = (wide: number, tall: number, deep: number, colors: readonly [number, number], rows = 4, most = 14) => Array.from({ length: rows }, (_, row) => {
  const up = 0.08 + row * (1.2 / rows), n = Math.max(5, Math.round(most * Math.cos(up)));
  return Array.from({ length: n }, (_, i) => {
    const a = (i + (row % 2) / 2) / n * TAU, out = Math.cos(up), k = 3.4 / most;
    return piece(ball(8, 6), colors[(i + row) % 2]!, [Math.sin(a) * out * wide, Math.sin(up) * tall, Math.cos(a) * out * deep], [-up * 0.8, a, 0], [k * wide * 1.02, tall * 0.62 / Math.sqrt(rows), 0.022]);
  });
}).flat();

/** What tells a charm from a material: a small gold ring to sew it on by, with its lowest point at `y`. */
export const charmRing = (y: number, x = 0, z = 0, size = 0.052) => round(new THREE.TorusGeometry(size, size * 0.3, 8, 20), [0xb4702f, 0xf6c552, 0xffe594], [x, y + size, z]);
/** What tells a connector: a teal band around it. `at` is its middle, and it lies around +y before `turn`. */
export const TEAL: Tones = [0x1f5768, 0x3fa39a, 0x8fd8c4];
export const tealBand = (at: Three, wide: number, turn: Three = O, rounds = 3, thick = 0.02) => Array.from({ length: rounds }, (_, i) => round(new THREE.TorusGeometry(wide, thick, 7, 18).rotateX(Math.PI / 2).translate(0, (i - (rounds - 1) / 2) * thick * 1.7, 0), TEAL, at, turn));

export { bare, join, golds, teals, woods };

/** A side of something flat, as `flank` makes it, in soft tones. */
export const vane = (way: Flat, wide: (t: number) => number, thick: number, side: 1 | -1, tones: Tones, rows = 18, paint?: (corner: Corner) => void) => soft(faceted(flank(way, wide, t => thick * Math.max(0.1, 1 - t ** 3), side, rows)), tones, paint);
/** A soft round thing whose edge follows `edge`, filled out toward the front and back. */
export function pillow(edge: (around: number) => readonly [number, number], deep: number, full = 0.55, sides = 48) {
  return {
    shape: rings(22, sides, (t, a) => { const e = t * Math.PI, k = Math.sin(e) ** full, [x, y] = edge(a); return V(x * k, y * k, -Math.cos(e) * deep); }),
    /** A point on its front, `k` of the way from its middle to its edge. */
    front: (a: number, k: number, out = 0) => { const [x, y] = edge(a); return V(x * k, y * k, deep * Math.sqrt(Math.max(0, 1 - k ** (2 / full))) + out); },
  };
}
/** The edge of a heart, `size` from its middle to its side. */
export const heartEdge = (size: number) => (a: number) => [size * Math.sin(a) ** 3, size * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 + size * 0.1] as const;
/** One stitch of thread from a to b. */
export const stitch = (a: THREE.Vector3, b: THREE.Vector3, tones: Tones, thick = 0.011) => { const mid = a.clone().lerp(b, 0.5); mid.z += thick * 0.6; return soft(tube([a.toArray(), mid.toArray(), b.toArray()], t => thick * (0.55 + 0.45 * Math.sin(Math.PI * t)), 4, 6), tones); };
/** A small bright spot where the light falls on something shiny. */
export const glint = (at: Three, size: Three, turn: Three = O) => bare(round(ball(10, 7), [0xffffff, 0xffffff, 0xffffff], at, turn, size));
