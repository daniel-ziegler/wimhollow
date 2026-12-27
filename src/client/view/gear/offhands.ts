// The off-hands for doing damage. The first three are of thistle and the others of silver, like the weapons of their tier. What is held stands along y, with the grip near 0.1.
import * as THREE from 'three';
import type { Shape } from '../items';
import { COLORS } from '../palette';
import { DAWN } from './dawnsilver';
import { ball, bare, flank, golds, join, lathe, O, piece, rod, TAU, teals, woods, wound, type Flat } from './pieces';
import type { Three } from '../soft';
import { placed, thistle, thorn, CARVED } from './worn';

const { leaves, plums } = COLORS, { shade, body, light, edge } = DAWN, WOOD = 0x46506b, PALE = 0xe9eef4;

/** A short, leaf-shaped blade of carved wood that grows out of a thistle. */
export function thistleDagger(): Shape {
  const way: Flat = [[0, 0.28], [0.015, 0.45], [0, 0.62], [-0.01, 0.84]], swell = (t: number) => Math.min(1, t * 4 + 0.5) * Math.max(0, 1 - t ** 2.6), thick = (t: number) => 0.032 * Math.max(0.05, 1 - t ** 4);
  return { solid: join([
    piece(flank(way, t => 0.1 * swell(t), thick, -1), woods[3]), piece(flank(way, t => 0.1 * swell(t), thick, 1), CARVED),
    rod([[0, -0.08, 0], [0, 0.24, 0]], 0.042, woods[1], 6), piece(ball(), woods[2], [0, -0.09, 0], O, [0.058, 0.05, 0.058]), ...wound(0.01, 5, 0.046),
    ...placed(thistle(0.075, 8), [0, 0.15, 0], [0, 0, 0]), thorn(0.1, 0.26, 1.1, 0.13), thorn(-0.1, 0.26, -1.1, 0.13),
  ]) };
}

/** One round burr with hooks all over it. */
export function burr(size: number, at: Three = O): THREE.BufferGeometry[] {
  const hooks = Array.from({ length: 22 }, (_, i) => { const up = 1 - 2 * (i + 0.5) / 22, a = i * 2.4, r = Math.sqrt(1 - up * up), way = new THREE.Vector3(Math.cos(a) * r, up, Math.sin(a) * r), turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way)); return piece(new THREE.ConeGeometry(size * 0.2, size * 0.75, 5), i % 3 ? plums[2] : 0xc99ad8, [at[0] + way.x * size * 1.15, at[1] + way.y * size * 1.15, at[2] + way.z * size * 1.15], [turn.x, turn.y, turn.z]); });
  return [piece(ball(14, 10), leaves[2], at, O, size), ...hooks];
}
/** An open pouch full of burrs, with a band to carry it by. */
export function thistleBurrs(): Shape {
  return { solid: join([
    lathe([[0, 0], [0.13, 0.01], [0.21, 0.1], [0.2, 0.22], [0.15, 0.3], [0.19, 0.36], [0.16, 0.35], [0, 0.31]], woods[3], O, O, 1, 24),
    piece(new THREE.TorusGeometry(0.155, 0.02, 7, 24).rotateX(Math.PI / 2), teals[1], [0, 0.3, 0]), piece(ball(10, 8), golds[1], [0, 0.3, 0.17], O, 0.035),
    ...burr(0.085, [0.07, 0.4, 0.05]), ...burr(0.085, [-0.08, 0.39, 0.03]), ...burr(0.08, [0.0, 0.41, -0.09]), ...burr(0.08, [0, 0.49, 0.02]),
  ]) };
}

/** A big thistle bud, tied up so tightly that it wants to burst. */
export function bombShape(size = 0.2): THREE.BufferGeometry {
  return join([...placed(thistle(size, 11), [0, 0, 0], O), piece(new THREE.TorusGeometry(size * 1.03, size * 0.1, 7, 26).rotateX(Math.PI / 2), golds[1], [0, size * 0.85, 0]), piece(ball(10, 8), golds[2], [0, size * 0.85, size * 1.1], O, size * 0.2)]);
}
export const thistleBomb = (): Shape => ({ solid: bombShape() });

