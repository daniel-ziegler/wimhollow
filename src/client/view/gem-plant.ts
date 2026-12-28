// A gem plant in each stage: the buried seed, a sprout, three buds, and three golden flowers that each hold a gem fruit.
// It must not reach for the page, because a worker makes these shapes too (crop-worker.ts).
import * as THREE from 'three';
import { gemSeed, roseGem, shell } from './gem';
import { COLORS } from './palette';
import { boulder, join, leaf, part, put } from './shapes';

const { woods, teals, golds } = COLORS;
type Three = readonly [number, number, number];
export type Shape = { solid: THREE.BufferGeometry; glow?: THREE.BufferGeometry };
const STEM = 0x3a8d92, DARK = 0x256a78;

const stem = (points: Three[], thick: number, steps = 12) =>
  part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), steps, thick, 6), STEM);
/** Turned earth, with a few lumps around it. */
const soil = (wide: number, seed: number) => [
  part(put(new THREE.SphereGeometry(1, 16, 6, 0, 6.2832, 0, 1.6), [0, -0.01, 0], [0, 0, 0], [wide, wide * 0.3, wide]), woods[1]),
  ...Array.from({ length: 8 }, (_, i) => {
    const a = i * 0.785 + ((seed * (i + 3)) % 5) * 0.08, far = wide * (0.88 + ((seed + i * 7) % 4) * 0.07), r = wide * (0.13 + ((seed + i * 3) % 3) * 0.03);
    return part(boulder(r, seed + i, 0), i % 3 ? woods[1] : 0xa56b4e, Math.sin(a) * far, r * 0.4, Math.cos(a) * far);
  }),
];
/** A ring of leaves that lean out and bend down at the tip. */
const leaves = (count: number, long: number, wide: number, y: number, turn: number, lean: number, colors: readonly number[]) =>
  Array.from({ length: count }, (_, i) => part(put(leaf(long * (i % 2 ? 0.9 : 1), wide, 0.42).rotateX(lean), [0, y, 0], [0, turn + (i * 6.2832) / count, 0]), colors[i % colors.length]!));

const planted = (): Shape => ({ solid: join([...soil(0.33, 3), gemSeed(1, [0, -0.07, 0], [0.1, 0, -0.12])]) });
const sprout = (): Shape => {
  const seed = planted(), curl: Three[] = Array.from({ length: 9 }, (_, i) => { const a = Math.PI - i * 0.75, r = 0.062 * (1 - i * 0.07); return [0.072 + Math.cos(a) * r, 0.56 + Math.sin(a) * r, 0]; });
  return {
    solid: join([seed.solid, stem([[0.02, 0.21, 0.02], [-0.02, 0.32, 0.02], [0.01, 0.44, 0], ...curl], 0.021, 26),
      part(put(leaf(0.31, 0.21, 0.5).rotateX(1.0), [-0.005, 0.38, 0.01], [0, -1.15, 0]), teals[3]), part(put(leaf(0.28, 0.19, 0.5).rotateX(1.0), [0.005, 0.4, 0.01], [0, 1.2, 0]), teals[2])]),
    glow: roseGem(0.12, [0.09, 0.53, 0.012]),
  };
};

/** Where the three buds, and later the flowers, stand: place, lean and size. */
type Head = [at: Three, turn: Three, size: number];
const BUDS: Head[] = [[[0.012, 0.68, 0.02], [0.14, 0, 0.03], 1.25], [[0.24, 0.5, 0.09], [0.22, 0, -0.3], 0.95], [[-0.22, 0.59, 0.07], [0.2, 0, 0.3], 1]];
const budding = (): Shape => ({
  solid: join([...soil(0.31, 8), ...leaves(6, 0.46, 0.17, 0.08, 0.3, 0.95, [DARK, teals[2]]), ...leaves(4, 0.33, 0.14, 0.16, 0.95, 0.55, [teals[3], teals[1]]),
    stem([[0, 0.03, 0], [0.03, 0.25, 0], [-0.025, 0.48, 0], [0.01, 0.68, 0.02]], 0.033), stem([[0.02, 0.27, 0], [0.13, 0.36, 0.05], [0.235, 0.5, 0.09]], 0.021, 8), stem([[-0.01, 0.37, 0], [-0.12, 0.45, 0.04], [-0.215, 0.59, 0.07]], 0.021, 8),
    part(put(leaf(0.21, 0.1, 0.4).rotateX(0.9), [-0.02, 0.48, 0], [0, 1.3, 0]), teals[3]),
    ...BUDS.flatMap(([at, turn, size]) => [0, 1, 2, 3, 4].map(i => part(put(shell(0.128, 0.29, 0.62, -0.1).rotateY(i * 1.2566 + 0.63), at, turn, size), teals[2]))),
  ]),
  glow: join(BUDS.map(([at, turn, size]) => put(roseGem(0.27, [0, 0.185, 0]), at, turn, size))),
});

const FLOWERS: Head[] = [[[0, 1.02, 0], [0.42, 0, 0.05], 1.12], [[0.45, 0.69, 0.2], [0.55, 0, -0.3], 1], [[-0.43, 0.8, 0.14], [0.5, 0, 0.3], 1.05]];
/** A petal lying along +z, lifted by `up` and bending down at its end. */
const petal = (long: number, wide: number, up: number) => {
  const shape = new THREE.SphereGeometry(1, 10, 8), p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + 1) / 2, x = p.getX(i);
    p.setXYZ(i, x * wide * (0.42 + 0.72 * t ** 0.7), Math.sin(up) * t * long + x * x * wide * 0.45 - 0.38 * long * t ** 3 - p.getZ(i) * 0.012, 0.03 + Math.cos(up) * t * long);
  }
  return shape;
};
const ready = (): Shape => ({
  solid: join([...soil(0.35, 5), ...leaves(7, 0.62, 0.21, 0.08, 0.15, 0.95, [DARK, teals[2]]), ...leaves(5, 0.45, 0.17, 0.19, 0.75, 0.55, [teals[1], teals[3]]),
    stem([[0, 0.03, 0], [0.045, 0.32, 0], [-0.035, 0.66, -0.01], [0, 1.02, 0]], 0.04), stem([[0.03, 0.28, 0], [0.17, 0.42, 0.07], [0.36, 0.55, 0.14], [0.445, 0.68, 0.195]], 0.028), stem([[0, 0.45, 0], [-0.14, 0.55, 0.05], [-0.34, 0.66, 0.1], [-0.425, 0.79, 0.135]], 0.027),
    part(put(leaf(0.27, 0.13, 0.4).rotateX(0.9), [-0.03, 0.68, 0], [0, 1.25, 0]), teals[3]), part(put(leaf(0.22, 0.11, 0.4).rotateX(0.9), [-0.17, 0.57, 0.05], [0, -2, 0]), teals[2]),
  ]),
  // The flowers shine too, so that you see from far away that it is ready.
  glow: join(FLOWERS.flatMap(([at, turn, size]) => [
    ...[0, 1, 2, 3, 4].map(i => part(put(petal(0.31, 0.125, 0.26).rotateY(i * 1.2566 + 0.83), at, turn, size), golds[1])),
    ...[0, 1, 2, 3, 4].map(i => part(put(petal(0.285, 0.125, 0.62).rotateY(i * 1.2566 + 0.2), at, turn, size), golds[2])),
    put(roseGem(0.31, [0, 0.15, 0]), at, turn, size),
  ])),
});

export type Stages = readonly (() => Shape)[];
/** What each stage looks like, from the seed to the ready plant. */
export const GEM_STAGES: Stages = [planted, sprout, budding, ready];
