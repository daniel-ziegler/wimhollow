// The rose gem and the gem seed: in a bag, lying in the grass, half buried, and on a grown plant. Always the same shapes, so people recognize them.
import * as THREE from 'three';
import { COLORS } from './palette';
import { bare, join, part, put } from './shapes';

type Three = readonly [number, number, number];
const { woods, roses } = COLORS;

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

/** A gem in a brown husk with nothing growing on it yet. `open` spreads the husk, as it does in the soil. */
export function gemSeed(size: number, at: Three = [0, 0, 0], turn: Three = [0.1, 0, -0.14], open = 0.1) {
  const solid = join([
    ...[0, 1, 2, 3, 4].map(i => part(shell(0.158, 0.27, 0.6, open), woods[i % 2 ? 2 : 3]!, 0, 0, 0, i * 1.2566)),
    part(put(new THREE.SphereGeometry(1, 10, 7), [0, 0.01, 0], [0, 0, 0], [0.065, 0.04, 0.065]), woods[0]),
  ]);
  return { solid: put(solid, at, turn, size), glow: put(roseGem(0.4, [0, 0.205, 0]), at, turn, size) };
}