/** A small straight blade with a ring at its end. */
export function knifeShape(at: Three = O, lean = 0): THREE.BufferGeometry[] {
  const way: Flat = [[0, 0.16], [0, 0.32], [0, 0.56]], swell = (t: number) => Math.min(1, t * 5 + 0.6) * Math.max(0, 1 - t ** 2.2), thick = () => 0.02;
  return placed([piece(flank(way, t => 0.06 * swell(t), thick, -1), light), piece(flank(way, t => 0.06 * swell(t), thick, 1), body), rod([[0, 0.02, 0], [0, 0.17, 0]], 0.022, WOOD, 3, 7), ...wound(0.06, 3, 0.024, PALE, 0.03), piece(new THREE.TorusGeometry(0.04, 0.012, 7, 16), shade, [0, -0.02, 0])], at, [0, 0, lean]);
}
/** Three of them, spread like a fan. */
export const silverKnives = (): Shape => ({ solid: join([...knifeShape([0, 0, 0.03]), ...knifeShape([-0.02, 0, 0], 0.42), ...knifeShape([0.02, 0, -0.03], -0.42)]) });

/** A dagger with a small wing on each side of its guard. */
export function silverFlyingDagger(): Shape {
  const way: Flat = [[0, 0.26], [0, 0.5], [0, 0.88]], swell = (t: number) => Math.min(1, t * 5 + 0.6) * Math.max(0, 1 - t ** 2.4), thick = (t: number) => 0.03 * Math.max(0.1, 1 - t ** 4);
  const wing = (s: 1 | -1) => [0, 1, 2].map(i => piece(flank([[s * 0.04, 0.24], [s * (0.14 + i * 0.03), 0.27 + i * 0.03], [s * (0.24 - i * 0.03), 0.36 + i * 0.075]], t => 0.04 * Math.max(0, 1 - t ** 2), () => 0.014, s), i % 2 ? light : edge));
  return { solid: join([
    piece(flank(way, t => 0.075 * swell(t), thick, -1), light), piece(flank(way, t => 0.075 * swell(t), thick, 1), body), ...[1, -1].map(f => bare(piece(new THREE.BoxGeometry(0.016, 0.4, 0.01), edge, [0, 0.5, f * 0.03]))),
    ...wing(1), ...wing(-1), piece(ball(), 0xffd27a, [0, 0.25, 0], O, [0.055, 0.055, 0.045]),
    rod([[0, -0.04, 0], [0, 0.23, 0]], 0.034, WOOD, 5), ...wound(0.03, 5, 0.037, PALE), piece(ball(), body, [0, -0.06, 0], O, [0.046, 0.036, 0.046]),
  ]) };
}

/** One link, long along y. */
export const linkShape = (size: number, color: number = body) => piece(new THREE.TorusGeometry(size, size * 0.3, 7, 16).scale(0.72, 1.15, 1), color);
/** A chain in a loop, with a hook at its end. */
export function silverChain(): Shape {
  const count = 16;
  return { solid: join([
    ...Array.from({ length: count }, (_, i) => { const a = i / count * TAU; return placed([linkShape(0.055, i % 2 ? light : body).clone().rotateY(i % 2 ? 1.2 : 0)], [Math.sin(a) * 0.23, 0.32 + Math.cos(a) * 0.23, 0], [0, 0, -a + Math.PI / 2])[0]!; }),
    ...[0, 1, 2].map(i => placed([linkShape(0.055, i % 2 ? light : body).clone().rotateY(i % 2 ? 1.2 : 0)], [0.21 + i * 0.012, 0.13 - i * 0.095, 0.03], [0, 0, 0.1])[0]!),
    rod([[0.235, -0.13, 0.03], [0.24, -0.22, 0.03], [0.19, -0.28, 0.03], [0.12, -0.25, 0.03], [0.11, -0.18, 0.03]], t => 0.03 * (1 - t * 0.7), shade, 14), piece(ball(), 0xffd27a, [0.235, -0.12, 0.03], O, 0.034),
  ]) };
}
