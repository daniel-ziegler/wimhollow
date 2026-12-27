// The Thistle Sword, whose id is thorn_sword, tied together by hand from two branches, a thistle and a glowcap. The blade stands along y, and it is held at 0.16.
// And the Thistle Greatsword, made the same way and much bigger, which both hands hold.
import * as THREE from 'three';
import { COLORS } from './palette';
import { bare, join, part, put } from './shapes';

const { woods, plums, leaves, stones, teals, golds } = COLORS, PALE = 0xf0d2a0, TWINE = 0xe6d9ba, BLOOM = 0xb079c4;
type Row = readonly [wide: number, y: number];

/** Half of a flat blade, on one side of its middle, with a sharp edge. */
export function half(side: number, edge: readonly Row[], thick = 0.03): THREE.BufferGeometry {
  const at: number[] = [];
  for (let i = 0; i + 1 < edge.length; i++) for (const face of [1, -1]) {
    const [w0, y0] = edge[i]!, [w1, y1] = edge[i + 1]!, z0 = face * thick, z1 = i === edge.length - 2 ? 0 : z0;
    const corners = [[0, y0, z0], [side * w0, y0, 0], [side * w1, y1, 0], [0, y1, z1]] as const;
    for (const k of side * face > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) at.push(...corners[k]!);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}
/** A stick along some points, as thick as `wide` says at each part of the way. */
function stick(points: readonly (readonly [number, number, number])[], wide: (t: number) => number, sides = 8, steps = 28): THREE.BufferGeometry {
  const way = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), tube = new THREE.TubeGeometry(way, steps, 1, sides), at = tube.getAttribute('position'), mid = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    way.getPointAt(i / steps, mid);
    for (let k = 0; k <= sides; k++) { const n = i * (sides + 1) + k; v.fromBufferAttribute(at, n).sub(mid).multiplyScalar(wide(i / steps)).add(mid); at.setXYZ(n, v.x, v.y, v.z); }
  }
  return tube;
}
const thorn = (x: number, y: number, side: number, color: number, long = 0.13, wide = 0.034, up = 1.05, z = 0) => part(put(new THREE.ConeGeometry(wide, long, 6).translate(0, long * 0.35, 0), [x, y, z], [0, 0, -side * up]), color);
/** Rounds of twine. */
const twine = (from: number, count: number, wide: number, gap = 0.032) => Array.from({ length: count }, (_, i) => part(put(new THREE.TorusGeometry(wide, 0.015, 6, 14), [0, from + i * gap, 0], [1.571 + (i % 2 ? 0.1 : -0.1), 0, 0]), TWINE));
/** A glowcap that hangs from the end of the grip, with its cap outward. */
function cap(y: number, wide: number): THREE.BufferGeometry {
  return put(join([
    part(new THREE.CylinderGeometry(wide * 0.34, wide * 0.42, 0.08, 9), stones[4], 0, -0.02), part(put(new THREE.SphereGeometry(1, 16, 8, 0, 6.2832, 0, 1.75), [0, 0.02, 0], [0, 0, 0], [wide, wide * 0.85, wide]), teals[2]),
    ...[[0.3, 0.55], [2.3, 0.6], [4.4, 0.55], [1.3, 0.85], [3.4, 0.85], [5.4, 0.85]].map(([a, d]) => bare(part(put(new THREE.SphereGeometry(1, 8, 6), [Math.sin(a!) * wide * d!, 0.02 + wide * 0.85 * Math.sqrt(1 - d! * d!), Math.cos(a!) * wide * d!], [0, 0, 0], [wide * 0.2, wide * 0.16, wide * 0.2]), golds[3]))),
  ]), [0, y, 0], [Math.PI, 0, 0]);
}
const bark = (from: number, to: number, wide: number, bend = 0.015) => stick([[0, from, 0], [bend, from + (to - from) * 0.35, 0], [-bend, from + (to - from) * 0.7, 0], [0, to, 0]], () => wide, 8, 10);

