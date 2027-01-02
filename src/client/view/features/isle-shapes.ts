// What stands in the camps that are tried in the lab (/?test=camps): an imp village, horns, lamps, a bell, and what is left once a gate or a tent has fallen. See rules/features/isles/.
import * as THREE from 'three';
import type { LandmarkLook } from '../../../rules/things';
import { HARDNESS, MARKS } from '../../../rules/features/camp-grounds/hardness';
import type { GameIsle } from '../../../rules/isles-land';
import { COLORS } from '../palette';
import { HOMELAND_SHAPES } from './homeland-shapes';
import { flatsOf } from './rank-badges';
import { bare, block, crystal, leaf, boulder, fine, part, put } from '../shapes';

const { woods, stones, corals, golds, plums, pinks, violets, leaves, teals, ice, mist } = COLORS;
type Shape = THREE.BufferGeometry;
type Drawn = (worn?: number) => { solid: Shape[]; glow?: Shape[] };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Small things get fewer corners than large ones, because a camp has hundreds of them and nobody sees it from the game's camera. */
const ball = (r: number, tall = 1) => new THREE.SphereGeometry(r, ...(r < 0.08 ? [7, 5] as const : r < 0.13 ? [9, 6] as const : r < 0.3 ? [14, 10] as const : [18, 13] as const)).scale(1, tall, 1);
const torus = (r: number, thick: number, around = 8, long = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, thick, Math.min(around, thick < 0.05 ? 5 : thick < 0.08 ? 6 : around), Math.min(long, r < 0.16 ? 11 : r < 0.5 ? 16 : long), arc);
const pole = (a: THREE.Vector3, b: THREE.Vector3, thick: number, color: number) => part(new THREE.CylinderGeometry(thick * 0.9, thick, a.distanceTo(b), thick < 0.03 ? 4 : thick < 0.07 ? 6 : 9).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())), color, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);

/** A bent horn that opens from its thin end to its wide one, with a dark inside and a golden rim. */
function horn(points: readonly THREE.Vector3[], thin: number, wide: number): Shape[] {
  const curve = new THREE.CatmullRomCurve3([...points]), rows = 22, round = 16, tube = new THREE.TubeGeometry(curve, rows, 1, round), at = tube.getAttribute('position'), p = V(0, 0, 0);
  const radius = (t: number) => thin + (wide - thin) * (0.45 * t + 0.55 * t ** 4);
  for (let i = 0; i <= rows; i++) { const middle = curve.getPointAt(i / rows); for (let j = 0; j <= round; j++) { const k = i * (round + 1) + j; p.fromBufferAttribute(at, k).sub(middle).multiplyScalar(radius(i / rows)).add(middle); at.setXYZ(k, p.x, p.y, p.z); } }
  tube.computeVertexNormals();
  const way = (t: number) => new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), curve.getTangentAt(t));
  const ring = (t: number, thick: number, color: number) => { const m = curve.getPointAt(t); return part(torus(radius(t) * 1.02, thick, 8, 24).applyQuaternion(way(t)), color, m.x, m.y, m.z); };
  const mouth = curve.getPointAt(1), inside = part(new THREE.CircleGeometry(wide * 0.97, 24).applyQuaternion(way(1)), plums[0], mouth.x, mouth.y, mouth.z);
  return [part(tube, stones[4]), bare(inside), ring(1, wide * 0.11, golds[1]), ring(0.55, wide * 0.07, golds[0]), ring(0.12, wide * 0.05, golds[0])];
}
/** On a forked post, as tall as an imp. */
const smallHorn = (): Shape[] => [
  pole(V(0, 0, 0), V(0, 0.8, 0), 0.075, woods[1]), pole(V(0, 0.75, 0), V(-0.2, 1.08, 0.08), 0.055, woods[2]), pole(V(0, 0.75, 0), V(0.2, 1.08, -0.08), 0.055, woods[2]),
  part(torus(0.085, 0.03, 7, 14).rotateX(Math.PI / 2), corals[1], 0, 0.72), ...[0.4, 2.5, 4.6].map((a, i) => part(boulder(0.15, i + 4), stones[1 + i]!, Math.sin(a) * 0.17, 0.04, Math.cos(a) * 0.17)),
  ...horn([V(-0.62, 1.42, 0.1), V(-0.4, 1.12, 0.06), V(0, 1.08, 0.04), V(0.42, 1.24, 0.1), V(0.66, 1.52, 0.26)], 0.055, 0.31),
];
const FELL = [[-0.34, 0.12, 0.5, 0.95], [0.1, -0.2, 2.2, 0.8], [0.32, 0.24, 1.2, 1.05]] as const;
const lying = (): Shape[] => FELL.flatMap(([x, z, way, long], i) => [put(part(new THREE.CylinderGeometry(0.11, 0.13, long, 9).rotateX(Math.PI / 2), woods[(i + 1) % 3 + 1]!), [x, 0.11 + i * 0.02, z], [0, way, 0]), put(part(new THREE.ConeGeometry(0.11, 0.26, 9).rotateX(Math.PI / 2), woods[3]), [x + Math.sin(way) * (long / 2 + 0.13), 0.11 + i * 0.02, z + Math.cos(way) * (long / 2 + 0.13)], [0, way, 0])]);
const splinters = (color: number, much = 5, out = 0.5): Shape[] => Array.from({ length: much }, (_, i) => { const a = i * 2.4 + 0.5, r = out * (0.6 + 0.4 * (i % 3) / 2); return put(part(block(0.34, 0.07, 0.1), color), [Math.sin(a) * r, 0.05, Math.cos(a) * r], [0, a * 1.7, 0.1]); });

/** What the thief carries, tied with a rope, with something golden looking out of it. */
export const sackShape = (): Shape[] => [
  part(new THREE.LatheGeometry([[0, 0], [0.3, 0.02], [0.44, 0.2], [0.42, 0.42], [0.22, 0.64], [0.12, 0.7], [0.2, 0.84], [0.1, 0.84]].map(([x, y]) => new THREE.Vector2(x, y)), 18), woods[3]),
  part(torus(0.14, 0.04, 7, 16).rotateX(Math.PI / 2), corals[1], 0, 0.7), part(ball(0.1), golds[1], 0.05, 0.86), part(ball(0.08), golds[2], -0.07, 0.88, 0.04), bare(part(new THREE.CircleGeometry(0.1, 14), golds[1], 0, 0.32, 0.45)),
];
/** The letter that floats up over whoever sleeps, facing +z. */
export const zed = (): Shape[] => [part(block(0.3, 0.07, 0.05), stones[4], 0, 0.15), part(block(0.3, 0.07, 0.05), stones[4], 0, -0.15), put(part(block(0.36, 0.07, 0.05), stones[4]), [0, 0, 0], [0, 0, 0.82])];

/** A lantern of stone and gold as tall as a person with their arms up, whose fire has a color (view/world-fires.ts draws all fires). With each blow it falls apart a bit more: `worn` goes from 0 to 4, and one that is out (`color` null) is a ruin. */
const CRACKS: readonly (readonly (readonly [a: number, y: number])[])[] = [
  [[0.5, 1.04], [0.72, 0.9], [0.46, 0.78], [0.66, 0.62], [0.5, 0.48]], [[1.25, 0.4], [1.02, 0.56], [1.3, 0.7], [1.1, 0.88]], [[-0.1, 0.96], [0.14, 0.8], [-0.14, 0.66], [0.06, 0.5]], [[1.7, 1], [1.5, 0.84], [1.76, 0.68], [1.6, 0.46]],
];
function lamp(color: number | null, worn = 0): ReturnType<Drawn> {
  const out = color === null, broken = out ? 5 : worn;
  // Cracks run around the stem, and the fire shines out of them.
  const wide = (y: number) => 0.2 - 0.06 * (y - 0.34) / 0.72, cracks = CRACKS.slice(0, broken).flatMap(way => way.slice(1).map(([a, y], i) => { const [b, z] = way[i]!; return [V(Math.sin(b) * wide(z), z, Math.cos(b) * wide(z)), V(Math.sin(a) * wide(y), y, Math.cos(a) * wide(y))] as const; }));
  const roof = () => [part(new THREE.ConeGeometry(0.46, 0.3, 8), stones[1], 0, 0), part(ball(0.08), golds[1], 0, 0.2)], lost = broken >= 4;
  return {
    solid: [
      part(new THREE.CylinderGeometry(0.42, 0.5, 0.2, 8), stones[1], 0, 0.1), part(new THREE.CylinderGeometry(0.3, 0.38, 0.18, 8), stones[2], 0, 0.28), part(new THREE.CylinderGeometry(0.14, 0.2, 0.72, 8), stones[3], 0, 0.7),
      put(part(new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.42, 0.17], [0.46, 0.27], [0.4, 0.27], [0.32, 0.18], [0, 0.14]].map(([x, y]) => new THREE.Vector2(x, y)), 20), golds[0]), [0, 1.02, 0], [0, 0, broken > 2 ? -0.07 * (broken - 2) : 0]),
      ...[0, 1, 2, 3].filter(i => i >= broken - 1).map(i => { const a = i / 4 * Math.PI * 2 + 0.4; return pole(V(Math.sin(a) * 0.4, 1.24, Math.cos(a) * 0.4), V(Math.sin(a) * 0.3, 1.98, Math.cos(a) * 0.3), 0.035, golds[0]); }),
      // Its roof slips, and in the end it lies beside it.
      ...roof().map(shape => put(shape, lost ? [0.62, 0.26, 0.42] : [0.05 * broken, 2.1 - 0.03 * broken, 0.02 * broken], lost ? [0.5, 0.3, -1.9] : [0.05 * broken, 0, -0.13 * broken])),
      ...cracks.map(([from, to]) => pole(from, to, 0.026, plums[0])),
      ...Array.from({ length: broken * 2 }, (_, i) => { const a = i * 2.4 + 0.9, r = 0.62 + 0.24 * (i % 3) / 2; return part(boulder(0.07 + 0.035 * (i % 3), i + 3), i % 4 === 3 ? golds[0] : stones[1 + i % 3]!, Math.sin(a) * r, 0.04, Math.cos(a) * r); }),
      ...(out ? [part(boulder(0.2, 5), plums[0], 0, 1.24)] : []),
    ],
    ...(!out && cracks.length && { glow: [...cracks.map(([from, to]) => pole(from.clone().multiply(V(1.05, 1, 1.05)), to.clone().multiply(V(1.05, 1, 1.05)), 0.011, color))] }),
  };
}

/** Food for the Pandragon in a round basket, heaped as high as a person: berries and apples, pumpkins and honey, or bamboo and buns. Each blow (`worn` from 0 to 4) knocks some of it down beside the basket. Once it has fallen over (`kind` null), the basket lies there and the rest is around it. */
type Food = 'red' | 'gold' | 'green';
const HEAP = Array.from({ length: 19 }, (_, i) => { const row = i < 9 ? 0 : i < 15 ? 1 : i < 18 ? 2 : 3, first = [0, 9, 15, 18][row]!, many = [9, 6, 3, 1][row]!, a = (i - first) / many * Math.PI * 2 + row * 0.5; return [Math.sin(a) * [0.52, 0.34, 0.17, 0][row]!, 0.66 + row * 0.24, Math.cos(a) * [0.52, 0.34, 0.17, 0][row]!, a] as const; });
const food = (kind: Food, i: number): Shape[] => {
  const stalk = part(new THREE.CylinderGeometry(0.018, 0.024, 0.1, 5), woods[1], 0, 0.2);
  if (kind === 'red') return i % 3 ? [part(ball(0.19, 0.92), corals[i % 2 ? 1 : 2]), stalk, put(part(leaf(0.14, 0.06, 0.2), leaves[2]), [0, 0.19, 0], [0, i, 0])] : [[0, 0, 0.1], [0.12, 0, -0.07], [-0.12, 0, -0.07], [0, 0.14, 0]].map(([x, y, z]) => part(ball(0.11), violets[1], x, y, z));
  if (kind === 'gold') return i % 3 ? [...[0, 1, 2, 3, 4].map(k => { const a = k / 5 * Math.PI * 2; return part(ball(0.12, 1.25), golds[k % 2 ? 1 : 0], Math.sin(a) * 0.1, 0, Math.cos(a) * 0.1); }), stalk] : [part(new THREE.CylinderGeometry(0.15, 0.17, 0.26, 12), woods[3]), part(torus(0.15, 0.035, 7, 14).rotateX(Math.PI / 2), golds[2], 0, 0.13), part(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 12), golds[1], 0, 0.13)];
  return i % 3 ? [part(ball(0.2, 0.72), stones[4]), part(ball(0.05), pinks[2], 0, 0.15)] : [part(ball(0.17, 0.9), leaves[2]), ...[0, 2.1, 4.2].map(a => put(part(leaf(0.3, 0.13, 0.4), leaves[3]), [0, 0.02, 0], [0.5, a, 0]))];
};
const basket = (): Shape[] => [part(new THREE.LatheGeometry([[0, 0], [0.52, 0], [0.66, 0.3], [0.72, 0.62], [0.64, 0.62], [0.58, 0.4], [0, 0.4]].map(([x, y]) => new THREE.Vector2(x, y)), 20), woods[2]), part(torus(0.69, 0.06, 7, 24).rotateX(Math.PI / 2), woods[3], 0, 0.62), part(torus(0.63, 0.035, 6, 24).rotateX(Math.PI / 2), woods[1], 0, 0.24)];
/** Tall stalks of bamboo that stand in the green basket, with their joints. */
const bamboo = (gone: number): Shape[] => [0, 1, 2, 3].filter(i => i >= gone).flatMap(i => { const a = i * 1.5 + 2.2, from = V(Math.sin(a) * 0.34, 0.4, Math.cos(a) * 0.34), to = V(Math.sin(a) * 0.62, 2.15 - (i % 2) * 0.3, Math.cos(a) * 0.62); return [pole(from, to, 0.06, leaves[i % 2 ? 2 : 1]), ...[0.35, 0.65].map(t => { const m = from.clone().lerp(to, t); return part(ball(0.075, 0.5), leaves[3], m.x, m.y, m.z); }), ...[0.6, 2.4].map(b => put(part(leaf(0.4, 0.12, 0.3), leaves[3]), [to.x, to.y - 0.05, to.z], [0.7, a + b, 0]))]; });
function foodHeap(kind: Food | null, worn = 0): ReturnType<Drawn> {
  const beside = (kindOf: Food, many: number, out: number) => Array.from({ length: many }, (_, i) => { const a = i * 2.4 + 0.7, r = out + 0.3 * (i % 3) / 2; return food(kindOf, i).map(p => put(p, [Math.sin(a) * r, 0.16, Math.cos(a) * r], [0.5 * (i % 3), a, 0.4])); }).flat();
  if (kind === null) return { solid: [...basket().map(p => put(p, [-0.35, 0.62, 0], [0, 0.4, -1.45])), ...(['red', 'gold', 'green'] as const).flatMap((k, i) => beside(k, 3, 0.8 + i * 0.12).map(p => put(p, [0.3, 0, 0], [0, i * 2, 0])))] };
  // The top goes first.
  return { solid: [...basket(), ...HEAP.slice(0, HEAP.length - worn * 3).flatMap(([x, y, z, a], i) => food(kind, i).map(p => put(p, [x, y, z], [0.15, a, 0]))), ...(kind === 'green' ? bamboo(worn) : []), ...beside(kind, worn * 2, 0.95)] };
}

