// What stands in the camps that are tried in the lab (/?test=camps): an imp village, horns, lamps, a bell, and what is left once a gate or a tent has fallen. See rules/features/isles/.
import * as THREE from 'three';
import type { LandmarkLook } from '../../../rules/things';
import { COLORS } from '../palette';
import { bare, block, leaf, boulder, fine, part, put } from '../shapes';

const { woods, stones, corals, golds, plums, pinks, violets, leaves, teals } = COLORS;
type Shape = THREE.BufferGeometry;
type Drawn = () => { solid: Shape[]; glow?: Shape[] };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ball = (r: number, tall = 1) => new THREE.SphereGeometry(r, 18, 13).scale(1, tall, 1);
const pole = (a: THREE.Vector3, b: THREE.Vector3, thick: number, color: number) => part(new THREE.CylinderGeometry(thick * 0.9, thick, a.distanceTo(b), 9).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())), color, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);

/** A bent horn that opens from its thin end to its wide one, with a dark inside and a golden rim. */
function horn(points: readonly THREE.Vector3[], thin: number, wide: number): Shape[] {
  const curve = new THREE.CatmullRomCurve3([...points]), rows = 22, round = 16, tube = new THREE.TubeGeometry(curve, rows, 1, round), at = tube.getAttribute('position'), p = V(0, 0, 0);
  const radius = (t: number) => thin + (wide - thin) * (0.45 * t + 0.55 * t ** 4);
  for (let i = 0; i <= rows; i++) { const middle = curve.getPointAt(i / rows); for (let j = 0; j <= round; j++) { const k = i * (round + 1) + j; p.fromBufferAttribute(at, k).sub(middle).multiplyScalar(radius(i / rows)).add(middle); at.setXYZ(k, p.x, p.y, p.z); } }
  tube.computeVertexNormals();
  const way = (t: number) => new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), curve.getTangentAt(t));
  const ring = (t: number, thick: number, color: number) => { const m = curve.getPointAt(t); return part(new THREE.TorusGeometry(radius(t) * 1.02, thick, 8, 24).applyQuaternion(way(t)), color, m.x, m.y, m.z); };
  const mouth = curve.getPointAt(1), inside = part(new THREE.CircleGeometry(wide * 0.97, 24).applyQuaternion(way(1)), plums[0], mouth.x, mouth.y, mouth.z);
  return [part(tube, stones[4]), bare(inside), ring(1, wide * 0.11, golds[1]), ring(0.55, wide * 0.07, golds[0]), ring(0.12, wide * 0.05, golds[0])];
}
/** On a forked post, as tall as an imp. */
const smallHorn = (): Shape[] => [
  pole(V(0, 0, 0), V(0, 0.8, 0), 0.075, woods[1]), pole(V(0, 0.75, 0), V(-0.2, 1.08, 0.08), 0.055, woods[2]), pole(V(0, 0.75, 0), V(0.2, 1.08, -0.08), 0.055, woods[2]),
  part(new THREE.TorusGeometry(0.085, 0.03, 7, 14).rotateX(Math.PI / 2), corals[1], 0, 0.72), ...[0.4, 2.5, 4.6].map((a, i) => part(boulder(0.15, i + 4), stones[1 + i]!, Math.sin(a) * 0.17, 0.04, Math.cos(a) * 0.17)),
  ...horn([V(-0.62, 1.42, 0.1), V(-0.4, 1.12, 0.06), V(0, 1.08, 0.04), V(0.42, 1.24, 0.1), V(0.66, 1.52, 0.26)], 0.055, 0.31),
];
const FELL = [[-0.34, 0.12, 0.5, 0.95], [0.1, -0.2, 2.2, 0.8], [0.32, 0.24, 1.2, 1.05]] as const;
const lying = (): Shape[] => FELL.flatMap(([x, z, way, long], i) => [put(part(new THREE.CylinderGeometry(0.11, 0.13, long, 9).rotateX(Math.PI / 2), woods[(i + 1) % 3 + 1]!), [x, 0.11 + i * 0.02, z], [0, way, 0]), put(part(new THREE.ConeGeometry(0.11, 0.26, 9).rotateX(Math.PI / 2), woods[3]), [x + Math.sin(way) * (long / 2 + 0.13), 0.11 + i * 0.02, z + Math.cos(way) * (long / 2 + 0.13)], [0, way, 0])]);
const splinters = (color: number, much = 5, out = 0.5): Shape[] => Array.from({ length: much }, (_, i) => { const a = i * 2.4 + 0.5, r = out * (0.6 + 0.4 * (i % 3) / 2); return put(part(block(0.34, 0.07, 0.1), color), [Math.sin(a) * r, 0.05, Math.cos(a) * r], [0, a * 1.7, 0.1]); });

/** What the thief carries, tied with a rope, with something golden looking out of it. */
export const sackShape = (): Shape[] => [
  part(new THREE.LatheGeometry([[0, 0], [0.3, 0.02], [0.44, 0.2], [0.42, 0.42], [0.22, 0.64], [0.12, 0.7], [0.2, 0.84], [0.1, 0.84]].map(([x, y]) => new THREE.Vector2(x, y)), 18), woods[3]),
  part(new THREE.TorusGeometry(0.14, 0.04, 7, 16).rotateX(Math.PI / 2), corals[1], 0, 0.7), part(ball(0.1), golds[1], 0.05, 0.86), part(ball(0.08), golds[2], -0.07, 0.88, 0.04), bare(part(new THREE.CircleGeometry(0.1, 14), golds[1], 0, 0.32, 0.45)),
];
/** The letter that floats up over whoever sleeps, facing +z. */
export const zed = (): Shape[] => [part(block(0.3, 0.07, 0.05), stones[4], 0, 0.15), part(block(0.3, 0.07, 0.05), stones[4], 0, -0.15), put(part(block(0.36, 0.07, 0.05), stones[4]), [0, 0, 0], [0, 0, 0.82])];

/** A lantern of stone and gold as tall as a person with their arms up, whose fire has a color. */
function lamp(color: number | null, pale = golds[3] as number): ReturnType<Drawn> {
  const flame = (r: number, tall: number, paint: number) => bare(part(new THREE.LatheGeometry([[0, 0], [r * 0.75, tall * 0.1], [r, tall * 0.3], [r * 0.7, tall * 0.56], [r * 0.25, tall * 0.85], [0, tall]].map(([x, y]) => new THREE.Vector2(x, y)), 14), paint, 0, 1.24));
  return {
    solid: [
      part(new THREE.CylinderGeometry(0.42, 0.5, 0.2, 8), stones[1], 0, 0.1), part(new THREE.CylinderGeometry(0.3, 0.38, 0.18, 8), stones[2], 0, 0.28), part(new THREE.CylinderGeometry(0.14, 0.2, 0.72, 8), stones[3], 0, 0.7),
      part(new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.42, 0.17], [0.46, 0.27], [0.4, 0.27], [0.32, 0.18], [0, 0.14]].map(([x, y]) => new THREE.Vector2(x, y)), 20), golds[0], 0, 1.02),
      ...[0, 1, 2, 3].map(i => { const a = i / 4 * Math.PI * 2 + 0.4; return pole(V(Math.sin(a) * 0.4, 1.24, Math.cos(a) * 0.4), V(Math.sin(a) * 0.3, 1.98, Math.cos(a) * 0.3), 0.035, golds[0]); }),
      part(new THREE.ConeGeometry(0.46, 0.3, 8), stones[1], 0, 2.1), part(ball(0.08), golds[1], 0, 2.3),
      ...(color === null ? [part(boulder(0.2, 5), plums[0], 0, 1.24)] : []),
    ],
    ...(color !== null && { glow: [flame(0.27, 0.68, color), put(flame(0.15, 0.42, pale), [0.05, 0, 0.06])] }),
  };
}

