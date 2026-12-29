// What stands in the camps that are tried in the lab (/?test=camps): horns, lamps, puffcaps, a bell, and what is left once a gate or a tent has fallen. See rules/features/isles/.
import * as THREE from 'three';
import type { LandmarkLook } from '../../../rules/things';
import { COLORS } from '../palette';
import { bare, block, boulder, fine, leaf, part, put } from '../shapes';

const { woods, stones, corals, golds, plums, violets, pinks, leaves, teals } = COLORS;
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
/** As long as two people, on two crossed pairs of poles. It blows toward +z. */
const bigHorn = (): Shape[] => [
  ...[[-0.45, 0.62], [0.35, 1]].flatMap(([z, high]) => [-1, 1].map(s => pole(V(s * 0.62, 0, z!), V(-s * 0.24, high! + 0.32, z!), 0.085, woods[s > 0 ? 1 : 2]!))),
  ...[[-0.45, 0.62], [0.35, 1]].map(([z, high]) => part(new THREE.TorusGeometry(0.13, 0.05, 7, 16), corals[1], 0, high! + 0.02, z)),
  ...horn([V(0, 0.42, -1.15), V(0, 0.68, -0.6), V(0, 1.1, 0), V(0, 1.42, 0.55), V(0, 1.5, 1.05)], 0.1, 0.66),
];
const FELL = [[-0.34, 0.12, 0.5, 0.95], [0.1, -0.2, 2.2, 0.8], [0.32, 0.24, 1.2, 1.05]] as const;
const lying = (): Shape[] => FELL.flatMap(([x, z, way, long], i) => [put(part(new THREE.CylinderGeometry(0.11, 0.13, long, 9).rotateX(Math.PI / 2), woods[(i + 1) % 3 + 1]!), [x, 0.11 + i * 0.02, z], [0, way, 0]), put(part(new THREE.ConeGeometry(0.11, 0.26, 9).rotateX(Math.PI / 2), woods[3]), [x + Math.sin(way) * (long / 2 + 0.13), 0.11 + i * 0.02, z + Math.cos(way) * (long / 2 + 0.13)], [0, way, 0])]);
const splinters = (color: number, much = 5, out = 0.5): Shape[] => Array.from({ length: much }, (_, i) => { const a = i * 2.4 + 0.5, r = out * (0.6 + 0.4 * (i % 3) / 2); return put(part(block(0.34, 0.07, 0.1), color), [Math.sin(a) * r, 0.05, Math.cos(a) * r], [0, a * 1.7, 0.1]); });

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