/** An old stone as tall as a person with their arms up. Its gray shell has split open at the front, and its heart glows in a color: each of the five shards of the shell comes off with a blow (`worn` from 0 to 4), and the heart gets smaller. One that is broken (`tones` null) is a dull stump between its pieces. */
const SHARDS = [[-0.36, 0.06, 1.5, 0.2, 0.3], [0.38, 0.02, 1.25, -0.24, 0.29], [-0.16, -0.34, 1.95, 0.05, 0.36], [0.24, -0.32, 1.7, -0.1, 0.32], [0.06, 0.4, 0.62, 0.04, 0.24]] as const;
const LOSES = [4, 1, 0, 3] as const;
function glowStone(tones: readonly number[] | null, worn = 0): ReturnType<Drawn> {
  const lost = tones ? LOSES.slice(0, worn) : [0, 1, 2, 3, 4], small = tones ? 1 - 0.07 * worn : 0.5;
  const shard = (radius: number, tall: number, n: number) => crystal(radius, tall).rotateY(n * 1.3), heart = (radius: number, tall: number) => crystal(radius, tall);
  const hearts = [[0, 0.02, 0.36, 1.62, 0], [-0.27, 0.16, 0.2, 0.95, 0.22], [0.28, 0.14, 0.21, 1.08, -0.2]] as const;
  return {
    solid: [
      ...[0, 1, 2, 3, 4, 5].map(i => { const a = i * 1.05 + 0.3; return part(boulder(0.24 + 0.07 * (i % 3), i + 2), stones[1 + i % 3]!, Math.sin(a) * 0.52, 0.08, Math.cos(a) * 0.48); }),
      ...SHARDS.map(([x, z, tall, lean, radius], n) => (lost as readonly number[]).includes(n)
        ? put(part(shard(radius * 0.8, tall * 0.55, n), stones[1 + n % 3]!), [Math.sin(n * 2.2 + 0.6) * 0.62, 0.14, Math.cos(n * 2.2 + 0.6) * 0.62], [1.5, n * 2.2 + 0.6, 0])
        : put(part(shard(radius, tall, n), stones[2 + n % 2]!), [x, 0, z], [z * 0.25, 0, lean])),
      ...hearts.map(([x, z, radius, tall, lean], n) => put(part(heart(radius * (0.6 + 0.4 * small), tall * small), tones ? tones[2 - n % 2]! : plums[0]), [x, 0.05, z], [0.08, 0, lean])),
    ],
    // Light inside of it, which stays bright at night.
    ...(tones && { glow: hearts.map(([x, z, radius, tall, lean]) => put(bare(part(new THREE.LatheGeometry([[0, 0], [radius * 0.4, tall * 0.2], [radius * 0.46, tall * 0.55], [0, tall * 0.86]].map(([a, b]) => new THREE.Vector2(a! * small, b! * small)), 6), golds[3])), [x + 0.02, 0.05, z + radius * (0.6 + 0.4 * small) * 0.72], [0.08, 0, lean])) }),
  };
}

// ---- the imp village (rules/features/camp-grounds/watch.ts). Everything is made of what imps find: crooked posts, rope, patched cloth and paint. Fronts look toward +z. ----
/** A face as imps paint it on everything that is theirs. */
const impFace = (x: number, y: number, z: number, size: number): Shape[] => ([[-0.3, 0.12, 0.13, 0.18], [0.3, 0.12, 0.13, 0.18], [0, -0.28, 0.3, 0.07]] as const).map(([a, b, wide, tall]) => bare(part(new THREE.CircleGeometry(1, 14).scale(wide * size, tall * size, 1), plums[0], x + a * size, y + b * size, z)));
/** One tile of palisade: four crooked posts in line, tied to a rail. */
const wall = (shield = false): Shape[] => [
  ...([[-0.38, 1.22, 0.05], [-0.13, 1.42, -0.03], [0.13, 1.28, 0.04], [0.38, 1.36, -0.04]] as const).flatMap(([x, tall, lean], i) => [pole(V(x, 0, 0), V(x + lean, tall, 0), 0.135, woods[1 + i % 2]!), part(new THREE.ConeGeometry(0.13, 0.26, 9), woods[3], x + lean, tall + 0.12, 0)]),
  pole(V(-0.54, 0.86, 0.13), V(0.54, 0.9, 0.13), 0.055, woods[3]), ...[-0.25, 0.26].map(x => part(torus(0.1, 0.03, 6, 14), golds[0], x, 0.88, 0.15)),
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
  pole(V(-1.95, 2.5, 0), V(1.95, 2.62, 0), 0.13, woods[2]), ...[-1.5, 1.5].map(x => part(torus(0.16, 0.045, 7, 16), golds[0], x, 2.56, 0.02)),
  // Its sign, with the horns of an imp.
  part(block(1.05, 0.66, 0.1, 0.06), woods[3], 0, 2.62, 0.17), ...impFace(0, 2.62, 0.23, 0.72), ...[-1, 1].map(s => put(part(new THREE.ConeGeometry(0.11, 0.42, 9), stones[4]), [s * 0.46, 3.06, 0.17], [0, 0, -s * 0.45])),
  ...flags(V(-1.5, 2.36, 0.1), V(-0.55, 2.4, 0.16), 0.12, 3, 0.26), ...flags(V(0.55, 2.4, 0.16), V(1.5, 2.4, 0.1), 0.12, 3, 0.26),
];
/** The old city's doors, which hum as long as the Tollstorm goes on: pillars of stone with a spiral of gold, and between them slabs with a bolt on them. Open, they have sunk into the ground. */
const stormPillar = (): Shape[] => [
  part(new THREE.CylinderGeometry(0.95, 1.05, 0.34, 8), stones[1], 0, 0.17), part(new THREE.CylinderGeometry(0.66, 0.78, 2.9, 8), stones[2], 0, 1.75), part(new THREE.CylinderGeometry(0.92, 0.72, 0.32, 8), stones[3], 0, 3.3),
  part(torus(0.74, 0.06, 6, 20).rotateX(Math.PI / 2), golds[0], 0, 0.62), part(torus(0.69, 0.05, 6, 20).rotateX(Math.PI / 2), golds[0], 0, 2.9), part(ball(0.34), violets[2], 0, 3.74), part(torus(0.36, 0.05, 6, 16).rotateX(Math.PI / 2), golds[1], 0, 3.6),
];
const bolt = (y: number): Shape[] => ([[-0.02, 0.36, 0.5], [0.05, 0, -0.62], [-0.05, -0.34, 0.5]] as const).map(([x, up, lean]) => put(part(block(0.1, 0.46, 0.06, 0.02), golds[2]), [x, y + up, 0.3], [0, 0, lean]));
const stormDoor = (): Shape[] => [part(block(1.06, 2.5, 0.5, 0.06), stones[1], 0, 1.25), part(block(0.84, 2.1, 0.56, 0.05), stones[2], 0, 1.27), part(block(1.1, 0.16, 0.6, 0.04), golds[0], 0, 2.5), ...bolt(1.4)];
/** What each slab of a gate has on top for the group that keeps it shut: a round stone that shines like the pillars' as long as they live, and is a dull one with a crack once they have fallen. */
const slabLight = (worn: number): Shape[] => (worn ? [part(new THREE.CylinderGeometry(0.2, 0.3, 0.2, 8), golds[1], 0, 2.66), part(worn === 1 ? ball(0.33) : boulder(0.24, 5), worn === 1 ? golds[1] : stones[0], 0, worn === 1 ? 3 : 2.9)] : []);
const slabGlow = (): Shape[] => [bare(part(ball(0.335), golds[2], 0, 3)), bare(part(ball(0.2), golds[3], 0.05, 3.05, 0.17))];
const stormDoorOpen = (): Shape[] => [part(block(1.06, 0.1, 0.5, 0.03), stones[1], 0, 0.03), part(block(1.1, 0.06, 0.6, 0.02), golds[0], 0, 0.08)];
/** A floor on four legs with a ladder and a roof of big leaves. */
const lookout = (): Shape[] => [
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([x, z]) => [pole(V(x! * 0.78, 0, z! * 0.66), V(x! * 0.6, 1.62, z! * 0.52), 0.1, woods[1]), pole(V(x! * 0.6, 1.62, z! * 0.52), V(x! * 0.6, 2.72, z! * 0.52), 0.065, woods[2])]),
  pole(V(-0.74, 0.5, 0.62), V(0.66, 1.3, 0.56), 0.05, woods[2]), ...[-0.5, -0.17, 0.17, 0.5].map((z, i) => part(block(1.62, 0.1, 0.3), woods[2 + i % 2]!, 0, 1.66, z)),
  pole(V(-0.62, 2.1, 0.54), V(0.62, 2.14, 0.54), 0.045, woods[3]), pole(V(0.62, 2.12, 0.54), V(0.62, 2.12, -0.54), 0.045, woods[3]), part(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 18).rotateX(Math.PI / 2), corals[2], 0, 1.92, 0.6), ...impFace(0, 1.92, 0.642, 0.32),
  ...[-0.17, 0.17].map(x => pole(V(-1.12, 0, x), V(-0.8, 1.72, x), 0.04, woods[3])), ...[0.3, 0.65, 1, 1.35].map(y => { const x = -1.12 + 0.32 * y / 1.72; return pole(V(x, y, -0.2), V(x, y, 0.2), 0.032, woods[2]); }),
  part(new THREE.ConeGeometry(1.12, 0.72, 9), leaves[1], 0, 3.02), part(new THREE.ConeGeometry(0.8, 0.56, 9), leaves[2], 0, 3.26), part(ball(0.1), golds[1], 0, 3.58),
];
/** A pot of stew on three poles, which stand so far apart that they clear the pot and its flames, and the wood under it. view/world-fires.ts draws the fire. */
const cookpot = (): Shape[] => [
  ...[0.5, 2.6, 4.7].map(a => pole(V(Math.sin(a) * 1.12, 0, Math.cos(a) * 1.12), V(-Math.sin(a) * 0.08, 2.4, -Math.cos(a) * 0.08), 0.055, woods[1])), part(torus(0.1, 0.04, 7, 14).rotateX(Math.PI / 2), golds[0], 0, 2.24),
  pole(V(0, 2.22, 0), V(0, 1.1, 0), 0.025, plums[0]),
  part(new THREE.LatheGeometry([[0, 0], [0.32, 0.03], [0.52, 0.24], [0.54, 0.44], [0.44, 0.62], [0.5, 0.68], [0.4, 0.68], [0.36, 0.56], [0, 0.56]].map(([x, y]) => new THREE.Vector2(x, y)), 22), plums[1], 0, 0.4),
  bare(part(new THREE.CircleGeometry(0.39, 20).rotateX(-Math.PI / 2), golds[1], 0, 1)), ...([[0.14, 0.1, 0], [-0.16, 0.04, 1], [0.02, -0.18, 2]] as const).map(([x, z, i]) => part(ball(0.09, 0.7), [corals[2], leaves[2], corals[3]][i]!, x, 1.01, z)),
  pole(V(0.12, 0.95, -0.1), V(0.52, 1.42, -0.26), 0.035, woods[3]), ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return part(boulder(0.13, i + 3), stones[1 + i % 3]!, Math.sin(a) * 0.55, 0.05, Math.cos(a) * 0.55); }),
  ...[0.4, 1.6, 2.7].map(a => put(part(new THREE.CylinderGeometry(0.055, 0.065, 0.7, 8).rotateZ(Math.PI / 2), woods[0]), [0, 0.12, 0], [0, a, 0.12])),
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
  all.push(part(torus(0.2, 0.06, 8, 18).rotateX(Math.PI / 2), golds[1], 0, tall - 0.12), part(ball(0.14), golds[2], 0, tall + 0.06), part(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 20).rotateX(Math.PI / 2), golds[1], 0, 1.62, 1.42), ...impFace(0, 1.62, 1.468, 0.48));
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
  for (const y of [0.3, 0.62]) all.push(part(torus(wide * 1.01, 0.045, 6, 30, Math.PI * 2 - 0.7).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + 0.35), golds[0], 0, y * wall / 0.8));
  for (let i = 0; i < 9; i++) { const a = 0.55 + i / 8 * (Math.PI * 2 - 1.1); all.push(part(boulder(0.17 + i % 3 * 0.03, i + 1), stones[1 + i % 3]!, Math.sin(a) * wide * 1.1, 0.04, Math.cos(a) * wide * 1.1)); }
  // The door, with a curtain drawn to one side.
  all.push(bare(part(block(0.62, wall * 0.94, 0.04, 0.02), plums[0], 0, wall * 0.46, wide * 0.985)), ...[-0.35, 0.35].map(x => pole(V(x, 0, wide * 1.0), V(x * 0.94, wall * 0.98, wide * 1.0), 0.07, woods[1])), put(part(block(0.24, wall * 0.84, 0.06, 0.03), corals[2]), [-0.2, wall * 0.5, wide * 1.02], [0, 0, 0.1]), part(torus(0.1, 0.025, 6, 12), golds[1], -0.22, wall * 0.42, wide * 1.05));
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
  all.push(pole(V(0, top - 0.3, 0), V(0.1, top + 0.42, 0), 0.055, woods[1]), part(ball(0.12), golds[1], 0.1, top + 0.46), part(torus(wide * 0.3, 0.05, 7, 18).rotateX(Math.PI / 2), golds[0], 0, top - 0.1));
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
  ...sackShape().map(g => put(g, [-0.36, 0, 0.1], [0, 0.3, 0], 1.05)), part(new THREE.LatheGeometry([[0, 0], [0.26, 0], [0.34, 0.36], [0.26, 0.74], [0, 0.74]].map(([x, y]) => new THREE.Vector2(x, y)), 16), woods[1], 0.36, 0, -0.16), ...[0.16, 0.56].map(y => part(torus(0.31, 0.03, 6, 20).rotateX(Math.PI / 2), golds[0], 0.36, y, -0.16)),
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
  const at = [part(new THREE.SphereGeometry(1, 10, 6).scale(0.24, 0.12, 0.07), color), part(new THREE.ExtrudeGeometry(new THREE.Shape([[0.18, 0], [0.38, 0.13], [0.33, 0], [0.38, -0.13]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.03, bevelEnabled: false }), color, 0, 0, -0.015), bare(part(new THREE.CircleGeometry(0.024, 10), plums[0], -0.14, 0.03, 0.072))];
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
/** Pulled ashore onto two round logs. Boards cover its floor, or grass would stand in it. */
const ASHORE = 0.16;
const rowboat = (up: number): Shape[] => [
  ...hull(1.35, 0.62, 0.5, [woods[1], woods[2], corals[1]]).map(g => put(g, [0, 0.3, 0], [0.04, 0, 0.03])), part(block(0.24, 0.07, 1.02, 0.02), woods[3], -0.35, 0.26), part(block(0.24, 0.07, 0.96, 0.02), woods[3], 0.45, 0.26),
  ...[-0.4, -0.2, 0, 0.2, 0.4].map((z, i) => part(block(2.2 * (1 - (Math.abs(z) / 0.6) ** 2) ** 0.45, 0.04, 0.19, 0.01), woods[i % 2 ? 1 : 2], 0, 0.13, z)),
  pole(V(-0.7, 0.3, 0.5), V(0.9, 0.52, -0.3), 0.035, woods[3]), put(part(block(0.34, 0.03, 0.15, 0.01), woods[2]), [1, 0.54, -0.35], [0, 0.45, 0.13]), part(ball(0.16, 0.8), golds[1], 0.05, 0.24, 0.1),
].map(g => put(g, [0, up, 0]));
const boat = (): Shape[] => [
  ...rowboat(ASHORE),
  ...[-0.62, 0.66].map(x => pole(V(x, 0.05, -0.74), V(x + 0.05, 0.05, 0.74), 0.09, woods[1])),
  pole(V(1.25, 0.35 + ASHORE, 0), V(1.5, 0.05, 0.3), 0.022, golds[0]),
];
/** On the water instead, without logs: its keel is under it and its floor above. */
const AFLOAT = 0.05;
const boatAfloat = (): Shape[] => rowboat(AFLOAT);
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
  part(lathe([[0, 0], [0.34, 0], [0.43, 0.4], [0.36, 0.78], [0.3, 0.78], [0.3, 0.66], [0, 0.66]]), woods[2]), ...[0.18, 0.6].map(y => part(torus(0.4, 0.03, 6, 22).rotateX(Math.PI / 2), golds[0], 0, y)),
  ...fish(-0.12, 0.84, 0.1, 0.9, teals[2], 1.2), ...fish(0.13, 0.86, 0.02, 0.9, pinks[2], 1.8), ...fish(0, 0.8, -0.14, 0.9, stones[3], 1.45),
];
const LAMP_AT = V(0.38, 1.36, 0.1);
const pierLamp = (): Shape[] => [pole(V(0, -0.1, 0), V(-0.04, 1.85, 0), 0.085, woods[1]), pole(V(-0.04, 1.72, 0), V(0.42, 1.8, 0.1), 0.05, woods[2]), pole(V(0.38, 1.78, 0.1), V(0.38, 1.58, 0.1), 0.02, golds[0]), part(new THREE.ConeGeometry(0.2, 0.17, 8), teals[1], 0.38, 1.58, 0.1), part(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 8), teals[1], 0.38, 1.2, 0.1), part(torus(0.11, 0.03, 6, 14).rotateX(Math.PI / 2), golds[1], -0.02, 0.8)];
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
  part(torus(0.26, 0.09, 8, 20), corals[2], 1.95, 1.45, 1.1), ...[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2; return part(torus(0.26, 0.095, 8, 6, 0.4).rotateZ(a - 0.2), stones[4], 1.95, 1.45, 1.1); }), put(part(torus(0.24, 0.06, 7, 14, Math.PI), stones[3]), [-2.1, 0.4, 1.2], [0, 0, Math.PI]), pole(V(-2.1, 0.15, 1.2), V(-2.1, 1, 1.2), 0.055, stones[3]),
];