// ---- the imp village (rules/features/isles/watch.ts). Everything is made of what imps find: crooked posts, rope, patched cloth and paint. Fronts look toward +z. ----
/** A face as imps paint it on everything that is theirs. */
const impFace = (x: number, y: number, z: number, size: number): Shape[] => ([[-0.3, 0.12, 0.13, 0.18], [0.3, 0.12, 0.13, 0.18], [0, -0.28, 0.3, 0.07]] as const).map(([a, b, wide, tall]) => bare(part(new THREE.CircleGeometry(1, 14).scale(wide * size, tall * size, 1), plums[0], x + a * size, y + b * size, z)));
/** One tile of palisade: four crooked posts in line, tied to a rail. */
const wall = (shield = false): Shape[] => [
  ...([[-0.38, 1.22, 0.05], [-0.13, 1.42, -0.03], [0.13, 1.28, 0.04], [0.38, 1.36, -0.04]] as const).flatMap(([x, tall, lean], i) => [pole(V(x, 0, 0), V(x + lean, tall, 0), 0.135, woods[1 + i % 2]!), part(new THREE.ConeGeometry(0.13, 0.26, 9), woods[3], x + lean, tall + 0.12, 0)]),
  pole(V(-0.54, 0.86, 0.13), V(0.54, 0.9, 0.13), 0.055, woods[3]), ...[-0.25, 0.26].map(x => part(new THREE.TorusGeometry(0.1, 0.03, 6, 14), golds[0], x, 0.88, 0.15)),
  ...(shield ? [part(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 20).rotateX(Math.PI / 2), teals[1], 0, 0.72, 0.24), part(new THREE.CylinderGeometry(0.28, 0.28, 0.09, 20).rotateX(Math.PI / 2), golds[1], 0, 0.72, 0.25), ...impFace(0, 0.72, 0.302, 0.46)] : []),
];
/** Triangles of cloth on a rope that sags between two points. */
function flags(a: THREE.Vector3, b: THREE.Vector3, sag: number, many: number, size = 0.3): Shape[] {
  const at = (t: number) => a.clone().lerp(b, t).add(V(0, -sag * 4 * t * (1 - t), 0)), cloth = [corals[2], golds[1], teals[2], pinks[2]];
  return [part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(at)), 16, 0.02, 5), woods[0]),
    ...Array.from({ length: many }, (_, i) => { const p = at((i + 0.5) / many), flag = new THREE.Shape([[-size / 2, 0], [size / 2, 0], [0.03, -size * 1.15]].map(([x, y]) => new THREE.Vector2(x, y))); return fine(part(new THREE.ExtrudeGeometry(flag, { depth: 0.02, bevelEnabled: false }), cloth[i % 4]!, p.x, p.y, p.z)); })];
}
const gateArch = (): Shape[] => [
  ...[-1, 1].flatMap(s => [pole(V(s * 1.62, 0, 0), V(s * 1.5, 2.75, 0), 0.17, woods[1]), pole(V(s * 1.5, 1.7, 0), V(s * 0.95, 2.5, 0), 0.07, woods[2]), part(boulder(0.26, s + 4), stones[2], s * 1.66, 0.08, 0.16), part(boulder(0.18, s + 7), stones[1], s * 1.36, 0.05, 0.2)]),
  pole(V(-1.95, 2.5, 0), V(1.95, 2.62, 0), 0.13, woods[2]), ...[-1.5, 1.5].map(x => part(new THREE.TorusGeometry(0.16, 0.045, 7, 16), golds[0], x, 2.56, 0.02)),
  // Its sign, with the horns of an imp.
  part(block(1.05, 0.66, 0.1, 0.06), woods[3], 0, 2.62, 0.17), ...impFace(0, 2.62, 0.23, 0.72), ...[-1, 1].map(s => put(part(new THREE.ConeGeometry(0.11, 0.42, 9), stones[4]), [s * 0.46, 3.06, 0.17], [0, 0, -s * 0.45])),
  ...flags(V(-1.5, 2.36, 0.1), V(-0.55, 2.4, 0.16), 0.12, 3, 0.26), ...flags(V(0.55, 2.4, 0.16), V(1.5, 2.4, 0.1), 0.12, 3, 0.26),
];
/** A floor on four legs with a ladder and a roof of big leaves. */
const lookout = (): Shape[] => [
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([x, z]) => [pole(V(x! * 0.78, 0, z! * 0.66), V(x! * 0.6, 1.62, z! * 0.52), 0.1, woods[1]), pole(V(x! * 0.6, 1.62, z! * 0.52), V(x! * 0.6, 2.72, z! * 0.52), 0.065, woods[2])]),
  pole(V(-0.74, 0.5, 0.62), V(0.66, 1.3, 0.56), 0.05, woods[2]), ...[-0.5, -0.17, 0.17, 0.5].map((z, i) => part(block(1.62, 0.1, 0.3), woods[2 + i % 2]!, 0, 1.66, z)),
  pole(V(-0.62, 2.1, 0.54), V(0.62, 2.14, 0.54), 0.045, woods[3]), pole(V(0.62, 2.12, 0.54), V(0.62, 2.12, -0.54), 0.045, woods[3]), part(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 18).rotateX(Math.PI / 2), corals[2], 0, 1.92, 0.6), ...impFace(0, 1.92, 0.642, 0.32),
  ...[-0.17, 0.17].map(x => pole(V(-1.12, 0, x), V(-0.8, 1.72, x), 0.04, woods[3])), ...[0.3, 0.65, 1, 1.35].map(y => { const x = -1.12 + 0.32 * y / 1.72; return pole(V(x, y, -0.2), V(x, y, 0.2), 0.032, woods[2]); }),
  part(new THREE.ConeGeometry(1.12, 0.72, 9), leaves[1], 0, 3.02), part(new THREE.ConeGeometry(0.8, 0.56, 9), leaves[2], 0, 3.26), part(ball(0.1), golds[1], 0, 3.58),
];
/** A pot of stew over a fire, on three poles. */
const cookpot = (): Shape[] => [
  ...[0.5, 2.6, 4.7].map(a => pole(V(Math.sin(a) * 0.86, 0, Math.cos(a) * 0.86), V(-Math.sin(a) * 0.08, 1.86, -Math.cos(a) * 0.08), 0.055, woods[1])), part(new THREE.TorusGeometry(0.1, 0.04, 7, 14).rotateX(Math.PI / 2), golds[0], 0, 1.72),
  pole(V(0, 1.7, 0), V(0, 1.1, 0), 0.025, plums[0]),
  part(new THREE.LatheGeometry([[0, 0], [0.32, 0.03], [0.52, 0.24], [0.54, 0.44], [0.44, 0.62], [0.5, 0.68], [0.4, 0.68], [0.36, 0.56], [0, 0.56]].map(([x, y]) => new THREE.Vector2(x, y)), 22), plums[1], 0, 0.4),
  bare(part(new THREE.CircleGeometry(0.39, 20).rotateX(-Math.PI / 2), golds[1], 0, 1)), ...([[0.14, 0.1, 0], [-0.16, 0.04, 1], [0.02, -0.18, 2]] as const).map(([x, z, i]) => part(ball(0.09, 0.7), [corals[2], leaves[2], corals[3]][i]!, x, 1.01, z)),
  pole(V(0.12, 0.95, -0.1), V(0.52, 1.42, -0.26), 0.035, woods[3]), ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return part(boulder(0.13, i + 3), stones[1 + i % 3]!, Math.sin(a) * 0.55, 0.05, Math.cos(a) * 0.55); }),
  ...[0.4, 1.6, 2.7].map(a => put(part(new THREE.CylinderGeometry(0.055, 0.065, 0.7, 8).rotateZ(Math.PI / 2), woods[0]), [0, 0.12, 0], [0, a, 0.12])),
  ...[0, 1.3, 2.5, 3.8, 5].map(a => bare(part(new THREE.ConeGeometry(0.1, 0.32, 8), a % 2 ? corals[2] : golds[1], Math.sin(a) * 0.3, 0.26, Math.cos(a) * 0.3))),
];
const logSeat = (): Shape[] => [
  part(new THREE.CylinderGeometry(0.25, 0.27, 1.5, 12).rotateZ(Math.PI / 2), woods[1], 0, 0.26), ...[-1, 1].flatMap(s => [part(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 12).rotateZ(Math.PI / 2), woods[3], s * 0.76, 0.26), part(boulder(0.13, s + 5), stones[2], s * 0.5, 0.04, 0.26)]),
  part(block(0.56, 0.09, 0.5, 0.04), corals[1], -0.3, 0.53), part(block(0.2, 0.1, 0.51, 0.04), golds[1], -0.3, 0.53), part(new THREE.CylinderGeometry(0.1, 0.08, 0.18, 12), teals[2], 0.4, 0.6),
];
/** A mat, a pillow and a blanket that somebody has thrown off. */
const bedroll = (): Shape[] => [
  part(block(1, 0.07, 1.5, 0.03), golds[0], 0, 0.035), part(block(0.84, 0.05, 1.36, 0.02), golds[2], 0, 0.07), part(ball(0.3, 0.42), stones[4], 0, 0.14, -0.52), ...[-0.08, 0.16, 0.4].map((z, i) => part(block(1.04, 0.09, 0.22, 0.03), i % 2 ? golds[1] : teals[2], 0, 0.1, z + 0.12)),
];
const bunting = (): Shape[] => [...[-1.7, 1.7].flatMap(x => [pole(V(x, 0, 0), V(x * 1.05, 2, 0), 0.06, woods[1]), part(ball(0.09), golds[1], x * 1.05, 2.05), part(boulder(0.14, x > 0 ? 2 : 6), stones[2], x, 0.04, 0.08)]), ...flags(V(-1.78, 1.92, 0), V(1.78, 1.92, 0), 0.38, 9)];
/** The largest tent: patched cloth in broad stripes, an open front, and a crown of antlers and gold. */
function chiefTent(): Shape[] {
  const sides = 12, wide = 1.85, tall = 2.9, cloth = [corals[1], corals[2], golds[1]], all: Shape[] = [];
  const at = (i: number, y: number) => { const a = (i + 0.5) / sides * Math.PI * 2, r = y < 1.1 ? wide * (1 - 0.1 * y / 1.1) : wide * 0.98 * (1 - (y - 1.1) / (tall - 1.1) * 0.93); return V(Math.sin(a) * r, y, Math.cos(a) * r); };
  const quad = (p: readonly THREE.Vector3[]) => { const [a, b, c, d] = p as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap(v => v.toArray()), 3)); g.computeVertexNormals(); return g; };
  for (let i = 0; i < sides; i++) {
    if (i === sides - 1) all.push(bare(part(quad([at(i, 0), at(i + 1, 0), at(i + 1, 1.1), at(i, 1.1)]), plums[0]))); else all.push(part(quad([at(i, 0), at(i + 1, 0), at(i + 1, 1.1), at(i, 1.1)]), i % 2 ? woods[3] : golds[3]));
    all.push(part(quad([at(i, 1.1), at(i + 1, 1.1), at(i + 1, tall), at(i, tall)]), cloth[i % 2]!));
    // The cloth hangs over the side in points.
    const [l, r] = [at(i, 1.16), at(i + 1, 1.16)].map(v => v.multiply(V(1.05, 1, 1.05))) as [THREE.Vector3, THREE.Vector3], low = l.clone().lerp(r, 0.5).setY(0.86), g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([l, low, r].flatMap(v => v.toArray()), 3)); g.computeVertexNormals(); all.push(fine(part(g, cloth[2]!)));
  }
  for (const s of [-1, 1]) all.push(put(part(block(0.34, 1.02, 0.07), corals[1]), [s * 0.56, 0.54, 1.74], [0, s * 0.5, s * 0.12]), pole(V(s * 0.12, tall - 0.2, 0), V(s * 0.5, tall + 0.6, 0), 0.05, stones[4]), pole(V(s * 0.32, tall + 0.2, 0), V(s * 0.66, tall + 0.26, 0), 0.04, stones[4]));
  all.push(part(new THREE.TorusGeometry(0.2, 0.06, 8, 18).rotateX(Math.PI / 2), golds[1], 0, tall - 0.12), part(ball(0.14), golds[2], 0, tall + 0.06), part(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 20).rotateX(Math.PI / 2), golds[1], 0, 1.62, 1.42), ...impFace(0, 1.62, 1.468, 0.48));
  return all;
}
/** The seat of a leader: a stump with a back of crooked planks, horns and a cushion, on a low step. */
const throne = (): Shape[] => [
  part(new THREE.CylinderGeometry(1.25, 1.35, 0.2, 9), stones[2], 0, 0.1), part(new THREE.CylinderGeometry(0.98, 1.05, 0.2, 9), stones[3], 0, 0.28), part(new THREE.CylinderGeometry(0.6, 0.68, 0.5, 14), woods[1], 0, 0.6, 0.05), part(block(0.95, 0.16, 0.82, 0.06), corals[2], 0, 0.92, 0.08), part(block(0.96, 0.05, 0.2, 0.02), golds[1], 0, 0.99, 0.3),
  ...([[-0.46, 1.9, 0.12], [-0.16, 2.2, 0.03], [0.16, 2.26, -0.04], [0.46, 1.84, -0.13]] as const).map(([x, tall, lean], i) => put(part(block(0.29, tall, 0.13, 0.04), woods[2 + i % 2]!), [x, 0.3 + tall! / 2, -0.44], [-0.06, 0, lean])),
  pole(V(-0.7, 1.75, -0.3), V(0.7, 1.8, -0.3), 0.06, woods[1]), part(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 20).rotateX(Math.PI / 2), golds[1], 0, 1.98, -0.3), ...impFace(0, 1.98, -0.252, 0.46),
  ...[-1, 1].flatMap(s => [part(block(0.18, 0.14, 0.78, 0.04), woods[2], s * 0.62, 1.2, 0.02), pole(V(s * 0.62, 0.4, 0.34), V(s * 0.62, 1.16, 0.34), 0.07, woods[1]), part(ball(0.1), golds[1], s * 0.62, 1.3, 0.38), pole(V(s * 0.5, 2.1, -0.42), V(s * 0.98, 2.42, -0.36), 0.12, stones[4]), put(part(new THREE.ConeGeometry(0.12, 0.62, 10), stones[4]), [s * 1.06, 2.7, -0.34], [0, 0, -s * 0.12])]),
];
/** What imps live in: a round hut of woven sticks under a cap of layered leaves and patched cloth, with a door curtain, a crooked chimney and one lit window. kind: 0 a leaf roof, 1 a patched one, 2 a small one like a thistle. */
function impHut(kind: 0 | 1 | 2): Shape[] {
  const wide = [1.12, 1.18, 0.92][kind]!, wall = [1.2, 1.16, 1.02][kind]!, all: Shape[] = [part(new THREE.CylinderGeometry(wide * 0.94, wide, wall, 20), woods[3], 0, wall / 2)];
  // Sticks in the wall, with two bands woven through them, and stones around the foot.
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.34) continue; all.push(pole(V(Math.sin(a) * wide * 1.02, 0, Math.cos(a) * wide * 1.02), V(Math.sin(a + 0.04) * wide * 0.97, wall + 0.06, Math.cos(a + 0.04) * wide * 0.97), 0.065, woods[1 + i % 2]!)); }
  for (const y of [0.3, 0.62]) all.push(part(new THREE.TorusGeometry(wide * 1.01, 0.045, 6, 30, Math.PI * 2 - 0.7).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + 0.35), golds[0], 0, y * wall / 0.8));
  for (let i = 0; i < 9; i++) { const a = 0.55 + i / 8 * (Math.PI * 2 - 1.1); all.push(part(boulder(0.17 + i % 3 * 0.03, i + 1), stones[1 + i % 3]!, Math.sin(a) * wide * 1.1, 0.04, Math.cos(a) * wide * 1.1)); }
  // The door, with a curtain drawn to one side.
  all.push(bare(part(block(0.62, wall * 0.94, 0.04, 0.02), plums[0], 0, wall * 0.46, wide * 0.985)), ...[-0.35, 0.35].map(x => pole(V(x, 0, wide * 1.0), V(x * 0.94, wall * 0.98, wide * 1.0), 0.07, woods[1])), put(part(block(0.24, wall * 0.84, 0.06, 0.03), corals[2]), [-0.2, wall * 0.5, wide * 1.02], [0, 0, 0.1]), part(new THREE.TorusGeometry(0.1, 0.025, 6, 12), golds[1], -0.22, wall * 0.42, wide * 1.05));
  if (kind === 2) {
    // The roof is a thistle's head, with its tuft on top.
    for (let ring = 0; ring < 4; ring++) for (let i = 0; i < 11 - ring * 2; i++) { const a = (i + ring * 0.5) / (11 - ring * 2) * Math.PI * 2, r = wide * (1.14 - ring * 0.25); all.push(put(part(leaf(0.62, 0.4, 0.2), leaves[1 + (ring + i) % 2]!), [Math.sin(a) * r * 0.62, wall + 0.32 + ring * 0.24, Math.cos(a) * r * 0.62], [0.72, a, 0])); }
    all.push(part(new THREE.ConeGeometry(wide * 1.02, 1.05, 16), leaves[0], 0, wall + 0.5), part(ball(0.32, 0.8), leaves[1], 0, wall + 1.02));
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; all.push(put(part(new THREE.ConeGeometry(0.085, 0.6, 7), violets[i % 2 ? 2 : 1]!), [Math.sin(a) * 0.17, wall + 1.38, Math.cos(a) * 0.17], [Math.cos(a) * 0.42, 0, -Math.sin(a) * 0.42])); }
    return all;
  }
  const rows = 4, roof = kind ? [corals[1], corals[2], golds[1], corals[2], corals[1], woods[3]] : [leaves[2], leaves[2], leaves[1], leaves[2], leaves[3], leaves[2]];
  for (let row = 0; row < rows; row++) {
    const r = wide * (1.24 - row * 0.28), y = wall + 0.02 + row * 0.34;
    all.push(part(new THREE.CylinderGeometry(r * 0.62, r, 0.46, 20), roof[row % 2 ? 1 : 0]!, 0, y + 0.2));
    // Each layer hangs over the one below in points.
    const many = 13 - row * 2;
    for (let i = 0; i < many; i++) { const a = (i + row * 0.5) / many * Math.PI * 2, slope = Math.atan2(r * 0.38, 0.46); all.push(put(part(kind ? block(r * 0.5, 0.4, 0.05, 0.05) : leaf(0.56, r * 0.42, 0.12), roof[(i * 5 + row) % 6]!), [Math.sin(a) * r * (kind ? 0.92 : 0.72), y + (kind ? 0.08 : 0.26), Math.cos(a) * r * (kind ? 0.92 : 0.72)], kind ? [-slope * 0.9, a, 0] : [slope * 0.95, a, 0])); }
  }
  const top = wall + rows * 0.34 + 0.14;
  all.push(pole(V(0, top - 0.3, 0), V(0.1, top + 0.42, 0), 0.055, woods[1]), part(ball(0.12), golds[1], 0.1, top + 0.46), part(new THREE.TorusGeometry(wide * 0.3, 0.05, 7, 18).rotateX(Math.PI / 2), golds[0], 0, top - 0.1));
  // A chimney, and the round window with its frame.
  all.push(put(part(new THREE.CylinderGeometry(0.12, 0.15, 0.7, 10), stones[2]), [wide * 0.62, wall + 0.88, -0.1], [0, 0, -0.14]), put(part(new THREE.CylinderGeometry(0.17, 0.15, 0.1, 10), stones[3]), [wide * 0.67, wall + 1.23, -0.1], [0, 0, -0.14]));
  all.push(put(part(new THREE.CylinderGeometry(0.21, 0.21, 0.08, 18).rotateX(Math.PI / 2), golds[0]), [Math.sin(0.66) * wide * 0.99, wall * 0.62, Math.cos(0.66) * wide * 0.99], [0, 0.66, 0]), put(part(new THREE.CylinderGeometry(0.26, 0.26, 0.07, 18).rotateX(Math.PI / 2), golds[1]), [0, wall + 0.3, wide * 1.17], [-0.35, 0, 0]), ...impFace(0, 0, 0.042, 0.34).map(g => put(g, [0, wall + 0.3, wide * 1.17], [-0.35, 0, 0])));
  return all;
}
const hutLight = (kind: 0 | 1): Shape[] => { const wide = kind ? 1.18 : 1.12, wall = kind ? 1.16 : 1.2; return [put(part(new THREE.CircleGeometry(0.15, 16), golds[2]), [Math.sin(0.66) * wide * 1.04, wall * 0.62, Math.cos(0.66) * wide * 1.04], [0, 0.66, 0])]; };
/** A hut that has been pulled down: its roof lies on what is left of the wall. */
const hutDown = (): Shape[] => [
  ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2; return pole(V(Math.sin(a) * 1.05, 0, Math.cos(a) * 1.05), V(Math.sin(a + 0.3) * (1.2 + i % 3 * 0.1), 0.24 + i % 2 * 0.16, Math.cos(a + 0.3) * 1.2), 0.065, woods[1 + i % 2]!); }), put(part(new THREE.ConeGeometry(1.1, 0.62, 9), corals[1]), [0.2, 0.26, -0.1], [0.3, 0, 0.32]), ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2; return put(part(block(0.52, 0.5, 0.06, 0.05), [corals[2], golds[1], corals[1], woods[3]][i % 4]!), [0.2 + Math.sin(a) * 0.68, 0.32 + Math.sin(a) * 0.12, -0.08 + Math.cos(a) * 0.68], [-0.95, a, 0.12 * (i % 3 - 1)]); }),
  ...[0.4, 1.7, 3.1, 4.6].map((a, i) => put(part(block(0.5, 0.4, 0.05, 0.05), [golds[1], corals[2], woods[3], corals[1]][i]!), [Math.sin(a) * 1.15, 0.1, Math.cos(a) * 1.15], [-1.2, a, 0.2])), pole(V(-0.9, 0.1, 0.8), V(0.3, 0.7, 1), 0.05, woods[2]), part(ball(0.12), golds[1], 0.35, 0.74, 1.02),
];
/** Washing on a line: socks, a shirt and a blanket. */
const laundry = (): Shape[] => {
  const line = new THREE.CatmullRomCurve3([V(-1.6, 1.75, 0), V(0, 1.5, 0), V(1.6, 1.75, 0)]), flat = (points: readonly (readonly [number, number])[], x: number, color: number) => { const y = line.getPoint((x + 1.6) / 3.2).y; return fine(part(new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.035, bevelEnabled: false }), color, x, y, 0)); };
  return [...[-1.6, 1.6].flatMap(x => [pole(V(x * 1.03, 0, 0), V(x, 1.86, 0), 0.06, woods[1]), pole(V(x, 1.4, 0), V(x * 1.14, 1.8, 0), 0.04, woods[2]), part(boulder(0.15, x > 0 ? 3 : 7), stones[2], x * 1.03, 0.04, 0.08)]), part(new THREE.TubeGeometry(line, 18, 0.02, 5), golds[0]),
    flat([[-0.3, 0], [0.3, 0], [0.5, -0.3], [0.34, -0.38], [0.27, -0.28], [0.27, -0.72], [-0.27, -0.72], [-0.27, -0.28], [-0.34, -0.38], [-0.5, -0.3]], -0.75, teals[2]), flat([[-0.34, 0], [0.34, 0], [0.34, -0.85], [-0.34, -0.85]], 0.2, corals[2]), flat([[-0.34, -0.18], [0.34, -0.18], [0.34, -0.34], [-0.34, -0.34]], 0.2, golds[2]).translate(0, 0, 0.02),
    ...[0.86, 1.18].map((x, i) => flat([[-0.09, 0], [0.09, 0], [0.09, -0.34], [0.24, -0.42], [0.22, -0.54], [-0.09, -0.52]], x, i ? pinks[2] : golds[2]))];
};
const crate = (x: number, y: number, z: number, size: number, turn: number): Shape[] => [part(block(size, size, size, 0.04), woods[2]), ...[-1, 1].map(s => part(block(size * 1.04, size * 0.16, size * 1.04, 0.03), woods[3], 0, s * size * 0.38, 0))].map(g => put(g, [x, y + size / 2, z], [0, turn, 0]));
const crates = (): Shape[] => [...crate(-0.32, 0, 0, 0.62, 0.2), ...crate(0.38, 0, 0.1, 0.52, -0.3), ...crate(-0.1, 0.6, 0, 0.44, 0.6), part(ball(0.12), corals[2], 0.36, 0.6, 0.12), part(ball(0.11), corals[3], 0.5, 0.58, 0.02), part(ball(0.11), leaves[2], 0.3, 0.58, -0.06)];
/** What they have carried off: a sack, a barrel, a jar and gold between them. */
const loot = (): Shape[] => [
  ...sackShape().map(g => put(g, [-0.36, 0, 0.1], [0, 0.3, 0], 1.05)), part(new THREE.LatheGeometry([[0, 0], [0.26, 0], [0.34, 0.36], [0.26, 0.74], [0, 0.74]].map(([x, y]) => new THREE.Vector2(x, y)), 16), woods[1], 0.36, 0, -0.16), ...[0.16, 0.56].map(y => part(new THREE.TorusGeometry(0.31, 0.03, 6, 20).rotateX(Math.PI / 2), golds[0], 0.36, y, -0.16)),
  part(new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.2, 0.16], [0.1, 0.32], [0.14, 0.38], [0, 0.38]].map(([x, y]) => new THREE.Vector2(x, y)), 14), teals[2], 0.24, 0, 0.42), ...[[0, 0.5], [-0.16, 0.58], [0.06, 0.66], [0.46, 0.34]].map(([x, z]) => part(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14), golds[1], x!, 0.03, z!)),
];