/** A round fungus full of dust, on a short foot. full: swollen up and about to burst. */
function puff(full: boolean): Shape[] {
  const r = full ? 0.62 : 0.46, high = full ? 0.66 : 0.52, skin = full ? corals[2] : pinks[2], dots = full ? golds[2] : golds[3];
  return [
    part(new THREE.CylinderGeometry(0.2, 0.28, 0.34, 12), stones[4], 0, 0.17), part(new THREE.CylinderGeometry(r * 0.72, r * 0.5, 0.07, 18), stones[3], 0, high - r * 0.62),
    part(ball(r, full ? 0.98 : 0.86), skin, 0, high), part(new THREE.TorusGeometry(r * 0.2, r * 0.07, 7, 14).rotateX(Math.PI / 2), full ? corals[1] : pinks[0], 0, high + r * (full ? 0.94 : 0.82)),
    ...Array.from({ length: 13 }, (_, i) => { const a = i * 2.4, up = 0.72 - i * 0.085, out = Math.sqrt(1 - up * up); return bare(part(ball(r * (0.09 + 0.05 * (i % 3)), 0.8), dots, Math.sin(a) * out * r * 0.97, high + up * r * (full ? 0.96 : 0.84), Math.cos(a) * out * r * 0.97)); }),
  ];
}
/** Only the foot and the torn rim are left. */
const puffRest = (): Shape[] => [part(new THREE.CylinderGeometry(0.17, 0.26, 0.16, 12), stones[4], 0, 0.08), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2; return put(fine(part(leaf(0.3, 0.15, 0.4), pinks[1])), [Math.sin(a) * 0.17, 0.15, Math.cos(a) * 0.17], [0.9, a, 0]); })];
function cap(x: number, z: number, r: number, tall: number, color: number): Shape[] {
  return [
    part(new THREE.CylinderGeometry(r * 0.4, r * 0.52, tall, 12), stones[4], x, tall / 2, z), part(new THREE.SphereGeometry(r, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1), color, x, tall - 0.04, z), part(new THREE.CylinderGeometry(r, r * 0.6, 0.07, 20), stones[3], x, tall - 0.05, z),
    ...[[0.6, 0.5], [2, 0.34], [4.2, 0.55]].map(([a, up]) => { const out = Math.sqrt(1 - up! * up!) * r; return bare(part(ball(r * 0.13, 0.7), golds[3], x + Math.sin(a!) * out, tall - 0.02 + up! * r * 0.7, z + Math.cos(a!) * out)); }),
  ];
}
const bell = (): Shape[] => [
  ...[-0.42, 0.42].flatMap(x => [pole(V(x, 0, 0), V(x, 1.55, 0), 0.07, woods[1]), part(boulder(0.15, x > 0 ? 3 : 6), stones[2], x, 0.04, 0.05)]), pole(V(-0.62, 1.52, 0), V(0.62, 1.52, 0), 0.075, woods[2]),
  part(new THREE.LatheGeometry([[0, 0.62], [0.1, 0.62], [0.2, 0.52], [0.23, 0.26], [0.34, 0.04], [0.34, 0], [0.26, 0], [0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 22), golds[1], 0, 0.8), part(new THREE.TorusGeometry(0.33, 0.035, 7, 24).rotateX(Math.PI / 2), golds[0], 0, 0.83), part(ball(0.08), golds[0], 0, 0.77), pole(V(0, 1.4, 0), V(0, 1.52, 0), 0.04, golds[0]),
];

/** What the thief carries, tied with a rope, with something golden looking out of it. */
export const sackShape = (): Shape[] => [
  part(new THREE.LatheGeometry([[0, 0], [0.3, 0.02], [0.44, 0.2], [0.42, 0.42], [0.22, 0.64], [0.12, 0.7], [0.2, 0.84], [0.1, 0.84]].map(([x, y]) => new THREE.Vector2(x, y)), 18), woods[3]),
  part(new THREE.TorusGeometry(0.14, 0.04, 7, 16).rotateX(Math.PI / 2), corals[1], 0, 0.7), part(ball(0.1), golds[1], 0.05, 0.86), part(ball(0.08), golds[2], -0.07, 0.88, 0.04), bare(part(new THREE.CircleGeometry(0.1, 14), golds[1], 0, 0.32, 0.45)),
];
/** The letter that floats up over whoever sleeps, facing +z. */
export const zed = (): Shape[] => [part(block(0.3, 0.07, 0.05), stones[4], 0, 0.15), part(block(0.3, 0.07, 0.05), stones[4], 0, -0.15), put(part(block(0.36, 0.07, 0.05), stones[4]), [0, 0, 0], [0, 0, 0.82])];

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
const crate = (x: number, y: number, z: number, size: number, turn: number): Shape[] => [part(block(size, size, size, 0.04), woods[2]), ...[-1, 1].map(s => part(block(size * 1.04, size * 0.16, size * 1.04, 0.03), woods[3], 0, s * size * 0.38, 0))].map(g => put(g, [x, y + size / 2, z], [0, turn, 0]));
const crates = (): Shape[] => [...crate(-0.32, 0, 0, 0.62, 0.2), ...crate(0.38, 0, 0.1, 0.52, -0.3), ...crate(-0.1, 0.6, 0, 0.44, 0.6), part(ball(0.12), corals[2], 0.36, 0.6, 0.12), part(ball(0.11), corals[3], 0.5, 0.58, 0.02), part(ball(0.11), leaves[2], 0.3, 0.58, -0.06)];
/** What they have carried off: a sack, a barrel, a jar and gold between them. */
const loot = (): Shape[] => [
  ...sackShape().map(g => put(g, [-0.36, 0, 0.1], [0, 0.3, 0], 1.05)), part(new THREE.LatheGeometry([[0, 0], [0.26, 0], [0.34, 0.36], [0.26, 0.74], [0, 0.74]].map(([x, y]) => new THREE.Vector2(x, y)), 16), woods[1], 0.36, 0, -0.16), ...[0.16, 0.56].map(y => part(new THREE.TorusGeometry(0.31, 0.03, 6, 20).rotateX(Math.PI / 2), golds[0], 0.36, y, -0.16)),
  part(new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.2, 0.16], [0.1, 0.32], [0.14, 0.38], [0, 0.38]].map(([x, y]) => new THREE.Vector2(x, y)), 14), teals[2], 0.24, 0, 0.42), ...[[0, 0.5], [-0.16, 0.58], [0.06, 0.66], [0.46, 0.34]].map(([x, z]) => part(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14), golds[1], x!, 0.03, z!)),
];