// ---- the honey terraces (terraces.ts) ----
const petals = (x: number, y: number, z: number, r: number, color: number | undefined, many = 6): Shape[] => [...Array.from({ length: many }, (_, i) => { const a = i / many * Math.PI * 2; return part(new THREE.SphereGeometry(1, ...(r < 0.3 ? [6, 4] as const : [10, 6] as const)).scale(r * 0.5, r * 0.5, r * 0.2), color!, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62 * 0.8, z - Math.sin(a) * r * 0.3); }), part(ball(r * 0.36), golds[1], x, y, z + r * 0.16)];
/** A framed bed with flowers in two rows. */
const flowerBed = (): Shape[] => [
  part(block(1.56, 0.2, 1.05, 0.05), woods[0], 0, 0.06), ...[-0.54, 0.54].map(z => pole(V(-0.82, 0.13, z), V(0.82, 0.15, z), 0.075, woods[2])), ...[-0.8, 0.8].map(x => pole(V(x, 0.14, -0.54), V(x, 0.13, 0.54), 0.075, woods[3])),
  ...([[-0.52, -0.22, 0.55, 0], [0, -0.28, 0.68, 1], [0.5, -0.2, 0.56, 2], [-0.28, 0.2, 0.42, 3], [0.26, 0.22, 0.46, 0]] as const).flatMap(([x, z, tall, c]) => [pole(V(x, 0.12, z), V(x, 0.12 + tall, z), 0.03, leaves[1]), ...[-1, 1].map(s => put(part(leaf(0.3, 0.12, 0.3), leaves[s > 0 ? 1 : 2]), [x, 0.16, z], [0.6, s * 1.4, 0])), ...petals(x, 0.18 + tall, z + 0.02, 0.17, [pinks[2], corals[2], violets[2], golds[3]][c])]),
];
const flowerArch = (): Shape[] => [
  part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-1.7, 0, 0), V(-1.6, 1.5, 0), V(-0.9, 2.5, 0), V(0, 2.8, 0), V(0.9, 2.5, 0), V(1.6, 1.5, 0), V(1.7, 0, 0)]), 30, 0.13, 9), woods[1]), part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-1.86, 0, 0.1), V(-1.5, 0.9, 0.12), V(-1.66, 1.7, 0.1), V(-0.8, 2.4, 0.14), V(0, 2.94, 0.1), V(0.9, 2.42, 0.14), V(1.64, 1.6, 0.1), V(1.5, 0.8, 0.12), V(1.86, 0, 0.1)]), 40, 0.055, 7), leaves[1]),
  ...([[-1.62, 0.7, 0], [-1.6, 1.45, 1], [-1.2, 2.2, 2], [-0.5, 2.68, 0], [0.55, 2.7, 1], [1.2, 2.15, 3], [1.62, 1.35, 0], [1.6, 0.6, 2]] as const).flatMap(([x, y, c]) => petals(x, y, 0.2, 0.24, [pinks[2], golds[3], violets[2], corals[2]][c])),
  ...[-0.72, 0.72].map(x => put(part(leaf(0.55, 0.2, 0.3), leaves[2]), [x, 2.55, 0.1], [0.6, x > 0 ? 0.8 : -0.8, 0])), pole(V(0, 2.75, 0.05), V(0, 2.3, 0.05), 0.03, golds[0]), ...[0.3, 0.29, 0.23, 0.13].map((r, i) => part(torus(r * 0.8, 0.08, 8, 18).rotateX(Math.PI / 2), golds[1 + i % 2]!, 0, 1.88 + i * 0.12, 0.05)), part(ball(0.2, 1.2), golds[0], 0, 2.02, 0.05), bare(part(new THREE.CircleGeometry(0.07, 14), plums[0], 0, 1.96, 0.33)),
];
const honeySign = (): Shape[] => [pole(V(0, 0, 0), V(0.04, 1.2, 0), 0.07, woods[1]), part(block(1.1, 0.62, 0.1, 0.05), woods[3], 0, 1.18, 0.08), ...[[-0.24, 0], [0, 0.13], [0.24, 0], [0, -0.13]].map(([x, y]) => part(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 6).rotateX(Math.PI / 2), golds[x ? 1 : 2], x!, 1.18 + y!, 0.15))];
/** A screw press over a vat, with a comb in it and honey that runs into a bowl. */
const honeyPress = (): Shape[] => [
  part(lathe([[0, 0.16], [0.62, 0.16], [0.68, 0.72], [0.58, 0.72], [0.56, 0.62], [0, 0.62]], 20), woods[2]), ...[0.3, 0.58].map(y => part(torus(0.66, 0.035, 6, 26).rotateX(Math.PI / 2), golds[0], 0, y)), part(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 20), golds[1], 0, 0.66), part(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 6), golds[2], 0, 0.78),
  ...[-0.86, 0.86].map(x => pole(V(x, 0, 0), V(x, 1.95, 0), 0.1, woods[1])), pole(V(-1.02, 1.8, 0), V(1.02, 1.84, 0), 0.11, woods[3]), pole(V(0, 0.95, 0), V(0, 2.2, 0), 0.07, stones[3]), part(new THREE.CylinderGeometry(0.44, 0.44, 0.1, 16), woods[3], 0, 0.95), pole(V(-0.5, 2.16, 0.1), V(0.5, 2.2, -0.1), 0.05, woods[2]), ...[-0.5, 0.5].map(x => part(ball(0.09), corals[2], x, 2.18, -x * 0.2)),
  pole(V(0, 0.36, 0.62), V(0, 0.32, 0.86), 0.06, woods[1]), pole(V(0, 0.32, 0.86), V(0, 0.12, 0.88), 0.04, golds[2]), part(lathe([[0, 0], [0.2, 0], [0.28, 0.17], [0.22, 0.17], [0, 0.12]]), corals[1], 0, 0, 0.9), part(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 16), golds[2], 0, 0.15, 0.9),
];
/** A hollow tree full of combs, with honey that runs down it, under a round crown. */
const honeyTree = (): Shape[] => {
  const all: Shape[] = [part(lathe([[0, 0], [1.25, 0], [0.92, 0.4], [0.78, 1.2], [0.8, 2.2], [0.95, 2.9], [0, 2.9]], 14), woods[1])];
  for (const a of [0.7, 1.9, 3, 4.2, 5.4]) all.push(pole(V(Math.sin(a) * 0.7, 0.4, Math.cos(a) * 0.7), V(Math.sin(a) * 1.75, 0.02, Math.cos(a) * 1.75), 0.2, woods[1]));
  all.push(bare(part(new THREE.CircleGeometry(1, 24).scale(0.5, 0.78, 1), plums[0], 0, 1.42, 0.86)), part(torus(1, 0.1, 8, 28).scale(0.53, 0.82, 1), woods[3], 0, 1.42, 0.84));
  for (const [x, y] of [[-0.22, 1.8], [0.08, 1.95], [0.24, 1.7], [-0.02, 1.62], [-0.28, 1.46], [0.2, 1.38]] as const) all.push(part(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 6).rotateX(Math.PI / 2), golds[y > 1.65 ? 1 : 2], x, y, 0.88));
  for (const [x, top, low] of [[-0.16, 1.4, 0.45], [0.12, 1.3, 0.2], [0.32, 1.2, 0.62]] as const) all.push(pole(V(x, top, 0.94), V(x * 1.1, low, 1.02), 0.075, golds[2]), part(ball(0.12, 1.2), golds[2], x * 1.1, low, 1.02));
  all.push(part(ball(0.5, 0.18), golds[2], 0.12, 0.04, 1.3));
  for (const [x, y, z, r, c] of [[0, 3.7, -0.1, 1.5, 1], [-1.35, 3.25, 0.1, 1.05, 1], [1.4, 3.3, 0, 1.1, 1], [-0.7, 4.3, 0, 1.05, 2], [0.8, 4.35, -0.1, 1, 2], [0, 3.2, 0.75, 0.85, 2]] as const) all.push(part(new THREE.IcosahedronGeometry(r, 2).scale(1, 0.78, 1), leaves[c], x, y, z));
  for (const [x, y, z, c] of [[-1.4, 3.6, 0.95, 0], [-0.5, 3.6, 1.4, 1], [0.5, 4.2, 1.1, 0], [1.5, 3.7, 0.95, 1], [-0.7, 4.75, 0.85, 1], [0.2, 3.1, 1.6, 0], [1, 4.9, 0.6, 0]] as const) all.push(...petals(x, y, z, 0.23, c ? golds[3] : pinks[2]));
  for (const [x, y] of [[-1.5, 2.45], [1.62, 2.5]] as const) all.push(pole(V(x, y + 0.6, 0.35), V(x, y + 0.1, 0.35), 0.03, golds[0]), ...[0.2, 0.27, 0.22, 0.12].map((r, i) => part(torus(r, 0.085, 8, 18).rotateX(Math.PI / 2), golds[1 + i % 2]!, x, y - 0.32 + i * 0.13, 0.35)), part(ball(0.2, 1.2), golds[0], x, y - 0.12, 0.35));
  return all;
};