// ---- the harbour (harbour.ts): planks, rope, nets and an old ship. ----
/** One tile of boardwalk, which runs along x and lies over the water, on a post at each side. */
const boards = (): Shape[] => [
  ...[-0.37, 0, 0.37].map((x, i) => put(part(block(0.33, 0.09, 2.7 + (i % 2) * 0.14, 0.03), woods[[2, 3, 2][i]!]!), [x, 0.13, (i - 1) * 0.05], [0, (i - 1) * 0.025, 0])), ...[-1, 1].map(s => part(block(1.04, 0.1, 0.14), woods[1], 0, 0.05, s * 0.98)),
  ...[-1, 1].flatMap(s => [part(new THREE.CylinderGeometry(0.1, 0.12, 0.75, 9), woods[1], 0.1 * s, 0.05, s * 1.42), part(new THREE.CylinderGeometry(0.105, 0.105, 0.05, 9), woods[3], 0.1 * s, 0.43, s * 1.42)]),
];
const lathe = (points: readonly (readonly [number, number])[], rows = 18) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), rows);
/** A fish as imps carve and dry them. */
const fish = (x: number, y: number, z: number, size: number, color: number, lean = 0): Shape[] => {
  const at = [part(new THREE.SphereGeometry(1, 14, 8).scale(0.24, 0.12, 0.07), color), part(new THREE.ExtrudeGeometry(new THREE.Shape([[0.18, 0], [0.38, 0.13], [0.33, 0], [0.38, -0.13]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.03, bevelEnabled: false }), color, 0, 0, -0.015), bare(part(new THREE.CircleGeometry(0.024, 10), plums[0], -0.14, 0.03, 0.072))];
  return at.map(g => put(g, [x, y, z], [0, 0, lean], size));
};
/** The hull of a boat, open at the top or, turned over, a roof. long: along x. */
function hull(long: number, wide: number, deep: number, colors: readonly number[]): Shape[] {
  const rows = 4, cols = 12, all: Shape[] = [];
  const at = (i: number, j: number, side: number) => { const t = i / cols * 2 - 1, w = wide * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.6)), a = j / rows * Math.PI / 2; return V(t * long, -Math.cos(a) * deep * (1 - 0.25 * t * t) + 0.22 * deep * t * t, side * Math.sin(a) * w); };
  for (const side of [-1, 1]) for (let j = 0; j < rows; j++) {
    const points: number[] = [];
    for (let i = 0; i < cols; i++) { const [a, b, c, d] = [at(i, j, side), at(i + 1, j, side), at(i + 1, j + 1, side), at(i, j + 1, side)] as const; for (const v of [a, b, c, a, c, d, a, c, b, a, d, c]) points.push(...v.toArray()); }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); g.computeVertexNormals(); all.push(part(g, colors[j % colors.length]!));
  }
  for (const side of [-1, 1]) all.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => at(i / 8 * cols, rows, side))), 20, 0.05, 6), woods[3]));
  return all;
}
const boat = (): Shape[] => [
  ...hull(1.35, 0.62, 0.5, [woods[1], woods[2], corals[1]]).map(g => put(g, [0, 0.3, 0], [0.04, 0, 0.03])), part(block(0.24, 0.07, 1.02, 0.02), woods[3], -0.35, 0.26), part(block(0.24, 0.07, 0.96, 0.02), woods[3], 0.45, 0.26),
  pole(V(-0.7, 0.3, 0.5), V(0.9, 0.52, -0.3), 0.035, woods[3]), put(part(block(0.34, 0.03, 0.15, 0.01), woods[2]), [1, 0.54, -0.35], [0, 0.45, 0.13]), part(ball(0.16, 0.8), golds[1], 0.05, 0.2, 0.1), pole(V(1.25, 0.35, 0), V(1.5, 0.05, 0.3), 0.022, golds[0]),
];
/** A net of thin rope between two poles, with corks at the top and a few fish in it. */
const netRack = (): Shape[] => {
  const all: Shape[] = [], sag = (t: number) => 1.72 - 0.9 * t * (1 - t), low = (t: number) => 0.42 - 0.2 * Math.sin(t * Math.PI);
  for (const x of [-1.15, 1.15]) all.push(pole(V(x * 1.06, 0, 0.1), V(x, 1.95, 0), 0.065, woods[1]), pole(V(x * 1.1, 0, -0.42), V(x, 1.5, 0), 0.045, woods[2]), part(ball(0.1), corals[2], x, 2));
  for (let i = 0; i <= 8; i++) { const t = i / 8, x = -1.15 + 2.3 * t; if (i > 0 && i < 8) all.push(part(ball(0.075), i % 2 ? corals[2] : golds[2], x, sag(t) + 0.03)); }
  for (let i = -3; i < 8; i++) for (const way of [0, 1]) {
    const t0 = Math.max(0, i / 8), t1 = Math.min(1, (i + 3.4) / 8), a = way ? 1 - t0 : t0, b = way ? 1 - t1 : t1, from = (t0 * 8 - i) / 3.4, to = (t1 * 8 - i) / 3.4, y = (t: number, f: number) => sag(t) + (low(t) - sag(t)) * f;
    all.push(bare(pole(V(-1.15 + 2.3 * a, y(a, from), 0), V(-1.15 + 2.3 * b, y(b, to), 0), 0.017, stones[4])));
  }
  all.push(pole(V(-1.15, sag(0), 0), V(1.15, sag(1), 0), 0.02, golds[0]).translate(0, -0.02, 0));
  return [...all, ...fish(-0.4, 0.95, 0.06, 0.95, teals[2], 0.5), ...fish(0.42, 0.75, 0.06, 0.85, pinks[2], -0.3)];
};
const fishBarrel = (): Shape[] => [
  part(lathe([[0, 0], [0.34, 0], [0.43, 0.4], [0.36, 0.78], [0.3, 0.78], [0.3, 0.66], [0, 0.66]]), woods[2]), ...[0.18, 0.6].map(y => part(new THREE.TorusGeometry(0.4, 0.03, 6, 22).rotateX(Math.PI / 2), golds[0], 0, y)),
  ...fish(-0.12, 0.84, 0.1, 0.9, teals[2], 1.2), ...fish(0.13, 0.86, 0.02, 0.9, pinks[2], 1.8), ...fish(0, 0.8, -0.14, 0.9, stones[3], 1.45),
];
const LAMP_AT = V(0.38, 1.36, 0.1);
const pierLamp = (): Shape[] => [pole(V(0, -0.1, 0), V(-0.04, 1.85, 0), 0.085, woods[1]), pole(V(-0.04, 1.72, 0), V(0.42, 1.8, 0.1), 0.05, woods[2]), pole(V(0.38, 1.78, 0.1), V(0.38, 1.58, 0.1), 0.02, golds[0]), part(new THREE.ConeGeometry(0.2, 0.17, 8), teals[1], 0.38, 1.58, 0.1), part(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 8), teals[1], 0.38, 1.2, 0.1), part(new THREE.TorusGeometry(0.11, 0.03, 6, 14).rotateX(Math.PI / 2), golds[1], -0.02, 0.8)];
const fishStall = (): Shape[] => [
  part(block(1.9, 0.12, 0.8, 0.04), woods[3], 0, 0.72, 0.1), ...[-0.82, 0.82].flatMap(x => [pole(V(x, 0, 0.42), V(x, 0.7, 0.42), 0.06, woods[1]), pole(V(x, 0, -0.35), V(x, 1.95, -0.35), 0.065, woods[1]), pole(V(x, 0.7, 0.5), V(x, 1.62, 0.6), 0.05, woods[1])]),
  ...Array.from({ length: 6 }, (_, i) => put(part(block(0.35, 0.06, 1.25, 0.02), i % 2 ? stones[4] : teals[2]), [-0.86 + i * 0.344, 1.8, 0.14], [0.3, 0, 0])), ...Array.from({ length: 6 }, (_, i) => part(new THREE.CircleGeometry(0.172, 12, Math.PI, Math.PI), i % 2 ? stones[4] : teals[2], -0.86 + i * 0.344, 1.62, 0.76)),
  ...[-0.6, -0.15].flatMap((x, i) => fish(x, 0.88, 0.32, 0.95, i ? pinks[2] : teals[2], 0.1)), part(lathe([[0, 0], [0.2, 0], [0.27, 0.16], [0, 0.16]]), golds[0], 0.52, 0.78, 0.22), ...[[0.44, 0.2], [0.6, 0.24], [0.52, 0.34]].map(([x, z]) => part(ball(0.09), corals[2], x!, 0.97, z!)),
];
/** A crooked hut of planks with a chimney, and fish that hang under its eaves. */
const smokeHut = (): Shape[] => [
  ...Array.from({ length: 7 }, (_, i) => part(block(0.27, 1.3 + (i % 3) * 0.05, 0.12, 0.03), woods[2 + i % 2]!, -0.81 + i * 0.27, 0.65, 0.62)), part(block(1.76, 1.3, 1.2, 0.05), woods[1], 0, 0.65, 0),
  bare(part(block(0.5, 0.86, 0.02, 0.01), plums[0], -0.2, 0.45, 0.7)), pole(V(-0.5, 0, 0.72), V(-0.48, 0.95, 0.72), 0.05, woods[3]), pole(V(0.09, 0, 0.72), V(0.08, 0.95, 0.72), 0.05, woods[3]), pole(V(-0.56, 0.94, 0.72), V(0.16, 0.92, 0.72), 0.055, woods[3]),
  ...[-1, 1].flatMap(s => [0, 1, 2].map(i => put(part(block(2.3, 0.1, 0.42, 0.03), [corals[1], corals[2], corals[1]][i]!), [0, 1.42 + i * 0.24, s * (0.78 - i * 0.27)], [s * 0.72, 0, (i - 1) * 0.02]))), part(block(2.36, 0.12, 0.2, 0.04), woods[3], 0, 2.04, 0),
  part(new THREE.CylinderGeometry(0.17, 0.2, 0.9, 10), stones[2], 0.62, 2.1, -0.2), part(new THREE.CylinderGeometry(0.22, 0.2, 0.12, 10), stones[3], 0.62, 2.56, -0.2), ...[0.38, 0.6, 0.82].flatMap((x, i) => [pole(V(x, 1.3, 0.84), V(x, 1.1, 0.84), 0.014, golds[0]), ...fish(x, 0.94, 0.86, 0.75, [teals[2], golds[2], pinks[2]][i]!, 1.57)]),
  part(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 18).rotateX(Math.PI / 2), golds[1], -0.2, 1.16, 0.74), ...impFace(-0.2, 1.16, 0.776, 0.27),
];
/** An old ship turned over for a roof, on a low wall, with a round door and its mast for a flag. */
const shipHouse = (): Shape[] => [
  ...hull(2.7, 1.55, 1.75, [corals[1], woods[2], woods[3], woods[2]]).map(g => put(g, [0, 1.12, 0], [Math.PI, 0, 0.035])), part(block(3.9, 1.05, 2, 0.08), woods[1], 0, 0.52, -0.1), ...Array.from({ length: 12 }, (_, i) => part(block(0.31, 1.06 + (i % 3) * 0.04, 0.12, 0.03), woods[2 + (i * 5) % 2]!, -1.78 + i * 0.324, 0.53, 0.94)),
  part(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 24).rotateX(Math.PI / 2), golds[1], 0, 0.6, 1.02), bare(part(new THREE.CircleGeometry(0.5, 24), plums[0], 0, 0.6, 1.085)), part(block(1.2, 0.12, 0.42, 0.04), stones[3], 0, 0.06, 1.2),
  ...[-1.25, 1.25].flatMap(x => [part(new THREE.CylinderGeometry(0.25, 0.25, 0.08, 18).rotateX(Math.PI / 2), golds[0], x, 0.68, 1.0), bare(part(new THREE.CircleGeometry(0.17, 18), golds[3], x, 0.68, 1.045))]),
  pole(V(-1.1, 2.4, -0.2), V(-1.2, 4.2, -0.2), 0.08, woods[1]), pole(V(-1.75, 3.5, -0.2), V(-0.6, 3.55, -0.2), 0.05, woods[2]), part(new THREE.CylinderGeometry(0.36, 0.28, 0.32, 12), woods[2], -1.2, 4.15, -0.2), ...flags(V(-1.16, 3.8, -0.1), V(2.4, 1.55, 0.3), 0.14, 8, 0.32),
  part(new THREE.TorusGeometry(0.26, 0.09, 8, 20), corals[2], 1.95, 1.45, 1.1), ...[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2; return part(new THREE.TorusGeometry(0.26, 0.095, 8, 6, 0.4).rotateZ(a - 0.2), stones[4], 1.95, 1.45, 1.1); }), put(part(new THREE.TorusGeometry(0.24, 0.06, 7, 14, Math.PI), stones[3]), [-2.1, 0.4, 1.2], [0, 0, Math.PI]), pole(V(-2.1, 0.15, 1.2), V(-2.1, 1, 1.2), 0.055, stones[3]),
];

