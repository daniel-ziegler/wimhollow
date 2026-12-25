// The gem seed and the gem fruit that grows from it: in a bag, lying in the grass, half buried, and on a grown plant. Always the same shapes, so people
// recognize them. The seed is brown and has nothing pink about it, so that nobody takes it for the fruit.
import * as THREE from 'three';
import { COLORS } from './palette';
import { bare, join, leaf, part, put } from './shapes';

type Three = readonly [number, number, number];
const { woods, roses, golds, teals } = COLORS;

/** A cut gem with six sides, about as tall as `size`. Each facet has one of five clean pinks, palest toward the light. */
export function roseGem(size: number, at: Three = [0, 0, 0], turn: Three = [0, 0, 0]): THREE.BufferGeometry {
  const ring = [[0, -0.5], [0.27, -0.24], [0.4, 0.06], [0.27, 0.34], [0, 0.52]].map(([x, y]) => new THREE.Vector2(x, y));
  const gem = part(new THREE.LatheGeometry(ring, 6).rotateY(0.35), roses[2]);
  const facing = gem.getAttribute('normal'), colors = gem.getAttribute('color'), c = new THREE.Color();
  for (let i = 0; i < facing.count; i++) {
    const light = facing.getY(i) * 0.55 + facing.getZ(i) * 0.45 - facing.getX(i) * 0.55;
    c.set(roses[light > 0.8 ? 4 : light > 0.48 ? 3 : light > 0.05 ? 2 : light > -0.4 ? 1 : 0]!).toArray(colors.array, i * 3);
  }
  const glint = bare(part(put(new THREE.SphereGeometry(1, 8, 6), [-0.15, 0.265, 0.255], [-0.7, -0.5, 0.45], [0.028, 0.072, 0.02]), 0xffffff));
  return put(join([gem, glint]), at, turn, size);
}

/** A curved shell that hugs something round, like a husk or a closed petal. Its foot is at 0,0,0 and it faces +z. */
export function shell(radius: number, tall: number, wide: number, open: number): THREE.BufferGeometry {
  const shape = new THREE.SphereGeometry(1, 8, 8), p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + 1) / 2, narrow = Math.sqrt(Math.max(0, 1 - t ** 2.2)) * (0.35 + 0.65 * Math.min(1, t * 3));
    const around = p.getX(i) * wide * narrow, out = radius * (Math.sin(Math.PI * (0.06 + t * 0.52)) + open * t ** 2.6) + p.getZ(i) * 0.016;
    p.setXYZ(i, Math.sin(around) * out, t * tall, Math.cos(around) * out);
  }
  return shape;
}

/** A plain striped seed with a point, standing on its round end. */
export function gemSeed(size: number, at: Three = [0, 0, 0], turn: Three = [0, 0, 0]): THREE.BufferGeometry {
  const side = new THREE.SplineCurve([[0, 0], [0.075, 0.012], [0.125, 0.06], [0.145, 0.13], [0.128, 0.21], [0.085, 0.29], [0.035, 0.355], [0, 0.385]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(18).map(({ x, y }) => new THREE.Vector2(Math.max(0, x), y));
  const stripe = side.slice(2, -2).map(({ x, y }) => new THREE.Vector2(x + 0.003, y));
  const seed = join([
    part(new THREE.LatheGeometry(side, 24), woods[3]),
    ...[0, 1, 2, 3, 4, 5].map(i => bare(part(new THREE.LatheGeometry(stripe, 4, i * 1.0472 + 0.25, 0.36), woods[1]))),
    part(put(new THREE.SphereGeometry(1, 12, 7), [0, 0.012, 0], [0, 0, 0], [0.068, 0.034, 0.068]), golds[3]),
  ]);
  return put(put(seed, [0, 0, 0], [0, 0, 0], [1, 1, 0.8]), at, turn, size);
}

/** What a gem plant gives: a rose gem that hangs from a short stem, with a crown of leaves like a berry. */
export function gemFruit(size: number, at: Three = [0, 0, 0], turn: Three = [0, 0, 0]) {
  const crown = join([
    ...[0, 1, 2, 3, 4].map(i => part(put(leaf(0.4, 0.23, -0.35).rotateX(1.75), [0, 0.53, 0], [0, i * 1.2566 + 0.3, 0]), teals[i % 2 ? 1 : 2]!)),
    part(put(new THREE.CylinderGeometry(0.03, 0.045, 0.2, 8), [0.012, 0.61, 0], [0, 0, -0.14]), teals[0]),
  ]);
  return { solid: put(crown, at, turn, size), glow: put(roseGem(1), at, turn, size) };
}