// ---- the bramble den (den.ts): nothing here is built, only gathered, scratched and slept in. ----
/** A tree that fell long ago, with its roots in the air, bleached by the sun, and marks of claws all over it. */
const deadWood = (): Shape[] => {
  const limb = (points: readonly THREE.Vector3[], thick: number, color: number) => { const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...points]), 18, 1, 9), at = tube.getAttribute('position'), curve = new THREE.CatmullRomCurve3([...points]), p = V(0, 0, 0); for (let i = 0; i <= 18; i++) { const m = curve.getPointAt(i / 18); for (let k = 0; k <= 9; k++) { const n = i * 10 + k; p.fromBufferAttribute(at, n).sub(m).multiplyScalar(thick * (1 - 0.72 * i / 18) * (1 + 0.1 * Math.sin(k * 2.1 + i * 0.6))).add(m); at.setXYZ(n, p.x, p.y, p.z); } } tube.computeVertexNormals(); return part(tube, color); };
  return [
    limb([V(-1.1, 0.34, 0), V(-0.3, 0.3, 0.06), V(0.6, 0.36, -0.05), V(1.7, 0.5, 0.1)], 0.36, stones[3]), limb([V(0.3, 0.42, 0), V(0.62, 0.85, -0.25), V(0.7, 1.4, -0.4)], 0.17, stones[3]), limb([V(0.9, 0.46, 0), V(1.3, 0.62, 0.4), V(1.75, 0.5, 0.75)], 0.13, stones[2]),
    ...[0.3, 1.4, 2.4, 3.5, 4.6, 5.6].map((a, i) => limb([V(-1.05, 0.36, 0), V(-1.35, 0.36 + Math.cos(a) * 0.32, Math.sin(a) * 0.32), V(-1.5 - i % 2 * 0.12, Math.max(0.03, 0.36 + Math.cos(a) * 0.82), Math.sin(a) * 0.78)], 0.13, stones[2 + i % 2]!)),
    ...[-0.5, 0.1].flatMap(x => [0, 1, 2].map(i => bare(put(part(block(0.04, 0.36, 0.02, 0.01), woods[1]), [x + i * 0.11, 0.42, 0.33], [-0.2, 0, 0.4])))), part(ball(0.26, 0.3), leaves[1], -0.75, 0.62, 0.02),
  ];
};
/** A dead trunk, taller than a person, that cubs sharpen their claws on: bark in strips, and three pale gashes on the side toward the camera. */
const clawTree = (): Shape[] => {
  const wide = (y: number) => 0.44 - 0.1 * y / 2.3, lean = (y: number) => 0.06 * y, all: Shape[] = [
    part(new THREE.LatheGeometry([[0, 0], [0.62, 0], [0.5, 0.18], [0.43, 0.5], [0.38, 1.3], [0.34, 2.1], [0.26, 2.18], [0, 2.02]].map(([x, y]) => new THREE.Vector2(x, y)), 14), woods[1]),
    // Strips of bark, darker and lighter in turn.
    ...Array.from({ length: 11 }, (_, k) => { const a = 1.25 + k * 0.42, low = 0.35 + 0.5 * ((k * 5) % 7) / 7, long = 0.6 + 0.55 * ((k * 3) % 5) / 5, at = (y: number) => V(Math.sin(a + y * 0.06) * (wide(y) - 0.01), y, Math.cos(a + y * 0.06) * (wide(y) - 0.01)); return bare(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(low), at(low + long / 2), at(Math.min(2.05, low + long))]), 6, 0.05, 5), k % 2 ? woods[0] : woods[2])); }),
    // Broken off, in splinters of its light wood.
    ...[0, 1, 2, 3, 4, 5, 6].map(k => { const a = k * 0.9, tall = 0.3 + 0.24 * ((k * 3) % 4) / 3; return put(part(new THREE.ConeGeometry(0.11, tall, 5), k % 2 ? woods[2] : woods[3]), [Math.sin(a) * 0.23, 2.12 + tall / 2, Math.cos(a) * 0.23], [0.1 * Math.cos(a), 0, -0.1 * Math.sin(a)]); }),
    pole(V(0.3, 1.5, 0), V(0.82, 1.95, 0.08), 0.085, woods[1]), pole(V(0.78, 1.9, 0.08), V(1.02, 2.3, 0.02), 0.05, woods[1]),
    ...[0.9, 2.5, 4.1, 5.5].map((a, k) => put(part(new THREE.ConeGeometry(0.17, 0.8, 7).rotateX(Math.PI / 2), woods[1]), [Math.sin(a) * 0.62, 0.08, Math.cos(a) * 0.62], [0.12, a, 0], [1, 0.7 + 0.1 * k, 1])),
  ];
  // Two sets of claws, one higher than the other. Each gash is light wood with a darker one below it, as a cut has.
  for (const [low, a0, long] of [[1.02, 0.05, 0.86], [0.42, 0.62, 0.56]] as const) for (const k of [-1, 0, 1]) {
    const a = a0 + k * 0.3, at = (y: number, out: number) => { const b = a + (y - low) * 0.2; return V(Math.sin(b) * (wide(y) + out), y, Math.cos(b) * (wide(y) + out)); };
    for (const [out, thick, color] of [[-0.02, 0.07, woods[0]], [0.005, 0.045, golds[2]]] as const) { const way = new THREE.CatmullRomCurve3([at(low - Math.abs(k) * 0.06, out - 0.03), at(low + long * 0.3, out), at(low + long * 0.7, out), at(low + long, out - 0.03)]); all.push(bare(part(new THREE.TubeGeometry(way, 8, thick, 5), color))); }
  }
  for (const g of all) { const p = g.getAttribute('position'); for (let n = 0; n < p.count; n++) p.setX(n, p.getX(n) + lean(p.getY(n))); g.scale(1.15, 1.15, 1.15); }
  return all;
};
/** Where a few cubs sleep: a low mound with a dark hole toward the camera, trodden earth in front of it, and dry grass on top. */
const burrow = (): Shape[] => [
  put(part(ball(1.15, 0.72), 0x9a8259), [0, 0.02, -0.25]), put(part(ball(0.98, 0.72), golds[0]), [0.05, 0.17, -0.42]),
  bare(put(part(new THREE.CircleGeometry(0.5, 24).scale(1.1, 0.88, 1), plums[0]), [0, 0.34, 0.88], [-0.5, 0, 0])), bare(part(new THREE.CircleGeometry(0.85, 24).rotateX(-Math.PI / 2).scale(1, 1, 0.6), 0x8a7350, 0, 0.03, 1.25)),
  ...[[-0.78, 0.2, 0.72, 0.26, 2], [0.8, 0.18, 0.7, 0.3, 5], [-0.46, 0.74, 0.56, 0.2, 3], [0.5, 0.72, 0.56, 0.23, 7], [0.02, 0.86, 0.48, 0.26, 4]].map(([x, y, z, r, seed]) => part(boulder(r!, seed!), stones[2 + seed! % 2]!, x, y, z)),
  ...Array.from({ length: 16 }, (_, k) => { const a = k * 2.4, r = 0.75 * Math.sqrt(k / 16); return put(part(leaf(0.55 + 0.14 * (k % 3), 0.1, 0.2), [golds[1], golds[2], golds[0]][k % 3]!), [Math.sin(a) * r, 0.84 - r * 0.45, -0.5 + Math.cos(a) * r * 0.7], [0.2 + r * 0.6, a, 0]); }),
];
/** Two prints of a large cub, one a little ahead of the other, pressed into the earth. They lead toward +z. */
const pawPrints = (): Shape[] => [[-0.24, -0.5], [0.24, 0.42]].flatMap(([x, z]) => [[0, 0, 0.17, 1.15, 0.9], [-0.17, 0.2, 0.07, 1, 1.25], [-0.06, 0.28, 0.075, 1, 1.25], [0.07, 0.28, 0.075, 1, 1.25], [0.18, 0.19, 0.07, 1, 1.25]].map(([a, b, r, wide, deep]) => bare(part(new THREE.CircleGeometry(r!, 14).rotateX(-Math.PI / 2).scale(wide!, 1, deep!), 0x6b4f38, x! + a!, 0.035, z! + b!))));
/** Tall, dry grass that somebody could be lying in. */
const dryGrass = (): Shape[] => Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, r = 0.85 * Math.sqrt(i / 34), tall = 0.95 - 0.35 * (i % 4) / 3 - r * 0.2; return put(part(leaf(tall, 0.11, 0.16), [golds[2], golds[1], golds[3], leaves[3]][i % 4]!), [Math.sin(a) * r, 0, Math.cos(a) * r], [0.12 + r * 0.42, a, 0.08 * Math.sin(i * 1.3)]); });
/** What animals carry home because it shines, in a hollow between stones. */
export const hoard = (bared: boolean): Shape[] => [
  ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2 + 0.2, front = Math.cos(a) > 0.5; return part(boulder((front ? 0.17 : 0.3) + i % 3 * 0.03, i + 2), stones[1 + i % 3]!, Math.sin(a) * 0.56, front ? 0.04 : 0.12, Math.cos(a) * 0.5); }),
  part(ball(0.46, 0.22), golds[bared ? 0 : 1], 0, 0.02), ...Array.from({ length: 9 }, (_, i) => { const a = i * 0.7; return put(part(leaf(0.4, 0.09, 0.2), golds[i % 2]!), [Math.sin(a) * 0.2, 0.06, Math.cos(a) * 0.2], [1.15, a, 0]); }),
  ...(bared ? [] : [...([[0, 0.2, 0, 0.17, golds[2]], [0.22, 0.15, 0.12, 0.13, corals[2]], [-0.2, 0.15, 0.14, 0.14, teals[2]], [0.06, 0.15, 0.27, 0.11, pinks[2]], [-0.08, 0.36, 0.02, 0.11, violets[2]], [0.16, 0.3, -0.04, 0.1, golds[3]]] as const).map(([x, y, z, r, color]) => part(new THREE.OctahedronGeometry(r, 1), color, x, y, z)), part(torus(0.13, 0.035, 7, 18).rotateX(1.1), golds[2], -0.26, 0.24, 0.02)]),
];
/** Where the family lives: a slab of rock over two others, with deep shade below it. */
const denMouth = (): Shape[] => {
  const rock = (r: number, seed: number, tone: number, at: readonly [number, number, number], size: readonly [number, number, number], turn: readonly [number, number, number] = [0, 0, 0]) => put(part(boulder(r, seed), stones[tone]!), at, turn, size);
  const all = [
    rock(1.35, 2, 2, [-2.15, 0.7, 0], [0.95, 1.25, 1]), rock(1.3, 5, 1, [2.2, 0.65, 0], [0.95, 1.3, 1]), rock(1.7, 7, 2, [0, 1.3, -1.2], [1.5, 1.1, 0.8]), rock(1.55, 8, 3, [0.1, 2.75, 0.05], [1.95, 0.42, 1.1], [0.1, 0.1, 0.07]), rock(1.1, 4, 3, [-0.7, 3.05, -0.4], [1.3, 0.5, 0.9], [0, 0.6, -0.08]),
    rock(0.62, 3, 3, [-2.05, 0.25, 1.25], [1, 0.8, 0.9]), rock(0.5, 6, 2, [2, 0.2, 1.3], [1.1, 0.8, 0.9]), rock(0.34, 9, 1, [1.65, 0.1, 1.7], [1, 0.8, 1]),
    bare(part(new THREE.CircleGeometry(1, 26).scale(1.5, 1.6, 1), plums[0], 0, 0.5, 1)), bare(part(new THREE.CircleGeometry(1, 26).rotateX(-Math.PI / 2).scale(1.45, 1, 0.8), plums[0], 0, 0.03, 1.1)),
    ...([[-1.5, 2.95, 0.55, 0.62], [0.9, 3.05, 0.35, 0.7], [-2.5, 1.95, 0.1, 0.5], [2.45, 1.95, 0.1, 0.55]] as const).map(([x, y, z, r], i) => part(ball(r, 0.24), leaves[1 + i % 2]!, x, y, z)),
    ...[-2.2, -1.2, 1.7, 2.5].flatMap((x, k) => [0, 1, 2, 3].map(i => put(part(leaf(0.6, 0.1, 0.16), golds[1 + i % 3]!), [x + i * 0.1, 0, 1.75 - Math.abs(x) * 0.12], [0.3, i * 1.6 + k, 0]))),
  ];
  for (const g of all) g.scale(1.3, 1.3, 1.3);
  return all;
};
/** A way up that many paws have trodden: earth that slid down between tumbled stones, wider the further down, in the color of the paths. */
const ramp = (): Shape[] => {
  const EARTH = [0x7d6a4c, 0x9a8259, 0xa58c61, 0xb99d6e] as const, down = LONG + 0.5;
  /** A tongue of earth from the top to `to`, whose edges wander. */
  const tongue = (top: number, low: number, to: number, seed: number) => { const left: THREE.Vector2[] = [], right: THREE.Vector2[] = []; for (let i = 0; i <= 7; i++) { const t = i / 7, z = -0.25 + (to + 0.25) * t, wide = top + (low - top) * t * t, rough = 0.13 * Math.sin(i * 2.3 + seed); left.push(new THREE.Vector2(-wide - rough, -z)); right.unshift(new THREE.Vector2(wide + 0.13 * Math.sin(i * 1.9 + seed * 2), -z)); } return new THREE.ShapeGeometry(new THREE.Shape(new THREE.SplineCurve([...left, new THREE.Vector2(0, -to - 0.22), ...right, left[0]!]).getPoints(60))).rotateX(-Math.PI / 2); };
  return [
    bare(part(tongue(1.95, 2.3, down, 1), EARTH[0], 0, 0.02)), bare(part(tongue(1.6, 1.95, down - 0.12, 3), EARTH[2], 0, 0.04)),
    // Where paws have worn it down furthest, and grass that holds on between.
    bare(part(tongue(0.85, 1.15, down - 0.2, 5), EARTH[3], 0.1, 0.05)),
    ...([[-1.25, 0.5, 0.5, 0.7], [1.3, 1.3, 0.55, 0.9], [-1.35, 1.9, 0.6, 0.8], [1.45, 2.5, 0.5, 0.5], [0.15, 1.25, 0.3, 0.4]] as const).flatMap(([x, z, wide, deep], i) => [bare(part(slab(wide, deep, 0.012, i + 3, 13), leaves[1 + i % 2]!, x, 0.055, z)), ...[0, 1, 2].map(k => put(part(leaf(0.34, 0.08, 0.2), leaves[2]), [x + (k - 1) * 0.13, 0.05, z + 0.1 * (k % 2)], [0.25, k * 2 + i, 0]))]),
    ...[0.3, 0.85, 1.42, 1.98].flatMap((z, i) => { const x = (i % 2 ? 0.3 : -0.26) + 0.1 * Math.sin(i * 2); return [[0, 0.06, 0.08], [-0.09, -0.05, 0.036], [0, -0.085, 0.04], [0.09, -0.05, 0.036]].map(([a, b, r]) => bare(part(new THREE.CircleGeometry(r!, 12).rotateX(-Math.PI / 2), EARTH[0], x + a!, 0.08, z + b!))); }),
    ...[-1, 1].flatMap(s => ([[1.85, 0.1, 0.34, 1], [2.02, 0.75, 0.42, 4], [1.9, 1.4, 0.3, 6], [2.2, 2, 0.46, 2], [2, 2.75, 0.24, 5]] as const).map(([x, z, r, seed]) => part(boulder(r, seed + (s > 0 ? 3 : 0)), stones[2 + seed % 2]!, s * x, r * 0.35, z))),
    ...([[-0.95, 1.2, 0.15], [1.05, 0.62, 0.12], [0.75, 2.4, 0.17], [-0.6, 2.62, 0.1]] as const).map(([x, z, r], i) => part(boulder(r, i + 2), stones[2 + i % 2]!, x, 0.05, z)),
    ...[-1, 1].flatMap(s => [0.45, 1.15, 1.8, 2.5].flatMap((z, i) => [0, 1, 2, 3].map(k => put(part(leaf(0.46, 0.09, 0.2), k % 3 ? leaves[2] : golds[2]), [s * (1.58 + i * 0.07) + k * 0.06, 0.02, z], [0.3, k * 1.6 + i, 0])))),
  ];
};