// ---- the honey terraces (terraces.ts) ----
const petals = (x: number, y: number, z: number, r: number, color: number | undefined, many = 6): Shape[] => [...Array.from({ length: many }, (_, i) => { const a = i / many * Math.PI * 2; return part(new THREE.SphereGeometry(1, 10, 6).scale(r * 0.5, r * 0.5, r * 0.2), color!, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62 * 0.8, z - Math.sin(a) * r * 0.3); }), part(ball(r * 0.36), golds[1], x, y, z + r * 0.16)];
/** A framed bed with flowers in two rows. */
const flowerBed = (): Shape[] => [
  part(block(1.56, 0.2, 1.05, 0.05), woods[0], 0, 0.06), ...[-0.54, 0.54].map(z => pole(V(-0.82, 0.13, z), V(0.82, 0.15, z), 0.075, woods[2])), ...[-0.8, 0.8].map(x => pole(V(x, 0.14, -0.54), V(x, 0.13, 0.54), 0.075, woods[3])),
  ...([[-0.52, -0.22, 0.55, 0], [0, -0.28, 0.68, 1], [0.5, -0.2, 0.56, 2], [-0.28, 0.2, 0.42, 3], [0.26, 0.22, 0.46, 0]] as const).flatMap(([x, z, tall, c]) => [pole(V(x, 0.12, z), V(x, 0.12 + tall, z), 0.03, leaves[1]), ...[-1, 1].map(s => put(part(leaf(0.3, 0.12, 0.3), leaves[s > 0 ? 1 : 2]), [x, 0.16, z], [0.6, s * 1.4, 0])), ...petals(x, 0.18 + tall, z + 0.02, 0.17, [pinks[2], corals[2], violets[2], golds[3]][c])]),
];
const flowerArch = (): Shape[] => [
  part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-1.7, 0, 0), V(-1.6, 1.5, 0), V(-0.9, 2.5, 0), V(0, 2.8, 0), V(0.9, 2.5, 0), V(1.6, 1.5, 0), V(1.7, 0, 0)]), 30, 0.13, 9), woods[1]), part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-1.86, 0, 0.1), V(-1.5, 0.9, 0.12), V(-1.66, 1.7, 0.1), V(-0.8, 2.4, 0.14), V(0, 2.94, 0.1), V(0.9, 2.42, 0.14), V(1.64, 1.6, 0.1), V(1.5, 0.8, 0.12), V(1.86, 0, 0.1)]), 40, 0.055, 7), leaves[1]),
  ...([[-1.62, 0.7, 0], [-1.6, 1.45, 1], [-1.2, 2.2, 2], [-0.5, 2.68, 0], [0.55, 2.7, 1], [1.2, 2.15, 3], [1.62, 1.35, 0], [1.6, 0.6, 2]] as const).flatMap(([x, y, c]) => petals(x, y, 0.2, 0.24, [pinks[2], golds[3], violets[2], corals[2]][c])),
  ...[-0.72, 0.72].map(x => put(part(leaf(0.55, 0.2, 0.3), leaves[2]), [x, 2.55, 0.1], [0.6, x > 0 ? 0.8 : -0.8, 0])), pole(V(0, 2.75, 0.05), V(0, 2.3, 0.05), 0.03, golds[0]), ...[0.3, 0.29, 0.23, 0.13].map((r, i) => part(new THREE.TorusGeometry(r * 0.8, 0.08, 8, 18).rotateX(Math.PI / 2), golds[1 + i % 2]!, 0, 1.88 + i * 0.12, 0.05)), part(ball(0.2, 1.2), golds[0], 0, 2.02, 0.05), bare(part(new THREE.CircleGeometry(0.07, 14), plums[0], 0, 1.96, 0.33)),
];
const honeySign = (): Shape[] => [pole(V(0, 0, 0), V(0.04, 1.2, 0), 0.07, woods[1]), part(block(1.1, 0.62, 0.1, 0.05), woods[3], 0, 1.18, 0.08), ...[[-0.24, 0], [0, 0.13], [0.24, 0], [0, -0.13]].map(([x, y]) => part(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 6).rotateX(Math.PI / 2), golds[x ? 1 : 2], x!, 1.18 + y!, 0.15))];
/** A screw press over a vat, with a comb in it and honey that runs into a bowl. */
const honeyPress = (): Shape[] => [
  part(lathe([[0, 0.16], [0.62, 0.16], [0.68, 0.72], [0.58, 0.72], [0.56, 0.62], [0, 0.62]], 20), woods[2]), ...[0.3, 0.58].map(y => part(new THREE.TorusGeometry(0.66, 0.035, 6, 26).rotateX(Math.PI / 2), golds[0], 0, y)), part(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 20), golds[1], 0, 0.66), part(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 6), golds[2], 0, 0.78),
  ...[-0.86, 0.86].map(x => pole(V(x, 0, 0), V(x, 1.95, 0), 0.1, woods[1])), pole(V(-1.02, 1.8, 0), V(1.02, 1.84, 0), 0.11, woods[3]), pole(V(0, 0.95, 0), V(0, 2.2, 0), 0.07, stones[3]), part(new THREE.CylinderGeometry(0.44, 0.44, 0.1, 16), woods[3], 0, 0.95), pole(V(-0.5, 2.16, 0.1), V(0.5, 2.2, -0.1), 0.05, woods[2]), ...[-0.5, 0.5].map(x => part(ball(0.09), corals[2], x, 2.18, -x * 0.2)),
  pole(V(0, 0.36, 0.62), V(0, 0.32, 0.86), 0.06, woods[1]), pole(V(0, 0.32, 0.86), V(0, 0.12, 0.88), 0.04, golds[2]), part(lathe([[0, 0], [0.2, 0], [0.28, 0.17], [0.22, 0.17], [0, 0.12]]), corals[1], 0, 0, 0.9), part(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 16), golds[2], 0, 0.15, 0.9),
];
/** A hollow tree full of combs, with honey that runs down it, under a round crown. */
const honeyTree = (): Shape[] => {
  const all: Shape[] = [part(lathe([[0, 0], [1.25, 0], [0.92, 0.4], [0.78, 1.2], [0.8, 2.2], [0.95, 2.9], [0, 2.9]], 14), woods[1])];
  for (const a of [0.7, 1.9, 3, 4.2, 5.4]) all.push(pole(V(Math.sin(a) * 0.7, 0.4, Math.cos(a) * 0.7), V(Math.sin(a) * 1.75, 0.02, Math.cos(a) * 1.75), 0.2, woods[1]));
  all.push(bare(part(new THREE.CircleGeometry(1, 24).scale(0.5, 0.78, 1), plums[0], 0, 1.42, 0.86)), part(new THREE.TorusGeometry(1, 0.1, 8, 28).scale(0.53, 0.82, 1), woods[3], 0, 1.42, 0.84));
  for (const [x, y] of [[-0.22, 1.8], [0.08, 1.95], [0.24, 1.7], [-0.02, 1.62], [-0.28, 1.46], [0.2, 1.38]] as const) all.push(part(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 6).rotateX(Math.PI / 2), golds[y > 1.65 ? 1 : 2], x, y, 0.88));
  for (const [x, top, low] of [[-0.16, 1.4, 0.45], [0.12, 1.3, 0.2], [0.32, 1.2, 0.62]] as const) all.push(pole(V(x, top, 0.94), V(x * 1.1, low, 1.02), 0.075, golds[2]), part(ball(0.12, 1.2), golds[2], x * 1.1, low, 1.02));
  all.push(part(ball(0.5, 0.18), golds[2], 0.12, 0.04, 1.3));
  for (const [x, y, z, r, c] of [[0, 3.7, -0.1, 1.5, 1], [-1.35, 3.25, 0.1, 1.05, 1], [1.4, 3.3, 0, 1.1, 1], [-0.7, 4.3, 0, 1.05, 2], [0.8, 4.35, -0.1, 1, 2], [0, 3.2, 0.75, 0.85, 2]] as const) all.push(part(new THREE.IcosahedronGeometry(r, 2).scale(1, 0.78, 1), leaves[c], x, y, z));
  for (const [x, y, z, c] of [[-1.4, 3.6, 0.95, 0], [-0.5, 3.6, 1.4, 1], [0.5, 4.2, 1.1, 0], [1.5, 3.7, 0.95, 1], [-0.7, 4.75, 0.85, 1], [0.2, 3.1, 1.6, 0], [1, 4.9, 0.6, 0]] as const) all.push(...petals(x, y, z, 0.23, c ? golds[3] : pinks[2]));
  for (const [x, y] of [[-1.5, 2.45], [1.62, 2.5]] as const) all.push(pole(V(x, y + 0.6, 0.35), V(x, y + 0.1, 0.35), 0.03, golds[0]), ...[0.2, 0.27, 0.22, 0.12].map((r, i) => part(new THREE.TorusGeometry(r, 0.085, 8, 18).rotateX(Math.PI / 2), golds[1 + i % 2]!, x, y - 0.32 + i * 0.13, 0.35)), part(ball(0.2, 1.2), golds[0], x, y - 0.12, 0.35));
  return all;
};