/** A thistle that the blade grows out of: a green cup at y, and petals around the foot of the blade. */
const flower = (y: number, wide: number, deep: number) => [
  part(put(new THREE.SphereGeometry(1, 14, 9), [0, y, 0], [0, 0, 0], [wide, 0.1, deep]), leaves[1]),
  ...[0, 1].flatMap(row => Array.from({ length: 8 }, (_, i) => { const a = (i + row * 0.5) * 0.785; return part(put(new THREE.ConeGeometry(0.036, 0.1, 4).translate(0, 0.03, 0), [Math.sin(a) * wide * 0.93, y - 0.03 + row * 0.055, Math.cos(a) * deep * 0.93], [0.42, a, 0]), leaves[row ? 2 : 1]); })),
  ...([[12, 0.55, 0.16, plums[2]], [10, 0.28, 0.2, BLOOM], [8, 0.1, 0.22, plums[3]]] as const).flatMap(([n, lean, long, color], row) => Array.from({ length: n }, (_, i) => { const a = (i + row * 0.5) * 6.283 / n, r = 0.86 - row * 0.08; return part(put(new THREE.ConeGeometry(0.036, long, 5).translate(0, long / 2, 0), [Math.sin(a) * wide * r, y + 0.045, Math.cos(a) * deep * r], [lean, a, 0]), color); })),
];
/** One branch carved flat and pale, the other tied across it, and a thistle at the crossing. */
export function thornSword(): THREE.BufferGeometry {
  const left: Row[] = [[0.075, 0.3], [0.1, 0.4], [0.095, 0.58], [0.112, 0.74], [0.1, 0.9], [0.075, 1.02], [0, 1.16]], right: Row[] = [[0.075, 0.3], [0.092, 0.44], [0.108, 0.62], [0.098, 0.79], [0.106, 0.91], [0.07, 1.04], [0, 1.16]];
  return join([
    part(half(-1, left, 0.036), PALE), part(half(1, right, 0.036), woods[3]),
    ...[[0.04, 0.76, 0.15], [-0.03, 0.9, 0.09]].flatMap(([x, y, l]) => [1, -1].map(f => bare(part(put(new THREE.BoxGeometry(0.014, l!, 0.012), [x!, y!, f * 0.026], [0, 0, 0.05]), woods[2])))),
    ...[[1, 0.63], [-1, 0.74], [1, 0.87]].map(([s, y]) => thorn(s! * 0.1, y!, s!, plums[1])),
    part(bark(0.02, 0.3, 0.045), woods[1]),
    part(stick([[-0.27, 0.34, 0], [-0.12, 0.28, 0], [0.1, 0.27, 0], [0.27, 0.24, 0]], t => 0.044 - Math.abs(t - 0.4) * 0.022), woods[1]), ...[[-0.27, 0.34, 0.35], [0.27, 0.24, 0.15]].map(([x, y, a]) => part(put(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 9), [x!, y!, 0], [0, 0, 1.571 - a!]), woods[3])),
    // The blade grows out of the flower: a cup of green scales on the crossing, and petals all around the foot of the blade.
    ...flower(0.33, 0.132, 0.1),
    ...twine(0.08, 5, 0.05), cap(0, 0.085),
  ]);
}
/** A whole young trunk split and carved, with thorns down both edges and two thistles for a guard. It is held at 0.36 and further down. */
export function greatsword(): THREE.BufferGeometry {
  const left: Row[] = [[0.1, 0.6], [0.15, 0.74], [0.135, 0.98], [0.165, 1.24], [0.15, 1.5], [0.12, 1.72], [0, 1.96]], right: Row[] = [[0.1, 0.6], [0.135, 0.8], [0.16, 1.06], [0.14, 1.32], [0.158, 1.54], [0.11, 1.76], [0, 1.96]];
  return join([
    part(half(-1, left, 0.055), PALE), part(half(1, right, 0.055), woods[3]),
    ...[[0.055, 1.12, 0.26], [-0.05, 1.42, 0.2], [0.04, 1.62, 0.12], [-0.06, 0.92, 0.14]].flatMap(([x, y, l]) => [1, -1].map(f => bare(part(put(new THREE.BoxGeometry(0.018, l!, 0.014), [x!, y!, f * 0.042], [0, 0, 0.05]), woods[2])))),
    ...[[1, 0.86], [-1, 0.98], [1, 1.14], [-1, 1.28], [1, 1.42], [-1, 1.58]].map(([s, y]) => thorn(s! * 0.145, y!, s!, plums[1], 0.17, 0.045)),
    part(bark(0.02, 0.6, 0.05), woods[1]),
    part(stick([[-0.4, 0.72, 0], [-0.2, 0.6, 0], [0.12, 0.58, 0], [0.4, 0.68, 0]], t => 0.056 - Math.abs(t - 0.5) * 0.03), woods[1]), ...[[-0.4, 0.72], [0.4, 0.68]].map(([x, y]) => part(put(new THREE.CylinderGeometry(0.045, 0.045, 0.016, 9), [x!, y!, 0], [0, 0, 1.571 - (x! < 0 ? 0.55 : -0.35)]), woods[3])),
    ...flower(0.64, 0.18, 0.13),
    ...twine(0.08, 4, 0.056), ...twine(0.3, 6, 0.056), cap(0, 0.11),
  ]);
}