// ---- the mushroom court (court.ts): what small mushrooms call a palace. ----
const domed = (x: number, y: number, z: number, r: number, stem: number, color: number, spots = true): Shape[] => [
  part(lathe([[0, 0], [r * 0.42, 0], [r * 0.3, stem * 0.5], [r * 0.34, stem], [0, stem]], r < 0.36 ? 8 : 14), stones[4], x, y, z), part(new THREE.CylinderGeometry(r * 0.98, r * 0.5, r * 0.12, r < 0.36 ? 12 : 24), pinks[3], x, y + stem, z), part(new THREE.SphereGeometry(r, r < 0.36 ? 12 : 24, r < 0.36 ? 6 : 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.68, 1), color, x, y + stem + r * 0.04, z),
  ...(spots ? ([[0.1, 0.55], [1, 0.3], [5.4, 0.36], [0.6, 0.8], [5.9, 0.7]] as const).map(([a, up]) => { const out = Math.cos(Math.asin(up)) * r; return bare(part((r < 0.36 ? new THREE.SphereGeometry(r * 0.13, 7, 5).scale(1, 0.7, 1) : ball(r * 0.13, 0.7)), golds[3], x + Math.sin(a) * out, y + stem + up * r * 0.7, z + Math.cos(a) * out)); }) : []),
];
/** A tall one for the ring around a camp, which people see from every side: spots of three sizes lie all around its cap, close together at the top, and a torn skirt hangs on its stem. */
const ringCap = (r: number, stem: number, color: number): Shape[] => [
  ...domed(0, 0, 0, r, stem, color, false),
  part(lathe([[r * 0.33, 0.2 * r], [r * 0.4, 0.1 * r], [r * 0.56, -0.06 * r], [r * 0.5, -0.04 * r], [r * 0.32, 0.08 * r]], 14), pinks[3], 0, stem - r * 0.34),
  ...Array.from({ length: 17 }, (_, i) => {
    const a = i * 2.4 + 0.4, up = 0.97 - 0.85 * ((i + 0.3) / 17) ** 0.8, out = Math.sqrt(1 - up * up), size = r * [0.19, 0.1, 0.145][i % 3]!, lean = new THREE.Vector3(Math.sin(a) * out, up / 0.68, Math.cos(a) * out).normalize();
    const spot = new THREE.SphereGeometry(size, 12, 6).scale(1, 0.3, 0.86).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), lean));
    return bare(part(spot, golds[3], Math.sin(a) * out * r, stem + r * 0.04 + up * r * 0.68, Math.cos(a) * out * r));
  }),
];
/** Two old mushrooms that lean together over the way in, with a rope of flags between them. */
const capGate = (): Shape[] => [...domed(-2.25, 0, 0, 1.45, 2.3, corals[2]).map(g => put(g, [0, 0, 0], [0, 0, -0.07])), ...domed(2.25, 0, 0, 1.35, 2.1, violets[2]).map(g => put(g, [0, 0, 0], [0, 0, 0.07])), ...domed(-3, 0, 0.7, 0.5, 0.5, violets[2]), ...domed(3, 0, 0.6, 0.55, 0.6, corals[2]), ...flags(V(-1.7, 1.75, 0.4), V(1.7, 1.75, 0.4), 0.2, 9)];
/** A bent stalk with a deep bell of a cap that glows from within, drops of light at its rim, and young ones at its foot. */
const capLamp = (): Shape[] => {
  const stalk = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.12, 0, 0), V(-0.24, 0.55, 0), V(-0.12, 1.15, 0.02), V(0.16, 1.5, 0.06)]), 16, 0.085, 9), tilt = 0.24;
  const cap = [part(lathe([[0, 0.16], [0.36, 0.06], [0.46, -0.1], [0.56, -0.13], [0.52, -0.08], [0.42, 0.16], [0.3, 0.38], [0.13, 0.5], [0, 0.52]], 22), violets[2]), ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2 + 0.3, up = i % 2; return bare(part(ball(up ? 0.07 : 0.05, 0.8), pinks[3], Math.sin(a) * (up ? 0.3 : 0.44), up ? 0.37 : 0.13, Math.cos(a) * (up ? 0.3 : 0.44))); }), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2; return fine(pole(V(Math.sin(a) * 0.53, -0.1, Math.cos(a) * 0.53), V(Math.sin(a) * 0.53, -0.24 - 0.06 * (i % 2), Math.cos(a) * 0.53), 0.012, stones[4])); })];
  return [part(stalk, stones[4]), part(torus(0.12, 0.035, 7, 14).rotateX(Math.PI / 2), pinks[3], -0.13, 1.12, 0.02), ...cap.map(g => put(g, [0.18, 1.56, 0.06], [0, 0, -tilt])), ...domed(-0.42, 0, 0.18, 0.2, 0.3, violets[2], false), ...domed(0.2, 0, 0.3, 0.15, 0.2, pinks[2], false), part(boulder(0.17, 3), stones[2], 0.12, 0.02, -0.08)];
};
const capLight = (): Shape[] => [put(part(lathe([[0, 0], [0.38, 0], [0.3, 0.1], [0, 0.18]], 18), golds[2]), [0.17, 1.47, 0.06], [0, 0, -0.24]), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2, x = Math.sin(a) * 0.53; return part(ball(0.055, 1.3), golds[3], 0.18 + x * 0.97, 1.56 - 0.31 - 0.06 * (i % 2) - x * 0.24, 0.06 + Math.cos(a) * 0.53); })];
/** The dance floor: a ring of toadstools as it grew, with stones and tufts between them, and a flower in the middle that opened for the dance. */
const danceRing = (): Shape[] => {
  const petal = (r: number, wide: number, up: number, color: number, a: number) => { const g = new THREE.SphereGeometry(1, 16, 10).scale(wide, 0.09, r / 2), at = g.getAttribute('position'); for (let i = 0; i < at.count; i++) { const t = (at.getZ(i) + r / 2) / r, x = at.getX(i); at.setY(i, at.getY(i) + up * t * t + 0.5 * x * x); } g.computeVertexNormals(); return put(part(g, color), [Math.sin(a) * (r / 2 + 0.24), 0.14, Math.cos(a) * (r / 2 + 0.24)], [0, a, 0]); };
  return [
    ...Array.from({ length: 30 }, (_, i) => { const a = i / 30 * Math.PI * 2 + 0.06 * Math.sin(i * 5.1), r = 5.7 + 0.35 * Math.sin(i * 2.3), x = Math.sin(a) * r, z = Math.cos(a) * r, big = 0.17 + 0.12 * Math.abs(Math.sin(i * 1.7)); if (i % 15 === 0) return []; return i % 4 === 1 ? [part(boulder(big * 1.1, i % 6 + 1), stones[2 + i % 3]!, x, 0.05, z)] : i % 7 === 3 ? [0, 1.3, 2.6, 4].map(b => put(part(leaf(0.42, 0.13, 0.4), violets[1]), [x, 0, z], [0.6, b * 1.5, 0])) : [...domed(x, 0, z, big, big * 1.3, [corals[2], violets[2], pinks[2]][i % 3]!, big > 0.22), ...(i % 5 === 0 ? domed(x + 0.3, 0, z + 0.16, big * 0.6, big * 0.7, pinks[2], false) : [])]; }).flat(),
    ...Array.from({ length: 7 }, (_, i) => petal(1.75, 0.52, 0.2, i % 2 ? pinks[1] : pinks[2], i / 7 * Math.PI * 2)), ...Array.from({ length: 6 }, (_, i) => petal(1.15, 0.4, 0.42, i % 2 ? pinks[2] : pinks[3], (i + 0.5) / 6 * Math.PI * 2)), part(ball(0.36, 0.6), golds[1], 0, 0.24), ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, r = 0.32 * Math.sqrt(i / 9); return part(ball(0.06), golds[3], Math.sin(a) * r, 0.44 - r * 0.25, Math.cos(a) * r); }),
    ...[0.5, 2.7, 4.4].map(a => put(part(leaf(1.5, 0.6, 0.15), leaves[1]), [Math.sin(a) * 1.1, 0.05, Math.cos(a) * 1.1], [1.45, a, 0])),
    // Petals that fell while they danced.
    ...Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, r = 2.4 + 2.5 * ((i * 0.618) % 1); return put(part(new THREE.SphereGeometry(1, 10, 6).scale(0.13, 0.03, 0.22), i % 3 ? pinks[2] : golds[2]), [Math.sin(a) * r, 0.04, Math.cos(a) * r], [0.1, i * 1.3, 0.1]); }),
  ];
};
const feastTable = (): Shape[] => [
  part(lathe([[0, 0], [0.4, 0], [0.26, 0.34], [0.36, 0.62], [0, 0.62]], 14), stones[4]), part(new THREE.CylinderGeometry(1.02, 0.7, 0.16, 28), corals[1], 0, 0.7), part(new THREE.CylinderGeometry(0.98, 1.02, 0.05, 28), corals[3], 0, 0.8), ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return bare(part(new THREE.CircleGeometry(0.09, 12).rotateX(-Math.PI / 2), golds[3], Math.sin(a) * 0.84, 0.83, Math.cos(a) * 0.84)); }),
  // A cake in two storeys, cups and a jug.
  part(new THREE.CylinderGeometry(0.36, 0.38, 0.2, 20), pinks[3], 0, 0.93, -0.1), part(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 20), violets[2], 0, 1.05, -0.1), part(new THREE.CylinderGeometry(0.22, 0.23, 0.18, 18), pinks[3], 0, 1.16, -0.1), part(new THREE.CylinderGeometry(0.23, 0.23, 0.05, 18), violets[2], 0, 1.26, -0.1), part(ball(0.09), corals[2], 0, 1.36, -0.1),
  ...[[-0.6, 0.35], [0.1, 0.62], [0.66, 0.2]].map(([x, z], i) => part(lathe([[0, 0], [0.08, 0], [0.11, 0.17], [0.08, 0.17], [0, 0.1]]), i % 2 ? teals[2] : golds[1], x!, 0.82, z!)), part(lathe([[0, 0], [0.13, 0], [0.19, 0.17], [0.1, 0.32], [0.14, 0.4], [0, 0.36]]), teals[1], -0.62, 0.82, -0.2),
];
const petalThrone = (): Shape[] => [
  part(new THREE.CylinderGeometry(1.15, 1.25, 0.18, 24), pinks[3], 0, 0.09), ...domed(0, 0.16, 0, 0.7, 0.34, violets[2], false), ...[-0.86, -0.43, 0, 0.43, 0.86].map((lean, i) => put(part(new THREE.SphereGeometry(1, 16, 10).scale(0.42, 1.15, 0.13), i % 2 ? pinks[2] : violets[2], 0, 1.05), [0, 0.7 - Math.abs(lean) * 0.2, -0.42 - Math.abs(lean) * 0.05], [-0.12, 0, -lean])),
  part(ball(0.62, 0.22), corals[2], 0, 1.04, 0.06), part(torus(0.24, 0.05, 7, 20), golds[1], 0, 2.05, -0.2), part(ball(0.12), golds[2], 0, 2.05, -0.18), ...[-1, 1].flatMap(s => domed(s * 1.2, 0, 0.35, 0.36, 0.5, corals[2])),
];