// ---- the bramble den (den.ts): nothing here is built, only gathered, scratched and slept in. ----
const nest = (): Shape[] => [
  ...[0.82, 0.76, 0.84].map((r, i) => put(part(new THREE.TorusGeometry(r, 0.15 - i * 0.02, 7, 20).rotateX(Math.PI / 2), woods[1 + i]!), [0, 0.1 + i * 0.13, 0], [0.05 * (i - 1), i, 0.05 * (1 - i)])), part(ball(0.72, 0.2), golds[0], 0, 0.1), ...Array.from({ length: 11 }, (_, i) => { const a = i / 11 * Math.PI * 2; return pole(V(Math.sin(a) * 0.72, 0.2, Math.cos(a) * 0.72), V(Math.sin(a + 0.5) * (0.98 + i % 3 * 0.07), 0.36 + i % 2 * 0.14, Math.cos(a + 0.5) * (0.98 + i % 3 * 0.07)), 0.035, woods[2 + i % 2]!); }),
  ...[0.4, 2.6, 4.6].map((a, i) => put(part(leaf(0.6, 0.28, 0.3), leaves[1 + i % 2]!), [Math.sin(a) * 0.2, 0.22, Math.cos(a) * 0.2], [0.2, a, 0])), part(ball(0.13), corals[2], 0.24, 0.32, 0.2), part(ball(0.11), corals[3], 0.02, 0.3, 0.32),
];
const berries = (): Shape[] => [part(boulder(0.34, 3), stones[2], -0.12, 0.05, -0.12), ...[[0, 0.1, 0.12], [0.2, 0.1, 0.05], [-0.18, 0.1, 0.2], [0.05, 0.1, 0.32], [0.1, 0.28, 0.16], [-0.06, 0.27, 0.22], [0.3, 0.09, 0.26]].map(([x, y, z], i) => part(ball(0.12), i % 3 ? corals[2] : violets[2], x!, y!, z!)), ...[0.6, 2, 3.4].map(a => put(part(leaf(0.42, 0.18, 0.3), leaves[2]), [0.05, 0.05, 0.15], [0.5, a, 0]))];
/** A fallen trunk that they sharpen their claws on. */
const clawLog = (): Shape[] => [
  put(part(new THREE.CylinderGeometry(0.32, 0.38, 1.9, 13).rotateZ(Math.PI / 2), woods[1]), [0, 0.32, 0], [0, 0, 0.04]), ...[-0.96, 0.96].map(x => part(new THREE.CylinderGeometry(0.29, 0.29, 0.03, 13).rotateZ(Math.PI / 2), woods[3], x, 0.32 + x * 0.04)), pole(V(0.45, 0.5, -0.1), V(0.7, 1, -0.2), 0.09, woods[1]),
  ...[-0.42, 0.12].flatMap(x => [0, 1, 2].map(i => bare(put(part(block(0.045, 0.34, 0.02, 0.01), woods[3]), [x + i * 0.12, 0.4, 0.345], [-0.25, 0, 0.35])))), part(ball(0.3, 0.35), leaves[1], -0.55, 0.64), part(ball(0.22, 0.35), leaves[2], -0.2, 0.66, 0.05), ...[0.5, 0.64].map((x, i) => part(new THREE.SphereGeometry(0.13 - i * 0.03, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), corals[2], x, 0.66 - i * 0.02, 0.14)),
];
/** Where the family lives: boulders that lean on each other, roots over the way in, brambles around it. */
const denMouth = (): Shape[] => [
  part(boulder(1.35, 2), stones[2], -1.55, 0.55, -0.1), part(boulder(1.3, 5), stones[1], 1.6, 0.5, -0.1), part(boulder(1.55, 7), stones[2], 0, 1.75, -0.7), part(boulder(0.8, 4), stones[3], -0.8, 2.3, -0.1), part(boulder(0.7, 9), stones[3], 1.05, 2.15, -0.1),
  bare(part(new THREE.CircleGeometry(1, 26).scale(0.95, 1.25, 1), plums[0], 0, 0.6, 1.25)), bare(part(block(1.9, 0.6, 0.9, 0.1), plums[0], 0, 0.3, 0.75)), ...([[V(-1.3, 0, 1.7), V(-1.1, 1, 1.6), V(-0.3, 1.75, 1.25), V(0.9, 2.3, 0.75)], [V(1.35, 0, 1.7), V(1.1, 0.95, 1.6), V(0.45, 1.7, 1.3), V(-0.6, 2.4, 0.8)], [V(-2.4, 0, 1.4), V(-2, 1.3, 1.3), V(-1.1, 2.4, 0.95), V(0, 3.2, 0.3)]] as const).map((p, i) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...p]), 18, 0.15 - i * 0.02, 8), woods[1 + i % 2]!)),
  ...([[-1.6, 1.7, 0.65], [0, 2.95, 0.6], [1.5, 1.75, 0.7], [-0.9, 2.95, 0.5]] as const).map(([x, y, r], i) => part(ball(r, 0.42), leaves[1 + i % 2]!, x, y, -0.15)), ...([[-2.3, 0.25, 0.9], [2.35, 0.25, 0.9], [-1.9, 1.3, 1], [1.95, 1.25, 0.9], [0.9, 2.55, 0.7]] as const).flatMap(([x, y, z]) => petals(x, y + 0.1, z, 0.2, pinks[2])),
  ...[-0.42, 0.34].map(x => bare(part(new THREE.CircleGeometry(0.07, 14), golds[2], x * 0.5, 0.86, 1.28))),
];

