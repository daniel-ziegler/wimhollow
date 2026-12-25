// The Thorn Sword, tied together by hand from two branches, a thistle and a glowcap. The blade stands along y, and it is held at 0.16.
import * as THREE from 'three';
import { COLORS } from './palette';
import { bare, join, leaf, part, put } from './shapes';

const { woods, plums, leaves, stones, teals, golds } = COLORS, PALE = 0xf0d2a0, TWINE = 0xe6d9ba, BLOOM = 0xb079c4;
type Row = readonly [wide: number, y: number];
export const swordLook = { now: 0 };

/** Half of a flat blade, on one side of its middle, with a sharp edge. */
function half(side: number, edge: readonly Row[], thick = 0.03): THREE.BufferGeometry {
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
/** A thistle's flower: green scales with a tuft on top, which opens to where y points. */
function thistle(size: number, wide = 0.62): THREE.BufferGeometry {
  return join([
    part(put(new THREE.SphereGeometry(0.115, 12, 9), [0, 0.02, 0], [0, 0, 0], [1, 1.05, 1]), leaves[1]),
    ...[0, 1, 2, 3, 4, 5].map(i => part(put(new THREE.ConeGeometry(0.03, 0.09, 5).translate(0, 0.145, 0), [0, 0, 0], [1.3, i * 1.05, 0]), leaves[2])),
    ...([[9, wide, plums[2]], [6, wide * 0.5, BLOOM], [1, 0, plums[3]]] as const).flatMap(([n, lean, color]) => Array.from({ length: n }, (_, i) => part(put(new THREE.ConeGeometry(0.045, 0.24, 5).translate(0, 0.12, 0), [0, 0.08, 0], [lean, i * 6.283 / n + lean, 0]), color))),
  ]).scale(size, size, size);
}
/** A glowcap that hangs from the end of the grip, with its cap outward. */
function cap(y: number, wide: number): THREE.BufferGeometry {
  return put(join([
    part(new THREE.CylinderGeometry(wide * 0.34, wide * 0.42, 0.08, 9), stones[4], 0, -0.02), part(put(new THREE.SphereGeometry(1, 16, 8, 0, 6.2832, 0, 1.75), [0, 0.02, 0], [0, 0, 0], [wide, wide * 0.85, wide]), teals[2]),
    ...[[0.3, 0.55], [2.3, 0.6], [4.4, 0.55], [1.3, 0.85], [3.4, 0.85], [5.4, 0.85]].map(([a, d]) => bare(part(put(new THREE.SphereGeometry(1, 8, 6), [Math.sin(a!) * wide * d!, 0.02 + wide * 0.85 * Math.sqrt(1 - d! * d!), Math.cos(a!) * wide * d!], [0, 0, 0], [wide * 0.2, wide * 0.16, wide * 0.2]), golds[3]))),
  ]), [0, y, 0], [Math.PI, 0, 0]);
}
const bark = (from: number, to: number, wide: number, bend = 0.015) => stick([[0, from, 0], [bend, from + (to - from) * 0.35, 0], [-bend, from + (to - from) * 0.7, 0], [0, to, 0]], () => wide, 8, 10);

/** One branch carved flat and pale, the other tied across it. */
function carved(): THREE.BufferGeometry {
  const left: Row[] = [[0.075, 0.3], [0.1, 0.42], [0.095, 0.62], [0.112, 0.8], [0.1, 0.98], [0.075, 1.12], [0, 1.28]], right: Row[] = [[0.075, 0.3], [0.092, 0.46], [0.108, 0.66], [0.098, 0.86], [0.106, 1.0], [0.07, 1.14], [0, 1.28]];
  return join([
    part(half(-1, left, 0.036), PALE), part(half(1, right, 0.036), woods[3]),
    ...[[-0.045, 0.6, 0.12], [0.04, 0.82, 0.16], [-0.03, 0.98, 0.1]].flatMap(([x, y, l]) => [1, -1].map(f => bare(part(put(new THREE.BoxGeometry(0.014, l!, 0.012), [x!, y!, f * 0.026], [0, 0, 0.05]), woods[2])))),
    ...[[-1, 0.54], [1, 0.68], [-1, 0.84], [1, 0.98]].map(([s, y]) => thorn(s! * 0.1, y!, s!, plums[1])),
    part(bark(0.02, 0.36, 0.043), woods[1]),
    part(stick([[-0.25, 0.37, 0], [-0.1, 0.32, 0.02], [0.08, 0.32, 0.02], [0.25, 0.28, 0]], t => 0.042 - Math.abs(t - 0.4) * 0.02), woods[1]), ...[[-0.25, 0.37, 0.25], [0.25, 0.28, 0.25]].map(([x, y, a]) => part(put(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 9), [x!, y!, 0], [0, 0, 1.571 - a!]), woods[3])),
    ...[-1, 1].map(s => part(new THREE.TorusGeometry(0.066, 0.016, 6, 14).rotateY(1.571).rotateZ(s * 0.785).translate(0, 0.32, 0.01), TWINE)),
    put(thistle(0.62), [0.0, 0.34, 0.075], [0.75, 0, 0]), ...twine(0.09, 5, 0.046), cap(0, 0.085),
  ]);
}
/** A branch with rows of long thistle spines tied along it. */
function spines(): THREE.BufferGeometry {
  const rows = 6;
  return join([
    part(stick([[0, 0.02, 0], [0.012, 0.3, 0], [-0.012, 0.7, 0], [0, 1.12, 0]], t => 0.046 - t * 0.022), woods[1]), part(put(new THREE.ConeGeometry(0.062, 0.32, 6), [0, 1.13, 0], [0, 0, 0], [1, 1, 0.6]), plums[3]),
    ...Array.from({ length: rows }, (_, i) => [-1, 1].map(s => part(put(new THREE.ConeGeometry(0.058, 0.3, 6).translate(0, 0.12, 0), [s * 0.028, 0.46 + i * 0.118 + (s > 0 ? 0.03 : 0), (i % 2 ? 0.004 : -0.004) * s], [0, 0, -s * (0.52 - i * 0.045)], [1, 1, 0.6]), i % 2 ? plums[2] : s > 0 ? plums[3] : BLOOM))).flat(),
    ...twine(0.4, 2, 0.05), put(thistle(0.75, 0.85), [0, 0.32, 0]), ...[-1, 1].map(s => part(put(leaf(0.24, 0.12, 0.3), [s * 0.04, 0.3, 0.01], [0, 0, -s * 1.35]), leaves[2])),
    ...twine(0.08, 5, 0.05), cap(0, 0.085),
  ]);
}
/** Two branches wound around each other up to a point, with thorns, out of a thistle's flower. */
function briar(): THREE.BufferGeometry {
  const wound = (turn: number) => Array.from({ length: 22 }, (_, i) => { const t = i / 21, a = turn + t * 9.4, r = 0.05 * (1 - t * 0.85); return [Math.cos(a) * r * 1.25, 0.32 + t * 0.95, Math.sin(a) * r] as const; });
  return join([
    part(stick(wound(0), t => 0.054 * (1 - t * 0.97), 8, 60), woods[2]), part(stick(wound(Math.PI), t => 0.054 * (1 - t * 0.97), 8, 60), woods[0]),
    ...[[-1, 0.56], [1, 0.64], [-1, 0.76], [1, 0.86], [-1, 0.97], [1, 1.06]].map(([s, y], i) => thorn(s! * (0.085 - i * 0.008), y!, s!, PALE, 0.15 - i * 0.012, 0.036 - i * 0.002, 0.95)),
    part(bark(0.02, 0.3, 0.045), woods[1]), put(thistle(0.95, 0.95), [0, 0.3, 0]), ...twine(0.08, 5, 0.05), cap(0, 0.085),
  ]);
}
export const SWORDS = [carved, spines, briar] as const;
export const thornSword = () => SWORDS[swordLook.now]!();
(globalThis as { swordLook?: typeof swordLook }).swordLook = swordLook;