// ---- stairs up a step in the land. Their front looks down the slope, and each step casts its shade on the one below, so that people see how it climbs. ----
const LONG = 2.45, HALF = 1.86, FLOWERS = [pinks[2], corals[2], violets[2], golds[3]] as const;
/** A flat piece with a wavy edge, lying on the ground: worn stones, moss and bare earth. */
function slab(wide: number, deep: number, tall: number, seed: number, corners = 9): Shape {
  const at = Array.from({ length: corners }, (_, i) => { const a = i / corners * Math.PI * 2, r = 0.86 + 0.2 * Math.abs(Math.sin(i * 2.7 + seed * 1.9)), box = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.7; return new THREE.Vector2(Math.cos(a) * r * wide / 2 / box, Math.sin(a) * r * deep / 2 / box); });
  return new THREE.ExtrudeGeometry(new THREE.Shape(new THREE.SplineCurve([...at, at[0]!]).getPoints(corners * 3)), { depth: tall, bevelEnabled: false }).rotateX(-Math.PI / 2);
}
const shade = (z: number, wide: number, deep = 0.17) => bare(part(new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2), woods[0], 0, 0.034, z));
const earth = (color: number, wide = HALF * 2) => bare(part(slab(wide, LONG + 0.25, 0.02, 4, 13), color, 0, 0.005, LONG / 2));
/** Rocks piled up as high as the step, at both sides of the stairs, where the rock face stops. */
const PILES = [[2.72, 0.42, 3.2, 0.68, 1], [2.82, 1.2, 3.1, 0.6, 4], [2.68, 1.95, 3, 0.48, 2], [2.2, 0.14, 3.2, 0.24, 6], [3.35, 0.18, 3.5, 0.32, 3]] as const, HIGH_PILES = [[2.86, 0.55, 5.1, 0.84, 1], [3, 1.6, 5, 0.76, 4], [2.8, 2.6, 4.9, 0.66, 2], [2.72, 3.4, 4.8, 0.5, 5], [2.25, 0.16, 5.1, 0.28, 6], [3.6, 0.22, 5.4, 0.42, 3]] as const;
const DOCK_PILES = [[2.62, 0.4, 2.1, 0.62, 1], [2.7, 1.15, 1.9, 0.54, 4], [2.6, 1.8, 1.7, 0.42, 2], [3.3, 0.16, 2.2, 0.34, 6]] as const;
/** dock: the side, -1 or 1, where a boardwalk comes in at the foot, which stays free of rocks. */
const besideStairs = (moss: number, high = false, dock = 0): Shape[] => [-1, 1].flatMap(s => (s === dock ? DOCK_PILES : high ? HIGH_PILES : PILES).flatMap(([x, y, z, r, seed], i) => [put(part(boulder(r, seed + (s > 0 ? 7 : 0)), stones[i === 1 ? 3 : 2 + (i + (s > 0 ? 1 : 0)) % 2]!), [s * x, y, z], [0, seed * s, 0], [1.08, 0.86, 0.9]), ...(i < 3 ? [put(bare(part(slab(r * 1.1, r * 0.8, 0.05, seed), moss)), [s * x - 0.05, y + r * 0.8, z], [0.1, seed, 0])] : [])]));
/** How wide each step is: a little wider the further down, so that it seems to come closer. */
const wideAt = (k: number, many: number) => (HALF - 0.42 + 0.5 * k / (many - 1)) * 2;
/** What people tread on: a deep, light top, its rounded edge, and the dark front below that. */
const tread = (k: number, many: number, top: number, bright: number): Shape[] => { const each = LONG / many, z = (k + 0.5) * each, wide = wideAt(k, many); return [
  part(slab(wide, each * 0.8, 0.1, k + 3, 11), top, 0, 0.03, z - each * 0.1), bare(part(slab(wide * 0.93, each * 0.42, 0.012, k + 5, 11), bright, 0, 0.13, z - each * 0.16)), shade(z + each * 0.36, wide * 0.97, each * 0.34),
]; };
/** Packed earth behind crooked logs, with a rope at both sides that comes down with them. */
const logStairs = (): Shape[] => [
  earth(woods[0], HALF * 2 - 0.3),
  ...[0, 1, 2, 3].flatMap(k => { const each = LONG / 4, z = (k + 0.5) * each, wide = wideAt(k, 4); return [
    ...tread(k, 4, woods[2], woods[3]), put(part(new THREE.CylinderGeometry(0.075, 0.085, wide + 0.1, 9).rotateZ(Math.PI / 2), woods[1]), [0, 0.11, z + each * 0.24], [0, 0.025 * (k % 2 ? 1 : -1), 0]),
    ...[-1, 1].map(s => pole(V(s * (wide / 2 - 0.25), 0, z + each * 0.38), V(s * (wide / 2 - 0.25), 0.26, z + each * 0.36), 0.05, woods[1])), ...(k % 2 ? [part(boulder(0.1, k + 2), stones[2], 0.6 - k * 0.3, 0.13, z - 0.1)] : []),
  ]; }),
  ...[-1, 1].flatMap(s => { const top = [0, 1.15, 2.35].map((z, i) => V(s * (HALF - 0.22 + i * 0.27), 0.78, z)); return [
    ...top.flatMap((t, i) => [pole(V(t.x, 0, t.z), V(t.x + s * 0.05, t.y + 0.1, t.z), 0.085, woods[2 - i % 2]!), part(new THREE.ConeGeometry(0.095, 0.16, 8), i === 2 ? corals[2] : golds[1], t.x + s * 0.05, t.y + 0.17, t.z), part(boulder(0.17, i + 4), stones[1 + i]!, t.x + s * 0.1, 0.03, t.z + 0.12)]),
    ...[0, 1].map(i => { const a = top[i]!, b = top[i + 1]!; return part(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).add(V(0, -0.34, 0)), b), 10, 0.032, 6), golds[0]); }),
  ]; }),
];
/** Up a high cliff: planks on two long beams, with a rail of rope and a light at both ends. */
const highStairs = (): Shape[] => {
  const long = 4.5, many = 9, each = long / many;
  return [
    part(slab(HALF * 2 - 0.1, long + 0.3, 0.02, 4, 13), woods[0], 0, 0.005, long / 2),
    ...[-1, 1].map(s => pole(V(s * 1.5, 0.05, -0.1), V(s * 1.56, 0.05, long + 0.1), 0.1, woods[1])),
    ...Array.from({ length: many }, (_, k) => { const z = (k + 0.42) * each, wide = 3.5 + 0.22 * Math.sin(k * 2.3), aside = 0.06 * Math.sin(k * 1.7); return [put(part(block(wide, 0.11, each * 0.6, 0.04), woods[2 + (k * 2) % 3 % 2]!), [aside, 0.16, z], [0, 0.025 * Math.sin(k * 3.1), 0]), shade(z + each * 0.44, wide - 0.1, 0.16), ...[-1, 1].map(s => part(ball(0.045), golds[0], aside + s * (wide / 2 - 0.22), 0.22, z))]; }).flat(),
    ...[-1, 1].flatMap(s => { const top = [0, 1.5, 3, 4.5].map((z, i) => V(s * (HALF + (i === 3 ? 0.16 : 0)), 0.9, z)); return [
      ...top.flatMap((t, i) => [pole(V(t.x, 0, t.z), V(t.x + s * 0.06, t.y + 0.1, t.z), 0.09, woods[1 + i % 2]!), i % 3 ? part(new THREE.ConeGeometry(0.1, 0.17, 8), corals[2], t.x + s * 0.06, t.y + 0.18, t.z) : lantern(t.x + s * 0.06, t.y + 0.26, t.z)].flat()),
      ...[0, 1, 2].map(i => { const a = top[i]!, b = top[i + 1]!; return part(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).add(V(0, -0.36, 0)), b), 10, 0.034, 6), golds[0]); }),
    ]; }),
  ];
};
/** A small light in a cage, as imps hang them everywhere. */
function lantern(x: number, y: number, z: number): Shape[] {
  return [bare(part(ball(0.12, 1.2), golds[2], x, y, z)), part(new THREE.CylinderGeometry(0.13, 0.14, 0.05, 10), woods[0], x, y - 0.15, z), part(new THREE.ConeGeometry(0.18, 0.14, 10), corals[1], x, y + 0.19, z), ...[0.4, 2.5, 4.6].map(a => pole(V(x + Math.sin(a) * 0.13, y - 0.14, z + Math.cos(a) * 0.13), V(x + Math.sin(a) * 0.13, y + 0.14, z + Math.cos(a) * 0.13), 0.016, woods[0]))];
}
/** A fire to rest at, with a kettle over it. view/world-fires.ts draws the flames. */
const restFire = (): Shape[] => [
  ...Array.from({ length: 11 }, (_, i) => { const a = i / 11 * Math.PI * 2; return part(boulder(0.17 + 0.03 * (i % 3), i % 7 + 2), stones[2 + i % 3]!, Math.sin(a) * 0.72, 0.06, Math.cos(a) * 0.72); }), bare(part(new THREE.CircleGeometry(0.62, 22).rotateX(-Math.PI / 2), woods[0], 0, 0.03)),
  ...[0.3, 1.35, 2.4].map(a => put(part(new THREE.CylinderGeometry(0.075, 0.085, 0.95, 9).rotateZ(Math.PI / 2), woods[1]), [0, 0.14, 0], [0, a, 0.1])),
  ...[-1, 1].map(s => pole(V(s * 0.85, 0, 0), V(s * 0.78, 1.35, 0), 0.06, woods[2])), pole(V(-0.92, 1.3, 0), V(0.92, 1.34, 0), 0.05, woods[3]), pole(V(0, 1.3, 0), V(0, 1.02, 0), 0.025, woods[0]),
  part(ball(0.24, 0.85), teals[1], 0, 0.86), part(new THREE.CylinderGeometry(0.13, 0.15, 0.06, 14), golds[1], 0, 1.05), pole(V(0.2, 0.86, 0), V(0.42, 1.02, 0), 0.045, teals[1]),
];
/** A tower of poles that leans on the cliff and rises above it, with a wheel, and a basket on a rope on its way up. */
const hoist = (): Shape[] => {
  const corner = (x: number, z: number, y: number) => V(x * (0.95 - y * 0.045), y, z * (0.7 - y * 0.03)), corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const, tall = 5;
  return [
    ...corners.flatMap(([x, z], i) => [pole(corner(x, z, 0), corner(x, z, tall), 0.11, woods[1 + i % 2]!), part(boulder(0.22, i + 2), stones[1 + i % 3]!, x * 0.98, 0.05, z * 0.78)]),
    ...[1.5, 3.1, 4.7].flatMap((y, k) => corners.map(([x, z], i) => { const [a, b] = corners[(i + 1) % 4]!; return pole(corner(x, z, y), corner(a, b, y + 0.06), 0.06, woods[2 + (i + k) % 2]!); })),
    ...[0, 1.6, 3.2].map((y, k) => pole(corner(k % 2 ? 1 : -1, 1, y + 0.1), corner(k % 2 ? -1 : 1, 1, y + 1.4), 0.05, woods[3])), ...[1.5, 4.7].flatMap(y => [-0.42, 0, 0.42].map((z, i) => part(block(1.62 - y * 0.05, 0.08, 0.36, 0.03), woods[2 + i % 2]!, 0, y + 0.1, z))),
    // The beam with its wheel, the rope and what is on its way up.
    pole(V(-0.5, 5.35, 0), V(1.75, 5.7, 0.35), 0.1, woods[1]), pole(V(-0.5, 4.7, 0), V(-0.5, 5.4, 0), 0.09, woods[2]), pole(V(0.6, 4.8, 0.1), V(0.6, 5.55, 0.18), 0.07, woods[2]),
    part(torus(0.3, 0.07, 8, 22), golds[0], 1.6, 5.35, 0.42), ...[0, 1, 2].map(i => put(part(block(0.56, 0.05, 0.05), woods[3]), [1.6, 5.35, 0.42], [0, 0, i * 1.05])), part(ball(0.08), golds[1], 1.6, 5.35, 0.48),
    pole(V(1.88, 5.35, 0.45), V(1.86, 3, 0.5), 0.026, golds[0]), pole(V(1.32, 5.35, 0.42), V(0.7, 1.7, 0.5), 0.026, golds[0]),
    ...[0.6, 2.7, 4.8].map(a => pole(V(1.86, 3, 0.5), V(1.86 + Math.sin(a) * 0.4, 2.5, 0.5 + Math.cos(a) * 0.4), 0.02, golds[0])), part(lathe([[0, 0], [0.34, 0], [0.46, 0.4], [0.5, 0.44], [0.4, 0.44], [0, 0.34]], 16), woods[3], 1.86, 2.08, 0.5), part(torus(0.42, 0.035, 6, 20).rotateX(Math.PI / 2), corals[1], 1.86, 2.32, 0.5),
    ...([[-0.14, 0.06, 0], [0.15, 0, 1], [0, -0.16, 2]] as const).map(([x, z, i]) => part(ball(0.17), [corals[2], golds[1], leaves[2]][i]!, 1.86 + x, 2.56, 0.5 + z)), ...lantern(-0.86, 3.5, 0.72),
  ];
};
/** A rope on the ground around the winch, between pegs with small flags. As wide as RING in rules/features/camp-grounds/ideas.ts. */
const windRing = (): Shape[] => {
  const wide = 4.6, pegs = 12, at = (i: number, r = wide) => { const a = (i + 0.5) / pegs * Math.PI * 2; return [Math.sin(a) * r, Math.cos(a) * r] as const; };
  return Array.from({ length: pegs }, (_, i) => {
    const [x, z] = at(i), [nx, nz] = at(i + 1), a = Math.atan2(x, z), mx = (x + nx) / 2 * 1.02, mz = (z + nz) / 2 * 1.02;
    const rope = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x, 0.42, z), V(mx, 0.2, mz), V(nx, 0.42, nz)]), 10, 0.035, 6);
    return [
      pole(V(x, 0, z), V(x * 1.01, 0.56, z * 1.01), 0.075, woods[1 + i % 2]!), part(ball(0.095), golds[1], x * 1.01, 0.58, z * 1.01), part(rope, golds[0]), part(boulder(0.13, i % 6 + 1), stones[2 + i % 3]!, x + Math.cos(a) * 0.17, 0.03, z - Math.sin(a) * 0.17),
      ...(i % 2 ? [] : [put(part(new THREE.ConeGeometry(0.12, 0.26, 3).rotateX(Math.PI).scale(1, 1, 0.25), i % 4 ? teals[2] : corals[2]), [mx, 0.13, mz], [0, Math.atan2(mx, mz), 0])]),
    ];
  }).flat();
};
/** The chest that they are after, so far out of the water: 0 not at all, 3 all of it. */
const pool = (step: 0 | 1 | 2 | 3): Shape[] => {
  const y = [-9, -0.42, 0, 0.62][step]!, tilt = [0, 0.16, -0.1, 0.05][step]!, whole = (g: Shape, x = 0, up = 0, z = 0) => { g.translate(x, up, z); return put(g, [0, y, 0], [0, 0.18, tilt]); };
  const wet = (r: number, color: number, up: number) => bare(part(new THREE.CircleGeometry(r, 30).rotateX(-Math.PI / 2), color, 0, up, 0));
  return [
    // The rim, of stones that don't match.
    ...Array.from({ length: 15 }, (_, i) => { const a = i / 15 * Math.PI * 2, big = 0.25 + 0.07 * Math.abs(Math.sin(i * 1.9)); return part(boulder(big, i % 6 + 1), stones[1 + i % 4]!, Math.sin(a) * 1.42, 0.08, Math.cos(a) * 1.42); }),
    ...[0.9, 3.3, 5.2].map(a => put(part(leaf(0.5, 0.2, 0.12), leaves[2]), [Math.sin(a) * 1.6, 0.1, Math.cos(a) * 1.6], [0.9, a, 0])),
    wet(1.34, teals[0], 0.1), wet(1.02, teals[1], 0.115), ...(step ? [bare(part(new THREE.RingGeometry(0.86, 0.95, 28).rotateX(-Math.PI / 2), teals[3], 0, 0.13, 0))] : [[-0.4, 0.2, 0.1], [0.3, -0.3, 0.07], [0.1, 0.45, 0.08]].map(([x, z, r]) => part(ball(r!), teals[3], x, 0.14, z))),
    ...(!step ? [] : [
      whole(part(block(1.24, 0.56, 0.78, 0.07), woods[2]), 0, 0.28), whole(part(new THREE.CylinderGeometry(0.4, 0.4, 1.26, 18, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.8, 1), corals[1]), 0, 0.56),
      ...[-0.44, 0.44].map(x => whole(part(block(0.13, 0.6, 0.84, 0.03), golds[1]), x, 0.28)), ...[-0.44, 0.44].map(x => whole(part(torus(0.4, 0.055, 6, 16, Math.PI).rotateY(Math.PI / 2).scale(1, 0.84, 1), golds[1]), x, 0.56)),
      whole(part(block(0.26, 0.28, 0.1, 0.04), golds[2]), 0, 0.5, 0.42), whole(part(ball(0.055), plums[0]), 0, 0.5, 0.48),
      // Water plants that came up with it, and the ropes it hangs on.
      ...[-0.3, 0.12, 0.5].map((x, i) => { const g = part(leaf(0.5, 0.14, 0.1), leaves[1 + i % 2]!); g.rotateX(2.5); return whole(g, x, 0.8 - i * 0.06, 0.34); }),
      ...[-0.44, 0.44].map(x => pole(V(x, y + 0.9, 0), V(0, 3.1, 0), 0.03, golds[0])),
    ]),
  ];
};
/** A long cloth with the imps' face, hung up in front of the rock. */
const cliffCloth = (): Shape[] => {
  const cloth = (wide: number, top: number, low: number, point: number, color: number, z: number) => { const g = new THREE.Shape([[-wide, top], [wide, top], [wide * 0.96, low], [wide * 0.5, low - point], [0, low], [-wide * 0.5, low - point], [-wide * 0.96, low]].map(([x, y]) => new THREE.Vector2(x, y))); return part(new THREE.ExtrudeGeometry(g, { depth: 0.03, bevelEnabled: false }), color, 0, 0, z); };
  return [
    pole(V(-0.92, 3.42, 0), V(0.92, 3.5, 0), 0.075, woods[1]), ...[-1, 1].flatMap(s => [part(ball(0.11), golds[1], s * 0.95, 3.46, 0), pole(V(s * 0.8, 0, -0.08), V(s * 0.8, 3.46, -0.08), 0.06, woods[2])]),
    cloth(0.74, 3.42, 1.05, 0.34, golds[1], -0.02), cloth(0.66, 3.42, 1.2, 0.32, corals[1], 0.02), cloth(0.64, 3.42, 3.1, 0, corals[2], 0.045),
    bare(part(new THREE.CircleGeometry(0.44, 24), golds[1], 0, 2.32, 0.075)), ...impFace(0, 2.32, 0.09, 0.62), ...[-1, 1].map(s => put(part(new THREE.ConeGeometry(0.09, 0.34, 8), stones[4]), [s * 0.34, 2.8, 0.08], [0, 0, -s * 0.5])),
  ];
};
/** A rope between crooked posts, along an edge where people could fall. */
const ropeRail = (): Shape[] => {
  const posts = [-1.2, 0, 1.2].map((x, i) => V(x + 0.05 * (i - 1), 0.72 + 0.06 * (i % 2), 0));
  return [...posts.flatMap((p, i) => [pole(V(p.x, 0, 0), V(p.x + 0.05 * (i - 1), p.y + 0.1, 0), 0.085, woods[1 + i % 2]!), part(torus(0.1, 0.03, 6, 12).rotateX(Math.PI / 2), golds[0], p.x, p.y, 0), part(boulder(0.15, i + 3), stones[1 + i]!, p.x + 0.1, 0.03, 0.1)]),
    ...[0, 1].map(i => { const a = posts[i]!, b = posts[i + 1]!; return part(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).add(V(0, -0.36, 0)), b), 10, 0.034, 6), golds[0]); })];
};
/** Three carved heads on top of each other, which says whose cliff this is. */
const totem = (): Shape[] => [
  ...[0.4, 2.2, 3.9, 5.3].map((a, i) => part(boulder(0.24, i + 2), stones[1 + i % 3]!, Math.sin(a) * 0.45, 0.06, Math.cos(a) * 0.45)),
  ...([[0.46, 0.5, woods[1]], [0.42, 1.36, woods[2]], [0.38, 2.14, woods[1]]] as const).flatMap(([r, y, color], i) => [part(new THREE.CylinderGeometry(r * 0.94, r, 0.82 - i * 0.04, 18), color, 0, y), part(torus(r, 0.05, 7, 24).rotateX(Math.PI / 2), [golds[1], corals[2], teals[2]][i]!, 0, y + 0.4),
    bare(part(new THREE.CylinderGeometry(r * 1.015, r * 1.03, 0.56, 18, 1, true, -0.75, 1.5), [corals[2], golds[2], teals[2]][i]!, 0, y)), ...impFace(0, y, r * 1.03, 0.72 - i * 0.05)]),
  ...[-1, 1].flatMap(s => [pole(V(s * 0.3, 2.35, 0), V(s * 0.72, 2.62, 0), 0.1, stones[4]), put(part(new THREE.ConeGeometry(0.1, 0.5, 9), stones[4]), [s * 0.8, 2.84, 0], [0, 0, -s * 0.15]), put(part(leaf(0.8, 0.3, 0.1), leaves[2]), [s * 0.4, 1.7, 0], [0, 0, -s * 1.2])]),
  ...[0, 1, 2].map(i => put(part(leaf(0.62, 0.22, 0.1), leaves[1 + i % 2]!), [0, 2.55, 0], [0.35, i * 2.1, 0])),
];
/** Old stones worn round by paws, each lying as it likes, with moss between them. */
const stoneStairs = (): Shape[] => [
  earth(stones[0]),
  ...[[[-0.95, 1.7], [0.92, 1.75]], [[-1.2, 1.15], [0.52, 2.2]], [[-0.62, 2.3], [1.22, 1.15]], [[-1.12, 1.4], [0.7, 2.05]], [[-0.8, 2], [1.06, 1.6]]].flatMap((row, k) => { const z = 0.2 + k * 0.5; return [shade(z + 0.26, HALF * 2 - 0.2, 0.16), ...row.map(([x, wide], i) => put(part(slab(wide!, 0.52, 0.12, k * 3 + i), stones[2 + (k + i) % 3]!), [x!, 0.03, z + 0.07 * (i ? 1 : -1) * (k % 2 ? 1 : -1)], [0, 0.07 * (k % 3 - 1), 0])), ...(k % 2 ? [put(bare(part(slab(0.55, 0.2, 0.03, k), leaves[1 + k % 2]!)), [k === 1 ? -1.3 : 1.1, 0.15, z - 0.08])] : [])]; }),
  ...[-1, 1].flatMap(s => [0.1, 0.95, 1.7, 2.4].map((z, i) => part(boulder(0.3 + 0.07 * ((i * 2 + s + 1) % 3), i + s + 5), stones[1 + (i + (s > 0 ? 1 : 0)) % 3]!, s * (HALF + 0.16 + 0.05 * (i % 2)), 0.1, z))), ...[[-2, 0.55], [2.05, 1.35], [-2.02, 2.05]].flatMap(([x, z], i) => [0, 1.4, 2.8].map(a => put(part(leaf(0.42, 0.15, 0.4), leaves[1 + i % 2]!), [x!, 0.1, z!], [0.7, a * 1.5 + i, 0]))),
];
/** Roots that grew across the slope, with dark earth and moss behind each and small mushrooms at its sides. */
const rootStairs = (): Shape[] => {
  const root = (points: readonly (readonly [number, number, number])[], thick: number, color: number) => { const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([x, y, z]) => V(x, y, z))), 22, thick, 8); return part(tube, color); };
  return [
    earth(plums[0], HALF * 2 - 0.3),
    ...[0, 1, 2, 3].flatMap(k => { const each = LONG / 4, z = (k + 0.74) * each, s = k % 2 ? 1 : -1, w = wideAt(k, 4) / 2 + 0.12; return [...tread(k, 4, violets[1], violets[2]), root([[-w, 0.02, z - 0.16 * s], [-w * 0.5, 0.14, z + 0.07 * s], [0, 0.1, z - 0.05 * s], [w * 0.5, 0.14, z + 0.06 * s], [w, 0.02, z - 0.14 * s]], 0.085, plums[2]), root([[s * 0.2, 0.12, z], [s * 0.7, 0.08, z + 0.2], [s * 1.2, 0.02, z + 0.22]], 0.045, plums[2])]; }),
    ...[-1, 1].flatMap(s => [root([[s * 1.8, 0.3, -0.35], [s * 2.1, 0.32, 0.5], [s * 1.95, 0.22, 1.4], [s * 2.15, 0.12, 2.2], [s * 2.5, 0, 2.7]], 0.17, plums[1]), ...domed(s * 2.05, 0.2, 0.75 + 0.3 * s, 0.24, 0.34, s > 0 ? corals[2] : violets[2]), ...domed(s * 2.2, 0.05, 1.75 - 0.2 * s, 0.18, 0.24, pinks[2], false)]),
  ];
};
/** Broad wooden steps with a row of comb let into each, and flowers at both sides. */
const combStairs = (): Shape[] => {
  const comb = (x: number, z: number, i: number) => [put(part(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 6), golds[i % 3 ? 1 : 2]!), [x, 0.15, z], [0, 0, 0], [1, 1, 0.8]), put(bare(part(new THREE.CylinderGeometry(0.13, 0.13, 0.01, 6), golds[i % 3 ? 0 : 1]!)), [x, 0.178, z], [0, 0, 0], [1, 1, 0.8])];
  return [
    earth(woods[0], HALF * 2 - 0.3),
    ...[0, 1, 2, 3].flatMap(k => { const each = LONG / 4, z = (k + 0.5) * each, many = 6 + k % 2; return [...tread(k, 4, woods[3], golds[3]), part(block(wideAt(k, 4), 0.1, 0.09, 0.03), golds[0], 0, 0.1, z + each * 0.26), ...Array.from({ length: many }, (_, i) => comb((i - (many - 1) / 2) * 0.42, z - 0.08, i * 2 + k)).flat()]; }),
    ...[-1, 1].flatMap(s => [0.1, 0.85, 1.6, 2.35].flatMap((z, i) => { const x = s * (HALF - 0.16 + z * 0.22), tall = 0.36 + 0.16 * (i % 2); return [part(boulder(0.2, i + 3), stones[2 + i % 2]!, x + s * 0.05, 0.03, z), pole(V(x, 0, z), V(x + s * 0.03, tall, z), 0.028, leaves[1]), ...petals(x + s * 0.03, tall + 0.08, z + 0.03, 0.17, FLOWERS[(i + (s > 0 ? 2 : 0)) % 4]), put(part(leaf(0.3, 0.13, 0.3), leaves[2]), [x, 0.04, z], [0.6, s * 1.3, 0])]; })),
  ];
};