// ---- the mushroom court (court.ts): what small mushrooms call a palace. ----
const domed = (x: number, y: number, z: number, r: number, stem: number, color: number, spots = true): Shape[] => [
  part(lathe([[0, 0], [r * 0.42, 0], [r * 0.3, stem * 0.5], [r * 0.34, stem], [0, stem]], 14), stones[4], x, y, z), part(new THREE.CylinderGeometry(r * 0.98, r * 0.5, r * 0.12, 24), pinks[3], x, y + stem, z), part(new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.68, 1), color, x, y + stem + r * 0.04, z),
  ...(spots ? ([[0.1, 0.55], [1, 0.3], [5.4, 0.36], [0.6, 0.8], [5.9, 0.7]] as const).map(([a, up]) => { const out = Math.cos(Math.asin(up)) * r; return bare(part(ball(r * 0.13, 0.7), golds[3], x + Math.sin(a) * out, y + stem + up * r * 0.7, z + Math.cos(a) * out)); }) : []),
];
/** Two old mushrooms that lean together over the way in, with a rope of flags between them. */
const capGate = (): Shape[] => [...domed(-2.25, 0, 0, 1.45, 2.3, corals[2]).map(g => put(g, [0, 0, 0], [0, 0, -0.07])), ...domed(2.25, 0, 0, 1.35, 2.1, violets[2]).map(g => put(g, [0, 0, 0], [0, 0, 0.07])), ...domed(-3, 0, 0.7, 0.5, 0.5, violets[2]), ...domed(3, 0, 0.6, 0.55, 0.6, corals[2]), ...flags(V(-1.7, 1.75, 0.4), V(1.7, 1.75, 0.4), 0.2, 9)];
const capLamp = (): Shape[] => [pole(V(0, 0, 0), V(0.05, 0.6, 0), 0.075, stones[4]), pole(V(0.05, 0.6, 0), V(0, 1.12, 0), 0.06, stones[4]), part(new THREE.SphereGeometry(0.42, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1), teals[1], 0, 1.2), part(boulder(0.15, 3), stones[3], 0.16, 0.02, 0.1), part(boulder(0.12, 5), stones[2], -0.15, 0.02, 0.08)];
/** The dance floor: rings of pebbles and petals, flat on the ground. */
const danceRing = (): Shape[] => [
  ...[[5.6, 46, 0.17], [3.1, 26, 0.15]].flatMap(([r, many, size], k) => Array.from({ length: many! }, (_, i) => { const a = i / many! * Math.PI * 2; return part(boulder(size!, i % 5 + 1), [stones[4], golds[2], pinks[2]][(i + k) % 3]!, Math.sin(a) * r!, 0.02, Math.cos(a) * r!); })),
  ...Array.from({ length: 8 }, (_, i) => put(bare(part(new THREE.CircleGeometry(1, 18).scale(0.34, 0.95, 1).rotateX(-Math.PI / 2), i % 2 ? pinks[2] : golds[2])), [Math.sin(i / 8 * Math.PI * 2) * 1.35, 0.03 + i * 0.001, Math.cos(i / 8 * Math.PI * 2) * 1.35], [0, i / 8 * Math.PI * 2, 0])), bare(part(new THREE.CircleGeometry(0.42, 22).rotateX(-Math.PI / 2), corals[2], 0, 0.045)),
];
const feastTable = (): Shape[] => [
  part(lathe([[0, 0], [0.4, 0], [0.26, 0.34], [0.36, 0.62], [0, 0.62]], 14), stones[4]), part(new THREE.CylinderGeometry(1.02, 0.7, 0.16, 28), corals[1], 0, 0.7), part(new THREE.CylinderGeometry(0.98, 1.02, 0.05, 28), corals[3], 0, 0.8), ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return bare(part(new THREE.CircleGeometry(0.09, 12).rotateX(-Math.PI / 2), golds[3], Math.sin(a) * 0.84, 0.83, Math.cos(a) * 0.84)); }),
  // A cake in two storeys, cups and a jug.
  part(new THREE.CylinderGeometry(0.36, 0.38, 0.2, 20), pinks[3], 0, 0.93, -0.1), part(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 20), violets[2], 0, 1.05, -0.1), part(new THREE.CylinderGeometry(0.22, 0.23, 0.18, 18), pinks[3], 0, 1.16, -0.1), part(new THREE.CylinderGeometry(0.23, 0.23, 0.05, 18), violets[2], 0, 1.26, -0.1), part(ball(0.09), corals[2], 0, 1.36, -0.1),
  ...[[-0.6, 0.35], [0.1, 0.62], [0.66, 0.2]].map(([x, z], i) => part(lathe([[0, 0], [0.08, 0], [0.11, 0.17], [0.08, 0.17], [0, 0.1]]), i % 2 ? teals[2] : golds[1], x!, 0.82, z!)), part(lathe([[0, 0], [0.13, 0], [0.19, 0.17], [0.1, 0.32], [0.14, 0.4], [0, 0.36]]), teals[1], -0.62, 0.82, -0.2),
];
const petalThrone = (): Shape[] => [
  part(new THREE.CylinderGeometry(1.15, 1.25, 0.18, 24), pinks[3], 0, 0.09), ...domed(0, 0.16, 0, 0.7, 0.34, violets[2], false), ...[-0.86, -0.43, 0, 0.43, 0.86].map((lean, i) => put(part(new THREE.SphereGeometry(1, 16, 10).scale(0.42, 1.15, 0.13), i % 2 ? pinks[2] : violets[2], 0, 1.05), [0, 0.7 - Math.abs(lean) * 0.2, -0.42 - Math.abs(lean) * 0.05], [-0.12, 0, -lean])),
  part(ball(0.62, 0.22), corals[2], 0, 1.04, 0.06), part(new THREE.TorusGeometry(0.24, 0.05, 7, 20), golds[1], 0, 2.05, -0.2), part(ball(0.12), golds[2], 0, 2.05, -0.18), ...[-1, 1].flatMap(s => domed(s * 1.2, 0, 0.35, 0.36, 0.5, corals[2])),
];

