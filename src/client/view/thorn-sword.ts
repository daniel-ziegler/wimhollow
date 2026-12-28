// The Wooden Sword, whose id is thorn_sword, carved and tied together by hand from two branches. The blade stands along y, and it is held at 0.16.
// And the Wooden Greatsword, made the same way and much bigger, which both hands hold. Everything on them is wood and twine: an element comes from a pendant.
import * as THREE from 'three';
import { COLORS } from './palette';
import { bare, join, part, put } from './shapes';

const { woods } = COLORS, PALE = 0xf0d2a0, TWINE = 0xe6d9ba;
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
/** The stump of a twig that was cut off, with its pale rings showing. It points away from the blade. */
const stub = (x: number, y: number, side: number, size: number, up = 0.75) => {
  const lie = [0, 0, -side * up] as const, end = size * 1.5;
  return [part(put(new THREE.CylinderGeometry(size * 0.8, size * 1.1, size * 2, 8).translate(0, size * 0.5, 0), [x, y, 0], lie), woods[1]), part(put(new THREE.CylinderGeometry(size * 0.66, size * 0.66, 0.012, 8).translate(0, end, 0), [x, y, 0], lie), PALE)];
};
/** Rounds of twine. */
const twine = (from: number, count: number, wide: number, gap = 0.032) => Array.from({ length: count }, (_, i) => part(put(new THREE.TorusGeometry(wide, 0.015, 6, 14), [0, from + i * gap, 0], [1.571 + (i % 2 ? 0.1 : -0.1), 0, 0]), TWINE));
/** The end of the grip, whittled round. */
const knob = (y: number, wide: number) => [part(put(new THREE.SphereGeometry(1, 14, 9), [0, y, 0], [0, 0, 0], [wide, wide * 0.8, wide]), woods[2]), part(new THREE.CylinderGeometry(wide * 0.5, wide * 0.5, 0.012, 10), PALE, 0, y - wide * 0.78)];
/** A knot in the wood, on both sides of a blade. */
const knot = (x: number, y: number, size: number, deep: number) => [1, -1].flatMap(f => ([[1, woods[1]], [0.55, woods[2]]] as const).map(([k, color], i) => bare(part(put(new THREE.SphereGeometry(1, 12, 8), [x, y, f * (deep + i * 0.006)], [0, 0, 0.1], [size * k, size * 1.5 * k, 0.01]), color))));
/** Twine around the crossing of two branches, from corner to corner. */
const cross = (y: number, wide: number) => [0.72, -0.72, 0.52, -0.52].map(a => part(put(new THREE.TorusGeometry(wide, 0.015, 6, 18), [0, y, 0], [1.571, a, 0]), TWINE));
const bark = (from: number, to: number, wide: number, bend = 0.015) => stick([[0, from, 0], [bend, from + (to - from) * 0.35, 0], [-bend, from + (to - from) * 0.7, 0], [0, to, 0]], () => wide, 8, 10);

/** Where the bark was left on, at the foot of the blade: ragged tongues of it on both sides. */
const foot = (y: number, wide: number, tall: number, deep: number) => [
  part(put(new THREE.SphereGeometry(1, 14, 9), [0, y, 0], [0, 0, 0], [wide, tall * 0.36, deep * 1.25]), woods[1]),
  ...[1, -1].flatMap(f => ([[-0.62, 0.8], [0, 1], [0.6, 0.66]] as const).map(([x, k], i) => part(put(new THREE.ConeGeometry(wide * 0.36, tall * k, 5).translate(0, tall * k / 2, 0), [x * wide, y, f * deep * 0.55], [0, 0, -x * 0.12], [1, 1, 0.34]), woods[i === 1 ? 1 : 0]))),
];
/** One branch carved flat and pale, with a knot in it, and the other tied across it. */
export function thornSword(): THREE.BufferGeometry {
  const left: Row[] = [[0.075, 0.3], [0.1, 0.4], [0.095, 0.58], [0.112, 0.74], [0.1, 0.9], [0.075, 1.02], [0, 1.16]], right: Row[] = [[0.075, 0.3], [0.092, 0.44], [0.108, 0.62], [0.098, 0.79], [0.106, 0.91], [0.07, 1.04], [0, 1.16]];
  return join([
    part(half(-1, left, 0.036), PALE), part(half(1, right, 0.036), woods[3]),
    ...[[0.04, 0.76, 0.15], [-0.03, 0.9, 0.09]].flatMap(([x, y, l]) => [1, -1].map(f => bare(part(put(new THREE.BoxGeometry(0.014, l!, 0.012), [x!, y!, f * 0.026], [0, 0, 0.05]), woods[2])))),
    ...knot(0.035, 0.6, 0.026, 0.028), ...stub(-0.1, 0.72, -1, 0.034),
    part(bark(0.02, 0.3, 0.045), woods[1]),
    part(stick([[-0.27, 0.34, 0], [-0.12, 0.28, 0], [0.1, 0.27, 0], [0.27, 0.24, 0]], t => 0.044 - Math.abs(t - 0.4) * 0.022), woods[1]), ...[[-0.27, 0.34, 0.35], [0.27, 0.24, 0.15]].map(([x, y, a]) => part(put(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 9), [x!, y!, 0], [0, 0, 1.571 - a!]), woods[3])),
    ...foot(0.32, 0.098, 0.17, 0.066), ...cross(0.27, 0.075),
    ...twine(0.08, 5, 0.05), ...knob(0, 0.07),
  ]);
}
/** A whole young trunk split and carved, with the stumps of its twigs down both edges. It is held at 0.36 and further down. */
export function greatsword(): THREE.BufferGeometry {
  const left: Row[] = [[0.1, 0.6], [0.15, 0.74], [0.135, 0.98], [0.165, 1.24], [0.15, 1.5], [0.12, 1.72], [0, 1.96]], right: Row[] = [[0.1, 0.6], [0.135, 0.8], [0.16, 1.06], [0.14, 1.32], [0.158, 1.54], [0.11, 1.76], [0, 1.96]];
  return join([
    part(half(-1, left, 0.055), PALE), part(half(1, right, 0.055), woods[3]),
    ...[[0.055, 1.12, 0.26], [-0.05, 1.42, 0.2], [0.04, 1.62, 0.12], [-0.06, 0.92, 0.14]].flatMap(([x, y, l]) => [1, -1].map(f => bare(part(put(new THREE.BoxGeometry(0.018, l!, 0.014), [x!, y!, f * 0.042], [0, 0, 0.05]), woods[2])))),
    ...knot(0.055, 0.95, 0.036, 0.044), ...knot(-0.05, 1.3, 0.028, 0.044), ...stub(-0.14, 0.98, -1, 0.045), ...stub(0.145, 1.2, 1, 0.05), ...stub(-0.145, 1.5, -1, 0.04),
    part(bark(0.02, 0.6, 0.05), woods[1]),
    part(stick([[-0.4, 0.72, 0], [-0.2, 0.6, 0], [0.12, 0.58, 0], [0.4, 0.68, 0]], t => 0.056 - Math.abs(t - 0.5) * 0.03), woods[1]), ...[[-0.4, 0.72], [0.4, 0.68]].map(([x, y]) => part(put(new THREE.CylinderGeometry(0.045, 0.045, 0.016, 9), [x!, y!, 0], [0, 0, 1.571 - (x! < 0 ? 0.55 : -0.35)]), woods[3])),
    ...foot(0.63, 0.14, 0.26, 0.085), ...cross(0.585, 0.09),
    ...twine(0.08, 4, 0.056), ...twine(0.3, 6, 0.056), ...knob(0, 0.09),
  ]);
}
