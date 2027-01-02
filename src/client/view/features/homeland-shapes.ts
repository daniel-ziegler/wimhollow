// The signs of the peoples whose homelands begin long before their camps (rules/countries.ts): small things beside the way, and marks on their trails.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { bare, block, boulder, leaf, part, put } from '../shapes';

const { woods, stones, corals, golds, leaves, teals, violets, pinks, mist } = COLORS;
type Shape = THREE.BufferGeometry;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ball = (r: number, tall = 1) => new THREE.SphereGeometry(r, ...(r < 0.12 ? [9, 6] as const : [14, 10] as const)).scale(1, tall, 1);
const ring = (r: number, thick: number) => new THREE.TorusGeometry(r, thick, 6, r < 0.2 ? 12 : 24);
const turned = (points: readonly (readonly [number, number])[], around = 14) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), around);
const flat = (r: number, around = 14) => new THREE.CircleGeometry(r, around).rotateX(-Math.PI / 2);
const along = (points: readonly THREE.Vector3[], thick: number, color: number, parts = 10) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...points]), parts, thick, 6), color);
const many = (n: number, make: (i: number, turn: number) => Shape[]): Shape[] => Array.from({ length: n }, (_, i) => make(i, i * 2.4)).flat();

/** A hollow stump that a swarm has filled: combs in its opening, and honey that runs down to the ground. */
const honeyStump = (): Shape[] => [
  part(turned([[0, 0], [0.66, 0], [0.54, 0.16], [0.46, 0.5], [0.44, 0.95], [0.48, 1.06], [0.36, 1.1], [0.3, 0.96], [0, 0.9]]), woods[1]), bare(part(ring(0.4, 0.035).rotateX(Math.PI / 2), woods[3], 0, 1.07)),
  ...[1.9, 3.4, 5].map(a => put(part(new THREE.ConeGeometry(0.17, 0.7, 7).rotateX(Math.PI / 2), woods[1]), [Math.sin(a) * 0.6, 0.06, Math.cos(a) * 0.6], [0.12, a, 0])),
  put(part(ball(0.36, 0.55), golds[1]), [0, 1.03, 0]), put(part(ball(0.2, 0.6), golds[2]), [-0.06, 1.16, 0.06]),
  ...([[-0.24, 0.62, 0.09], [0.02, 0.36, 0.11], [0.26, 0.7, 0.08]] as const).flatMap(([x, low, r]) => { const z = Math.sqrt(0.25 - x * x) - 0.02; return [along([V(x, 1.1, z - 0.06), V(x, 0.85, z), V(x, low, z + 0.03)], r * 0.8, golds[1]), put(part(ball(r, 1.25), golds[2]), [x, low, z + 0.04])]; }),
  bare(put(part(flat(0.42), golds[1]), [0.06, 0.03, 0.72], [0, 0, 0], [1, 1, 0.55])), bare(put(part(flat(0.2), golds[2]), [0, 0.04, 0.7], [0, 0, 0], [1, 1, 0.5])),
];
/** Two short posts with a line of floats between them, as a border and to dry. */
const netLine = (): Shape[] => {
  const sag = (t: number) => V(-0.85 + 1.7 * t, 0.95 - 1.3 * t * (1 - t), 0.06 * Math.sin(t * 6));
  return [
    ...[-0.85, 0.85].flatMap((x, i) => [put(part(new THREE.CylinderGeometry(0.075, 0.095, 1.15, 8), woods[1 + i]!), [x, 0.52, 0], [0.04, 0, i ? -0.08 : 0.08]), part(ring(0.09, 0.03).rotateX(Math.PI / 2), golds[0], x, 0.94)]),
    along([0, 0.2, 0.4, 0.6, 0.8, 1].map(sag), 0.028, golds[0], 16),
    ...[0.16, 0.38, 0.6, 0.83].map((t, i) => { const p = sag(t); return part(ball(0.13 - 0.02 * (i % 2)), [corals[2], mist[2], teals[2], corals[2]][i]!, p.x, p.y - 0.08, p.z); }),
    // The rest of a net hangs from it.
    ...[0.3, 0.45, 0.6, 0.72].map((t, i) => { const p = sag(t); return along([p, V(p.x + 0.07, p.y - 0.25, 0.05), V(p.x - 0.03 + 0.08 * (i % 2), 0.1 + 0.09 * (i % 3), 0.1)], 0.018, golds[0], 6); }),
    along([V(-0.38, 0.42, 0.05), V(-0.05, 0.33, 0.08), V(0.42, 0.44, 0.05)], 0.018, golds[0], 8),
  ];
};
/** Small mushrooms in a curl, where feet went round and round. */
const capCurl = (): Shape[] => many(8, i => {
  const a = 0.5 + i * 0.68, r = 0.34 + i * 0.075, tall = 0.16 + 0.05 * (i % 3), x = Math.sin(a) * r, z = Math.cos(a) * r * 0.9;
  return [part(new THREE.CylinderGeometry(0.035, 0.05, tall, 7), stones[4], x, tall / 2, z), part(ball(0.12 + 0.02 * (i % 2), 0.62), [pinks[2], violets[2], corals[3]][i % 3]!, x, tall, z)];
});
/** A round shield of bark, set into the ground with its face to whoever comes. */
const barkShield = (): Shape[] => {
  const face = (shape: Shape, x: number, y: number, z: number, color: number) => put(part(shape.translate(x, y, z), color), [0, 0.62, 0], [-0.24, 0, 0.07]);
  return [
    face(new THREE.CylinderGeometry(0.62, 0.66, 0.13, 20).rotateX(Math.PI / 2), 0, 0, 0, woods[1]), face(new THREE.CylinderGeometry(0.5, 0.52, 0.06, 20).rotateX(Math.PI / 2), 0, 0, 0.08, woods[2]),
    bare(face(ring(0.34, 0.03), 0, 0, 0.11, woods[3])), face(ball(0.16).scale(1, 1, 0.6), 0, 0, 0.12, violets[2]),
    ...[0.4, 1.9, 3.5, 5].map(a => face(ball(0.055), Math.sin(a) * 0.56, Math.cos(a) * 0.56, 0.09, golds[1])),
    // Cuts from other fights, and the stones that hold it.
    bare(face(block(0.34, 0.035, 0.03).rotateZ(0.7), 0.24, 0.24, 0.115, woods[0])), bare(face(block(0.24, 0.035, 0.03).rotateZ(0.9), -0.26, -0.2, 0.115, woods[0])),
    ...([[-0.42, 0.16, 0.2], [0.36, 0.2, 0.22], [0.02, 0.3, 0.16]] as const).map(([x, z, r], i) => part(boulder(r, i + 3), stones[1 + i]!, x, 0.06, z)),
  ];
};
const print = (shape: Shape, x: number, z: number, y = 0.035) => bare(part(shape, 0x6b4f38, x, y, z));
/** Two prints of a boot, toward +z. */
const bootPrints = (): Shape[] => [[-0.19, -0.44], [0.19, 0.3]].flatMap(([x, z]) => [print(flat(0.13).scale(0.9, 1, 1.35), x!, z! + 0.13), print(flat(0.1).scale(0.95, 1, 0.85), x!, z! - 0.16)]);
/** What is left of a street of the old city: a few flat stones, sunken and grown over. */
const paving = (): Shape[] => ([[-0.62, -0.5, 0.52, 0.42], [0.3, -0.62, 0.44, 0.36], [-0.2, 0.14, 0.5, 0.46], [0.74, 0.12, 0.42, 0.5], [0.28, 0.82, 0.5, 0.36], [-0.74, 0.62, 0.34, 0.3]] as const).flatMap(([x, z, wide, deep], i) => [
  put(part(boulder(1, i + 3), stones[2 + (i * 2) % 3]!), [x, 0, z], [0, i * 1.1, 0], [wide, 0.085, deep]), ...(i % 2 ? [] : [0.3, 1.2, 2].map(a => put(part(leaf(0.24, 0.07, 0.3), leaves[2]), [x + wide * 0.85, 0.02, z + deep * 0.7], [0.4, a + i, 0]))),
]);
/** Thick green canes with their leaves at the top. */
const bamboo = (): Shape[] => ([[-0.3, 0.06, 2.5, 0.09], [0.02, -0.2, 3, -0.03], [0.3, 0.1, 2.2, -0.12], [0.06, 0.28, 1.5, 0.1], [-0.14, -0.3, 2.1, 0.05]] as const).flatMap(([x, z, tall, tilt], i) => {
  const at = (y: number) => V(x - Math.sin(tilt) * y, y, z), color = i % 2 ? leaves[2] : leaves[3], parts = Math.round(tall / 0.5);
  return [
    ...Array.from({ length: parts }, (_, k) => { const y = (k + 0.5) * tall / parts, p = at(y); return put(part(new THREE.CylinderGeometry(0.08, 0.085, tall / parts - 0.02, 8), color), [p.x, y, p.z], [0, 0, tilt]); }),
    ...Array.from({ length: parts - 1 }, (_, k) => { const y = (k + 1) * tall / parts, p = at(y); return put(part(new THREE.CylinderGeometry(0.1, 0.1, 0.045, 8), leaves[1]), [p.x, y, p.z], [0, 0, tilt]); }),
    ...Array.from({ length: i === 3 ? 4 : 7 }, (_, k) => { const a = k * 2.4 + i, y = tall - 0.1 - 0.16 * (k % 4), p = at(y); return put(part(leaf(0.62, 0.13, 0.35), leaves[1 + k % 3]!), [p.x, y, p.z], [1.05 + 0.25 * (k % 3), a, 0]); }),
  ];
});
/** Chewed pieces of it. */
const bambooBits = (): Shape[] => many(6, (i, a) => { const r = 0.2 + 0.1 * i, long = 0.26 + 0.1 * (i % 3), x = Math.sin(a) * r, z = Math.cos(a) * r; return [put(part(new THREE.CylinderGeometry(0.06, 0.06, long, 7).rotateZ(Math.PI / 2), i % 2 ? leaves[2] : leaves[3]), [x, 0.06, z], [0, a * 1.3, 0]), put(part(leaf(0.3, 0.08, 0.3), leaves[2]), [z, 0.03, x], [1.35, a, 0])]; });
/** A post that they rub against, with their wool on it. */
const woolPost = (): Shape[] => [
  put(part(new THREE.CylinderGeometry(0.11, 0.15, 1.3, 9), woods[1]), [0, 0.6, 0], [0, 0, 0.06]), put(part(new THREE.CylinderGeometry(0.05, 0.07, 0.6, 7), woods[2]), [0.2, 0.92, 0], [0, 0, -0.95]),
  ...([[0, 0.66, 0.1, 0.2], [-0.13, 0.52, 0.08, 0.15], [0.14, 0.56, 0.08, 0.14], [0.04, 0.46, 0.14, 0.12], [0.42, 1.06, 0.02, 0.13], [0.34, 0.96, 0.06, 0.1], [-0.36, 0.08, 0.3, 0.16], [-0.2, 0.06, 0.38, 0.1], [0.4, 0.07, 0.26, 0.12]] as const).map(([x, y, z, r], i) => part(ball(r, 0.85), mist[1 + i % 2]!, x, y, z)),
  ...([[0.22, -0.1], [-0.2, -0.12]] as const).map(([x, z], i) => part(boulder(0.17, i + 4), stones[2 + i]!, x, 0.05, z)),
];
/** Earth and stones that somebody large has pushed up from below. */
const moleHill = (): Shape[] => [
  put(part(ball(0.72, 0.62), 0x7a5f4c), [0, 0, 0]), put(part(ball(0.5, 0.6), 0x94745a), [0.05, 0.2, 0.06]), bare(put(part(flat(0.2), 0x4b3848), [0.06, 0.5, 0.14], [0.35, 0, 0])),
  ...many(11, (i, a) => { const r = 0.62 + 0.3 * ((i * 4) % 11) / 11; return [part(boulder(0.08 + 0.04 * (i % 3), i + 2), stones[i % 3]!, Math.sin(a) * r, 0.24 - r * 0.22, Math.cos(a) * r)]; }),
];
export const HOMELAND_SHAPES = {
  honeystump: () => ({ solid: honeyStump() }), netline: () => ({ solid: netLine() }), capcurl: () => ({ solid: capCurl() }), barkshield: () => ({ solid: barkShield() }), bootprints: () => ({ solid: bootPrints() }),
  paving: () => ({ solid: paving() }), bamboo: () => ({ solid: bamboo() }), bamboobits: () => ({ solid: bambooBits() }), woolpost: () => ({ solid: woolPost() }), molehill: () => ({ solid: moleHill() }),
} as const;