export const ISLE_SHAPES = {
  hut: () => ({ solid: impHut(0), glow: hutLight(0) }), hutpatched: () => ({ solid: impHut(1), glow: hutLight(1) }), hutthistle: () => ({ solid: impHut(2) }), hutdown: () => ({ solid: hutDown() }), laundry: () => ({ solid: laundry() }),
  boards: () => ({ solid: boards() }), boat: () => ({ solid: boat() }), netrack: () => ({ solid: netRack() }), fishbarrel: () => ({ solid: fishBarrel() }), fishstall: () => ({ solid: fishStall() }), smokehut: () => ({ solid: smokeHut() }), shiphouse: () => ({ solid: shipHouse() }),
  pierlamp: () => ({ solid: pierLamp(), glow: [part(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 8), golds[2], LAMP_AT.x, LAMP_AT.y, LAMP_AT.z)] }),
  flowerbed: () => ({ solid: flowerBed() }), flowerarch: () => ({ solid: flowerArch() }), honeysign: () => ({ solid: honeySign() }), honeypress: () => ({ solid: honeyPress() }), honeytree: () => ({ solid: honeyTree() }),
  nest: () => ({ solid: nest() }), berries: () => ({ solid: berries() }), clawlog: () => ({ solid: clawLog() }), denmouth: () => ({ solid: denMouth() }),
  capgate: () => ({ solid: capGate() }), dancering: () => ({ solid: danceRing() }), feasttable: () => ({ solid: feastTable() }), toadseat: () => ({ solid: domed(0, 0, 0, 0.42, 0.26, corals[2]) }), petalthrone: () => ({ solid: petalThrone() }),
  bigcap: () => ({ solid: [...domed(0, 0, 0, 1.15, 1.5, violets[2]), ...domed(0.85, 0, 0.5, 0.45, 0.5, pinks[2])] }), bigcapred: () => ({ solid: [...domed(0, 0, 0, 1.05, 1.3, corals[2]), ...domed(-0.8, 0, 0.5, 0.5, 0.65, violets[2])] }),
  caplamp: () => ({ solid: capLamp(), glow: [part(new THREE.CylinderGeometry(0.4, 0.2, 0.09, 20), golds[2], 0, 1.17)] }),
  wall: () => ({ solid: wall() }), wallface: () => ({ solid: wall(true) }), gatearch: () => ({ solid: gateArch() }), lookout: () => ({ solid: lookout() }), cookpot: () => ({ solid: cookpot() }), logseat: () => ({ solid: logSeat() }), bedroll: () => ({ solid: bedroll() }), bunting: () => ({ solid: bunting() }),
  chieftent: () => ({ solid: chiefTent() }), throne: () => ({ solid: throne() }), crates: () => ({ solid: crates() }), loot: () => ({ solid: loot() }),
  stakesdown: () => ({ solid: lying() }),
  horn: () => ({ solid: smallHorn() }),
  horndown: () => ({ solid: [pole(V(0, 0, 0), V(0.05, 0.36, 0), 0.075, woods[1]), ...horn([V(-0.62, 0.42, 0.3), V(-0.4, 0.12, 0.36), V(0, 0.1, 0.4), V(0.4, 0.2, 0.42), V(0.6, 0.36, 0.5)], 0.055, 0.29), ...splinters(woods[2], 4)] }),
  lampred: () => lamp(corals[2], golds[2]), lampgold: () => lamp(golds[1]), lampteal: () => lamp(teals[2], teals[3]), lampout: () => lamp(null),
} satisfies { readonly [L in LandmarkLook]?: Drawn };