// ---- what fills the place where a chief fights ----
/** A round mat of plaited straw and red cloth, with the face that imps paint on what is theirs, and a fringe. */
const warRug = (): Shape[] => {
  const ring = (r: number, y: number, color: number) => part(new THREE.CylinderGeometry(r, r + 0.03, 0.05, 40), color, 0, y);
  const mark = ([x, z, wide, deep]: readonly [number, number, number, number]) => bare(part(new THREE.CylinderGeometry(1, 1, 0.012, 20).scale(wide, 1, deep), plums[0], x, 0.123, z));
  return [ring(2.5, 0.02, woods[1]), ring(2.35, 0.035, golds[1]), ring(2.05, 0.05, corals[1]), ring(1.55, 0.065, corals[2]), ring(1.42, 0.075, golds[2]), ring(1.24, 0.09, corals[2]), ...Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2; return put(bare(part(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 3), golds[2])), [Math.sin(a) * 1.8, 0.077, Math.cos(a) * 1.8], [0, a, 0]); }),
    ...Array.from({ length: 34 }, (_, i) => { const a = i / 34 * Math.PI * 2; return put(part(new THREE.CylinderGeometry(0.035, 0.05, 0.24, 6).rotateX(Math.PI / 2), i % 2 ? golds[1] : woods[3]), [Math.sin(a) * 2.6, 0.04, Math.cos(a) * 2.6], [0, a, 0]); }), ...([[-0.42, -0.2, 0.2, 0.24], [0.42, -0.2, 0.2, 0.24], [0, 0.42, 0.5, 0.1]] as const).map(mark), ...[-0.3, 0.3].map(x => bare(part(new THREE.CylinderGeometry(0.09, 0.09, 0.014, 3), stones[4], x, 0.127, 0.52)))];
};
/** A big drum of hide on crossed legs, and a small one beside it. */
const drum = (): Shape[] => [
  ...[[-0.2, 0, 0, 0.52, 0.62], [0.55, 0, 0.34, 0.27, 0.4]].flatMap(([x, , z, r, tall], n) => [part(new THREE.CylinderGeometry(r!, r! * 0.72, tall!, 18), n ? teals[1] : corals[1], x!, tall! / 2 + 0.12, z!), part(new THREE.CylinderGeometry(r! * 1.05, r! * 1.05, 0.08, 20), woods[3], x!, tall! + 0.12, z!), bare(part(new THREE.CylinderGeometry(r! * 0.93, r! * 0.93, 0.02, 20), golds[3], x!, tall! + 0.17, z!)), part(torus(r! * 0.86, 0.035, 6, 22).rotateX(Math.PI / 2), golds[0], x!, tall! * 0.55, z!),
    ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2, b = a + 0.39; return fine(pole(V(x! + Math.sin(a) * r! * 1.02, tall! + 0.1, z! + Math.cos(a) * r! * 1.02), V(x! + Math.sin(b) * r! * 0.84, 0.2, z! + Math.cos(b) * r! * 0.84), 0.02, golds[2])); })]),
  ...[-0.7, 0.15].map(x => part(boulder(0.16, x > 0 ? 3 : 6), stones[2], x, 0.05, 0.28)), pole(V(-0.45, 0.84, 0.05), V(0.05, 0.95, 0.24), 0.03, woods[2]), part(ball(0.08), corals[2], 0.05, 0.95, 0.24),
];
/** Clubs, a spear and shields on a frame. */
const rack = (): Shape[] => [
  ...[-0.85, 0.85].flatMap(x => [pole(V(x, 0, 0.16), V(x, 1.2, 0), 0.07, woods[1]), pole(V(x, 0, -0.3), V(x, 1.1, 0), 0.05, woods[1])]), pole(V(-1, 1.05, 0), V(1, 1.1, 0), 0.06, woods[2]), pole(V(-0.95, 0.4, 0.12), V(0.95, 0.4, 0.12), 0.05, woods[2]),
  pole(V(-0.55, 0.08, 0.3), V(-0.5, 1.1, 0.1), 0.05, woods[3]), part(lathe([[0, 0], [0.1, 0], [0.19, 0.24], [0.16, 0.42], [0, 0.5]], 10), woods[2], -0.5, 1, 0.1), ...[0, 2, 4].map(a => put(part(new THREE.ConeGeometry(0.045, 0.14, 6), stones[4]), [-0.5 + Math.sin(a) * 0.2, 1.24, 0.1 + Math.cos(a) * 0.2], [Math.cos(a) * 1.4, 0, -Math.sin(a) * 1.4])),
  pole(V(0.66, 0.02, 0.34), V(0.6, 1.55, 0.08), 0.035, woods[3]), part(new THREE.ConeGeometry(0.1, 0.32, 5), stones[4], 0.6, 1.68, 0.07), part(torus(0.06, 0.03, 6, 10).rotateX(Math.PI / 2), corals[2], 0.6, 1.5, 0.08),
  put(part(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 20).rotateX(Math.PI / 2), teals[1]), [0.05, 0.56, 0.24], [-0.2, 0, 0]), put(part(new THREE.CylinderGeometry(0.31, 0.31, 0.1, 20).rotateX(Math.PI / 2), golds[1]), [0.05, 0.56, 0.25], [-0.2, 0, 0]), ...impFace(0.05, 0.57, 0.325, 0.5),
];

// ---- flower beds of the hives that follow the slope, each a little different ----
const bloom = (x: number, z: number, y: number, tall: number, c: number, r = 0.17): Shape[] => [pole(V(x, y, z), V(x + 0.03, y + tall, z), 0.03, leaves[1]), ...[-1, 1].map(s => put(part(leaf(0.3, 0.12, 0.3), leaves[s > 0 ? 1 : 2]), [x, y + 0.02, z], [0.6, s * 1.4 + c, 0])), ...petals(x + 0.03, y + 0.06 + tall, z + 0.02, r, FLOWERS[c % 4]!)];
/** Round, with stones around it and a tall flower in the middle. */
const roundBed = (): Shape[] => [part(slab(1.9, 1.7, 0.16, 3, 11), woods[0], 0, 0), bare(part(slab(1.66, 1.45, 0.05, 3, 11), leaves[0], 0, 0.13)), ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2 + 0.1; return part(boulder(0.17 + 0.05 * (i % 3), i % 6 + 1), stones[2 + i % 3]!, Math.sin(a) * 0.98, 0.06, Math.cos(a) * 0.88); }), ...([[0, -0.1, 0.95, 0, 0.25], [-0.42, -0.24, 0.55, 2, 0.17], [0.44, -0.2, 0.6, 3, 0.17], [-0.5, 0.25, 0.34, 1, 0.14], [0.08, 0.42, 0.28, 3, 0.14], [0.52, 0.28, 0.36, 2, 0.15]] as const).flatMap(([x, z, tall, c, r]) => bloom(x, z, 0.16, tall, c, r))];
/** Long and bent, held by a low woven fence. */
const bentBed = (): Shape[] => {
  const at = (t: number, out: number) => { const a = (t - 0.5) * 1.5, r = 2.3 + out; return [Math.sin(a) * r, 2.3 - Math.cos(a) * r] as const; }, line = (out: number, y: number, thick: number, color: number) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const [x, z] = at(i / 8, out); return V(x, y + 0.02 * (i % 2), z); })), 26, thick, 7), color);
  const edge = [...Array.from({ length: 9 }, (_, i) => at(i / 8, 0.46)), ...Array.from({ length: 9 }, (_, i) => at(1 - i / 8, -0.46))].map(([x, z]) => new THREE.Vector2(x, -z));
  return [part(new THREE.ExtrudeGeometry(new THREE.Shape(edge), { depth: 0.14, bevelEnabled: false }).rotateX(-Math.PI / 2), woods[0]), ...[0.09, 0.2].flatMap((y, i) => [line(0.48, y, 0.05, woods[2 + i]!), line(-0.48, y, 0.05, woods[2 + i]!)]), ...Array.from({ length: 7 }, (_, i) => { const [x, z] = at(i / 6, -0.48); return pole(V(x, 0, z), V(x, 0.36 + 0.05 * (i % 2), z), 0.045, woods[1]); }),
    ...Array.from({ length: 9 }, (_, i) => { const [x, z] = at((i + 0.6) / 9.2, i % 2 ? 0.2 : -0.18); return bloom(x, z, 0.14, 0.3 + 0.34 * Math.abs(Math.sin(i * 1.7)), i, 0.15 + 0.03 * (i % 3)); }).flat()];
};