export const ISLE_SHAPES = {
  wall: () => ({ solid: wall() }), wallface: () => ({ solid: wall(true) }), gatearch: () => ({ solid: gateArch() }), lookout: () => ({ solid: lookout() }), cookpot: () => ({ solid: cookpot() }), logseat: () => ({ solid: logSeat() }), bedroll: () => ({ solid: bedroll() }), bunting: () => ({ solid: bunting() }),
  chieftent: () => ({ solid: chiefTent() }), crates: () => ({ solid: crates() }), loot: () => ({ solid: loot() }),
  stakesdown: () => ({ solid: lying() }),
  tentdown: () => ({ solid: [
    ...[[0, 0, 0.92, 0.3, corals[1]], [0.42, 0.3, 0.55, 0.42, woods[3]], [-0.45, 0.2, 0.5, 0.5, corals[2]], [0.05, -0.45, 0.5, 0.52, woods[2]]].map(([x, z, r, flat, color]) => part(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, flat!, 1), color!, x, 0, z)),
    pole(V(-0.2, 0.15, 0.1), V(0.9, 0.62, 0.5), 0.045, woods[1]), pole(V(0.1, 0.18, -0.1), V(-0.9, 0.5, 0.2), 0.045, woods[1]), pole(V(0.1, 0.1, -0.3), V(0.35, 0.72, -0.8), 0.045, woods[0]),
  ] }),
  horn: () => ({ solid: smallHorn() }),
  horndown: () => ({ solid: [pole(V(0, 0, 0), V(0.05, 0.36, 0), 0.075, woods[1]), ...horn([V(-0.62, 0.42, 0.3), V(-0.4, 0.12, 0.36), V(0, 0.1, 0.4), V(0.4, 0.2, 0.42), V(0.6, 0.36, 0.5)], 0.055, 0.29), ...splinters(woods[2], 4)] }),
  greathorn: () => ({ solid: bigHorn() }),
  greathorndown: () => ({ solid: [...horn([V(-0.6, 0.16, -0.9), V(-0.3, 0.16, -0.4), V(0, 0.24, 0.1), V(0.2, 0.42, 0.5), V(0.5, 0.56, 0.9)], 0.1, 0.58), ...splinters(woods[1], 7, 0.95)] }),
  lampred: () => lamp(corals[2], golds[2]), lampgold: () => lamp(golds[1]), lampteal: () => lamp(teals[2], teals[3]), lampout: () => lamp(null),
  puffcap: () => ({ solid: puff(false) }), puffswollen: () => ({ solid: puff(true) }), puffgone: () => ({ solid: puffRest() }),
  capwall: () => ({ solid: [...cap(-0.26, 0.12, 0.52, 0.85, violets[2]), ...cap(0.34, -0.16, 0.46, 1.15, plums[2]), ...cap(0.24, 0.42, 0.33, 0.5, corals[2])] }),
  capsdown: () => ({ solid: [part(new THREE.CylinderGeometry(0.16, 0.24, 0.16, 12), stones[4], -0.24, 0.08, 0.1), part(new THREE.CylinderGeometry(0.15, 0.2, 0.2, 12), stones[4], 0.32, 0.1, -0.14), put(part(new THREE.SphereGeometry(0.36, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), violets[2]), [0.1, 0.05, 0.45], [0.5, 0, 0.3])] }),
  bell: () => ({ solid: bell() }),
} satisfies { readonly [L in LandmarkLook]?: Drawn };