/** The board of a camp's horn, in tiles: how far up and out its middle is, how far it leans back, and where the symbol and the marks begin from its middle. */
const BOARD = { y: 0.8, z: 0.52, lean: -0.12, wide: 2.9, tall: 0.74, sign: -1.02, size: 1.05, first: -0.56, step: 0.19, gap: 0.1, long: 0.44 } as const;
/** What the board of this camp's horn shows, as one number: its marks (0 to 10) and the rank of its strongest enemy. */
export const hornOf = (camp: GameIsle) => HARDNESS[camp].rank * 100 + HARDNESS[camp].marks;
/** It hangs on two ropes in front of the horn's trunks: the symbol of the strongest enemy, as beside its health bar, and ten scratched tally marks. As many glow red as the camp is hard, and the rest stay gray. */
function hardBoard(rank: number, marks: number): { solid: Shape[]; glow: Shape[] } {
  const on = (shape: Shape, x: number, y: number, out: number) => put(shape, [x, BOARD.y + y * Math.cos(BOARD.lean) - out * Math.sin(BOARD.lean), BOARD.z + y * Math.sin(BOARD.lean) + out * Math.cos(BOARD.lean)], [BOARD.lean, 0, 0]);
  const scratch = (i: number, color: number, thick: number, out: number) => on(bare(part(new THREE.ShapeGeometry(new THREE.Shape(([[0, 0.5], [0.6, 0.38], [1, 0], [0.7, -0.36], [0, -0.5], [-0.6, -0.38], [-1, 0], [-0.7, 0.4]] as const).map(([x, y]) => new THREE.Vector2(x * thick, y * (BOARD.long + thick))))).rotateZ([-0.16, 0.06, -0.1, -0.2, 0.02][i % 5]!), color)), BOARD.first + i * BOARD.step + (i < MARKS / 2 ? 0 : BOARD.gap), 0.015 * (i % 3 - 1), out);
  const all = Array.from({ length: MARKS }, (_, i) => i);
  return {
    solid: [
      ...[-0.9, 0.9].map(x => pole(V(x * 0.72, 1.5, 0.2), V(x, 1.1, 0.5), 0.03, golds[0])), on(part(block(BOARD.wide, BOARD.tall, 0.1, 0.05), woods[0]), 0, 0, 0),
      ...flatsOf(rank).map(({ shape, color }, i) => on(bare(part(shape.scale(BOARD.size, BOARD.size, 1), color)), BOARD.sign, -0.05, 0.054 + i * 0.0006)),
      ...all.map(i => scratch(i, i < marks ? corals[0] : stones[2], i < marks ? 0.08 : 0.036, 0.056)),
    ],
    glow: all.slice(0, marks).map(i => scratch(i, 0xff5a3c, 0.046, 0.062)),
  };
}
/** The great horn of a camp, taller than a person, on two crossed trunks among stones, with golden bands. The board for how hard its camp is hangs from it, or else a red pennant. */
const callHorn = (plain: boolean): Shape[] => [
  ...[-1, 1].map(s => pole(V(s * 0.62, 0, 0.12 * s), V(-s * 0.24, 1.75, 0), 0.1, woods[s > 0 ? 1 : 2])), pole(V(0, 0, -0.7), V(0, 1.3, -0.02), 0.085, woods[1]), part(torus(0.17, 0.06, 7, 16).rotateX(Math.PI / 2), corals[1], 0, 1.27),
  ...horn([V(-1.12, 1.98, 0.2), V(-0.74, 1.5, 0.12), V(0, 1.42, 0.06), V(0.78, 1.72, 0.2), V(1.26, 2.24, 0.5)], 0.085, 0.52),
  ...[[-0.72, 0.1, 0.27], [0.74, 0.06, 0.3], [-0.2, -0.62, 0.25], [0.32, -0.52, 0.2], [-0.4, 0.42, 0.18]].map(([x, z, r], i) => part(boulder(r!, i + 2), stones[2 + i % 3]!, x!, 0.07, z!)),
  ...(plain ? [put(part(new THREE.ConeGeometry(0.2, 0.62, 3).scale(1, 1, 0.12), corals[2]), [0.02, 0.98, 0.16], [Math.PI, 0, 0]), part(ball(0.06), golds[2], 0.02, 1.22, 0.2)] : []),
];
/** A board with four little toadstools on it, for how many a feast is meant. */
const capSign = (): Shape[] => [
  ...[-0.62, 0.62].map(x => pole(V(x, 0, 0), V(x * 1.04, 1.35, 0), 0.075, woods[1])), part(block(1.6, 0.72, 0.1, 0.06), woods[3], 0, 1.12, 0.06), ...domed(-0.66, 1.3, 0, 0.26, 0.12, violets[2]), ...domed(0.66, 1.3, 0, 0.22, 0.1, corals[2]),
  ...[-0.54, -0.18, 0.18, 0.54].flatMap((x, i) => [part(ball(0.07, 1.5), pinks[3], x, 0.99, 0.14), part(ball(0.155, 0.75), i % 2 ? violets[2] : corals[2], x, 1.16, 0.15), bare(part(ball(0.035), pinks[3], x - 0.05, 1.2, 0.29)), bare(part(ball(0.028), pinks[3], x + 0.06, 1.17, 0.29))]),
];
// ---- the Frozen Five (rules/features/camp-grounds/frozen.ts): blocks of ice whose slanted front shows who is inside, as a dark shape with pale eyes ----
/** A flat shape on the front of the ice: how far to the right, how far up along it, and in which color. */
type Flat = readonly [shape: THREE.BufferGeometry, right: number, up: number, color?: number];
const oval = (wide: number, tall: number, turn = 0) => new THREE.CircleGeometry(1, 22).scale(wide, tall, 1).rotateZ(turn);
const corner = (...points: readonly (readonly [x: number, y: number])[]) => new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))));
const eyes = (right: number, up: number, apart = 0.11, size = 0.045): Flat[] => [-1, 1].map(side => [oval(size, size * 1.25), right + side * apart, up, ice[3]]);
/** The Woolgather: a wolf's head and legs under a fleece. */
const wolf = (): Flat[] => [
  ...[[-0.34, 0.62, 0.24], [-0.12, 0.76, 0.26], [0.14, 0.72, 0.24], [0.32, 0.56, 0.2], [0, 0.52, 0.34], [-0.42, 0.42, 0.18]].map(([x, y, r]): Flat => [oval(r!, r!), x!, y!]), ...[-0.36, -0.14, 0.14, 0.34].map((x): Flat => [corner([-0.07, -0.2], [0.07, -0.2], [0.06, 0.2], [-0.06, 0.2]), x, 0.2]),
  [oval(0.23, 0.21), 0.26, 1], [corner([-0.2, 0.02], [-0.23, 0.36], [-0.02, 0.17]), 0.26, 1], [corner([0.2, 0.02], [0.23, 0.36], [0.02, 0.17]), 0.26, 1], [corner([-0.12, 0], [0.12, 0], [0, -0.28]), 0.26, 0.96], ...eyes(0.26, 1.02),
];
/** The Grumpeak: a mole with a mountain on its back and large claws. */
const mole = (): Flat[] => [
  [corner([-0.62, 0], [-0.3, 0.52], [-0.16, 0.46], [0.08, 0.92], [0.24, 0.62], [0.36, 0.68], [0.62, 0]), 0, 0.5], [corner([-0.13, -0.27], [-0.04, -0.19], [0.02, -0.29], [0.09, -0.17], [0.13, -0.2], [0, 0]), 0.08, 1.42, ice[3]],
  [oval(0.52, 0.36), 0, 0.42], [oval(0.1, 0.075), 0, 0.42, ice[1]], ...eyes(0, 0.56, 0.17), ...[-1, 1].flatMap(side => [-0.12, 0, 0.12].map((x): Flat => [corner([-0.055, 0], [0.055, 0], [0.02 * side, -0.2]), side * 0.46 + x, 0.28])),
];
/** The Blarebell: a marmot behind its long horn. */
const marmot = (): Flat[] => [
  [oval(0.34, 0.46), -0.16, 0.56], [oval(0.27, 0.24), -0.16, 1.1], [oval(0.09, 0.09), -0.37, 1.28], [oval(0.09, 0.09), 0.05, 1.28], [oval(0.16, 0.08), -0.34, 0.12], [oval(0.16, 0.08), 0.04, 0.12],
  [corner([-0.02, 1.06], [0.04, 1.12], [0.42, 0.5], [0.66, 0.42], [0.6, 0.08], [0.3, 0.2], [0.22, 0.44]), 0, 0], [oval(0.07, 0.19, 0.26), 0.62, 0.25, ice[1]], ...eyes(-0.16, 1.13, 0.1),
];
/** The Barkguard: a stump on legs behind its shield, with a branch on its head. */
const guard = (): Flat[] => [
  [corner([-0.32, 0], [0.34, 0], [0.3, 1.2], [0.16, 1.3], [0.04, 1.2], [-0.12, 1.32], [-0.28, 1.18]), 0.12, 0.16], [corner([-0.05, 0], [0.05, 0], [0.12, 0.3], [0.28, 0.44], [0.24, 0.5], [0.08, 0.4], [-0.02, 0.44], [-0.05, 0.3]), 0.2, 1.36], [oval(0.13, 0.08), -0.08, 0.12], [oval(0.13, 0.08), 0.34, 0.12],
  [oval(0.39, 0.46), -0.24, 0.66, ice[1]], [oval(0.34, 0.41), -0.24, 0.66], [oval(0.11, 0.13), -0.24, 0.66, ice[1]], ...eyes(0.16, 1.26, 0.1),
];
/** Ice around somebody, taller for the largest. Each blow adds cracks (`worn` from 0 to 4), and pieces lie around it. */
function frozen(inside: readonly Flat[], worn = 0, size = 1): ReturnType<Drawn> {
  // Eight corners below and above, with the front leaning back, so that it looks at the camera.
  const below = [[-0.62, 0.78], [0.62, 0.78], [0.96, 0.4], [0.9, -0.42], [0.5, -0.66], [-0.52, -0.66], [-0.92, -0.4], [-0.96, 0.4]] as const, above = [[-0.56, 0.12], [0.5, 0.12], [0.72, -0.08], [0.66, -0.4], [0.36, -0.54], [-0.4, -0.54], [-0.72, -0.36], [-0.76, -0.06]] as const, TALL = [1.72, 1.86, 1.66, 1.5, 1.62, 1.8, 1.58, 1.62] as const;
  const low = below.map(([x, z]) => V(x, 0, z)), high = above.map(([x, z], i) => V(x, TALL[i]!, z)), wall = (i: number) => { const j = (i + 1) % 8; return [low[i]!, low[j]!, high[j]!, low[i]!, high[j]!, high[i]!]; }, sides = (list: readonly number[]) => new THREE.BufferGeometry().setFromPoints(list.flatMap(wall)), top = V(0, 1.9, -0.24);
  const paint = (shape: THREE.BufferGeometry, color: number) => { shape.computeVertexNormals(); shape.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(shape.getAttribute('position').count * 2), 2)); return part(shape, color); };
  // The front, in its own measure: 0 at the ground, and up along the ice.
  const lean = Math.atan2(0.66, 1.79), on = (shape: THREE.BufferGeometry, right: number, up: number, color: number, out: number) => bare(part(shape.rotateX(-lean), color, right, up * Math.cos(lean) + out * Math.sin(lean), 0.78 - up * Math.sin(lean) + out * Math.cos(lean)));
  const CRACKED = [[[0.5, 1.7], [0.3, 1.36], [0.46, 1.1], [0.2, 0.86]], [[-0.62, 1.2], [-0.34, 1.02], [-0.42, 0.72], [-0.14, 0.5]], [[0.66, 0.5], [0.4, 0.58], [0.2, 0.3], [0.26, 0.04]], [[-0.4, 1.74], [-0.2, 1.4], [-0.32, 1.16], [0.02, 0.9], [-0.06, 0.6]]] as const;
  const cracks = CRACKED.slice(0, worn).flatMap(way => way.slice(1).map(([x, y], i) => { const [a, b] = way[i]!, long = Math.hypot(x - a, y - b); return on(new THREE.PlaneGeometry(long + 0.03, 0.05).rotateZ(Math.atan2(y - b, x - a)), (a + x) / 2, (b + y) / 2, mist[2], 0.035); }));
  const solid = [
    paint(sides([0]), ice[2]), paint(sides([1, 2, 7]), ice[1]), paint(sides([3, 4, 5, 6]), ice[1]), paint(new THREE.BufferGeometry().setFromPoints(high.flatMap((p, i) => [p, high[(i + 1) % 8]!, top])), mist[2]),
    // Light in the ice, then whoever is inside, then a gleam over all of it.
    on(corner([-0.56, 0.06], [-0.2, 0.06], [-0.44, 1.7], [-0.54, 1.7]), 0, 0, ice[3], 0.01), on(corner([0.3, 0.06], [0.52, 0.06], [0.46, 1.6], [0.36, 1.6]), 0, 0, ice[3], 0.01),
    ...inside.map(([shape, right, up, color], i) => on(shape, right, up + 0.08, color ?? ice[0], color === undefined ? 0.018 : 0.024 + i * 0.0004)),
    on(corner([-0.5, 1.5], [-0.42, 1.56], [-0.3, 0.98], [-0.35, 0.96]), 0, 0, mist[2], 0.03), on(corner([-0.36, 1.52], [-0.32, 1.54], [-0.25, 1.24], [-0.27, 1.22]), 0, 0, mist[2], 0.03),
    ...cracks,
    // Points of ice and snow around its foot.
    ...([[-0.98, 0.5, 0.17, 0.62, 0.24], [1, 0.42, 0.2, 0.78, -0.2], [0.78, 0.74, 0.13, 0.42, -0.3], [-0.72, 0.84, 0.12, 0.36, 0.28]] as const).map(([x, z, wide, tall, tilt], i) => put(part(new THREE.ConeGeometry(wide, tall, 5), ice[2 + i % 2]!), [x, tall * 0.42, z], [0.1, i, tilt])),
    ...([[-0.5, 0.86, 0.3], [0.32, 0.92, 0.26], [1.02, 0.06, 0.32], [-1.04, 0.04, 0.3]] as const).map(([x, z, wide]) => bare(put(part(ball(wide), mist[2]), [x, 0.02, z], [0, 0, 0], [1, 0.4, 0.7]))),
    ...Array.from({ length: worn * 2 }, (_, i) => { const a = i * 2.4 + 0.4, r = 1.25 + 0.2 * (i % 3); return part(boulder(0.1 + 0.04 * (i % 3), i + 3), ice[2 + i % 2]!, Math.sin(a) * r, 0.05, Math.cos(a) * r); }),
  ];
  return { solid: solid.map(shape => put(shape, [0, 0, 0], [0, 0, 0], size)) };
}
/** What is left of a block. */
const iceLeft = (): Shape[] => [...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4 + 0.3, r = 0.35 + 0.75 * Math.sqrt(i / 9); return part(boulder(0.13 + 0.07 * (i % 3), i + 2), ice[1 + i % 3]!, Math.sin(a) * r, 0.05, Math.cos(a) * r); }), ...[0.6, 2.9, 4.6].map(a => bare(put(part(ball(0.34), mist[2]), [Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5], [0, 0, 0], [1, 0.25, 0.8])))];
export const ISLE_SHAPES = {
  ...HOMELAND_SHAPES,
  icewolf: worn => frozen(wolf(), worn, 1.12), icemole: worn => frozen(mole(), worn, 1.12), icehorn: worn => frozen(marmot(), worn, 1.12), icebark: worn => frozen(guard(), worn, 1.2), icelarge: worn => frozen(wolf(), worn, 1.6), icebroken: () => ({ solid: iceLeft() }),
  hut: () => ({ solid: impHut(0), glow: hutLight(0) }), hutpatched: () => ({ solid: impHut(1), glow: hutLight(1) }), hutthistle: () => ({ solid: impHut(2) }), hutdown: () => ({ solid: hutDown() }), laundry: () => ({ solid: laundry() }),
  boards: () => ({ solid: boards() }), boat: () => ({ solid: boat() }), boatafloat: () => ({ solid: boatAfloat() }), netrack: () => ({ solid: netRack() }), fishbarrel: () => ({ solid: fishBarrel() }), fishstall: () => ({ solid: fishStall() }), smokehut: () => ({ solid: smokeHut() }), shiphouse: () => ({ solid: shipHouse() }),
  pierlamp: () => ({ solid: pierLamp(), glow: [part(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 8), golds[2], LAMP_AT.x, LAMP_AT.y, LAMP_AT.z)] }),
  flowerbed: () => ({ solid: flowerBed() }), flowerarch: () => ({ solid: flowerArch() }), honeysign: () => ({ solid: honeySign() }), honeypress: () => ({ solid: honeyPress() }), honeytree: () => ({ solid: honeyTree() }),
  clawtree: () => ({ solid: clawTree() }), burrow: () => ({ solid: burrow() }), pawprints: () => ({ solid: pawPrints() }),
  deadwood: () => ({ solid: deadWood() }), drygrass: () => ({ solid: dryGrass() }), ramp: () => ({ solid: [...ramp(), ...besideStairs(leaves[2])] }), denmouth: () => ({ solid: denMouth() }),
  windring: () => ({ solid: windRing() }), pool0: () => ({ solid: pool(0) }), pool1: () => ({ solid: pool(1) }), pool2: () => ({ solid: pool(2) }), pool3: () => ({ solid: pool(3) }),
  callhorn: (shows = 0) => { const board = shows ? hardBoard(Math.floor(shows / 100), shows % 100) : null; return { solid: [...callHorn(!board), ...(board?.solid ?? [])], ...(board && { glow: board.glow }) }; }, capsign: () => ({ solid: capSign() }), capgate: () => ({ solid: capGate() }), dancering: () => ({ solid: danceRing() }), feasttable: () => ({ solid: feastTable() }), toadseat: () => ({ solid: domed(0, 0, 0, 0.42, 0.26, corals[2]) }), petalthrone: () => ({ solid: petalThrone() }),
  // Around a camp they stand between boulders, so the cap opens above those, or it would cut into them.
  ringcap: () => ({ solid: ringCap(1.25, 2.9, violets[2]) }), ringcapred: () => ({ solid: ringCap(1.1, 2.6, corals[2]) }),
  bigcap: () => ({ solid: [...domed(0, 0, 0, 1.15, 1.5, violets[2]), ...domed(0.85, 0, 0.5, 0.45, 0.5, pinks[2])] }), bigcapred: () => ({ solid: [...domed(0, 0, 0, 1.05, 1.3, corals[2]), ...domed(-0.8, 0, 0.5, 0.5, 0.65, violets[2])] }),
  caplamp: () => ({ solid: capLamp(), glow: capLight() }),
  stairhigh: dock => ({ solid: [...highStairs(), ...besideStairs(leaves[2], true, dock)] }), hoist: () => ({ solid: hoist() }), restfire: () => ({ solid: restFire() }), cliffcloth: () => ({ solid: cliffCloth() }), roperail: () => ({ solid: ropeRail() }), totem: () => ({ solid: totem() }),
  stairlogs: () => ({ solid: [...logStairs(), ...besideStairs(leaves[2])] }), stairstones: () => ({ solid: [...stoneStairs(), ...besideStairs(leaves[2])] }), stairroots: () => ({ solid: [...rootStairs(), ...besideStairs(violets[1])] }), staircombs: () => ({ solid: [...combStairs(), ...besideStairs(leaves[2])] }), warrug: () => ({ solid: warRug() }), drum: () => ({ solid: drum() }), rack: () => ({ solid: rack() }), roundbed: () => ({ solid: roundBed() }), bentbed: () => ({ solid: bentBed() }),
  wall: () => ({ solid: wall() }), wallface: () => ({ solid: wall(true) }), gatearch: () => ({ solid: gateArch() }), lookout: () => ({ solid: lookout() }), cookpot: () => ({ solid: cookpot() }), logseat: () => ({ solid: logSeat() }), bedroll: () => ({ solid: bedroll() }), bunting: () => ({ solid: bunting() }),
  chieftent: () => ({ solid: chiefTent() }), throne: () => ({ solid: throne() }), crates: () => ({ solid: crates() }), loot: () => ({ solid: loot() }),
  stakesdown: () => ({ solid: lying() }), stormpillar: () => ({ solid: stormPillar() }), stormdoor: (worn = 0) => ({ solid: [...stormDoor(), ...slabLight(worn)], ...(worn === 1 && { glow: slabGlow() }) }), stormdooropen: () => ({ solid: stormDoorOpen() }),
  horn: () => ({ solid: smallHorn() }),
  horndown: () => ({ solid: [pole(V(0, 0, 0), V(0.05, 0.36, 0), 0.075, woods[1]), ...horn([V(-0.62, 0.42, 0.3), V(-0.4, 0.12, 0.36), V(0, 0.1, 0.4), V(0.4, 0.2, 0.42), V(0.6, 0.36, 0.5)], 0.055, 0.29), ...splinters(woods[2], 4)] }),
  lampred: worn => lamp(corals[2], worn), lampgold: worn => lamp(golds[1], worn), lampteal: worn => lamp(teals[2], worn), lampout: () => lamp(null),
  hoardred: worn => foodHeap('red', worn), hoardgold: worn => foodHeap('gold', worn), hoardgreen: worn => foodHeap('green', worn), hoardout: () => foodHeap(null),
  stonered: worn => glowStone(corals, worn), stonegold: worn => glowStone(golds, worn), stoneteal: worn => glowStone(teals, worn), stoneout: () => glowStone(null),
} satisfies { readonly [L in LandmarkLook]?: Drawn };
