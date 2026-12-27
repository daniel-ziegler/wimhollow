// The off-hands for doing damage. What is held stands along y, with the grip near 0.1.
import * as THREE from 'three';
import type { Shape } from '../items';
import type { Three } from '../soft';
import { COLORS } from '../palette';
import { DAWN } from './dawnsilver';
import { ball, flank, golds, join, lathe, O, piece, rod, woods, wound, type Flat } from './pieces';
import { CARVED, placed, thistle, thorn } from './worn';

const { leaves, plums } = COLORS, { shade, body, light } = DAWN, WOOD = 0x46506b, PALE = 0xe9eef4;

/** A small straight blade with a ring at its end. */
export function knifeShape(at: Three = O, lean = 0): THREE.BufferGeometry[] {
  const way: Flat = [[0, 0.16], [0, 0.32], [0, 0.56]], swell = (t: number) => Math.min(1, t * 5 + 0.6) * Math.max(0, 1 - t ** 2.2), thick = () => 0.02;
  return placed([piece(flank(way, t => 0.06 * swell(t), thick, -1), light), piece(flank(way, t => 0.06 * swell(t), thick, 1), body), rod([[0, 0.02, 0], [0, 0.17, 0]], 0.022, WOOD, 3, 7), ...wound(0.06, 3, 0.024, PALE, 0.03), piece(new THREE.TorusGeometry(0.04, 0.012, 7, 16), shade, [0, -0.02, 0])], at, [0, 0, lean]);
}
/** Three of them, spread like a fan. */
export const silverKnives = (): Shape => ({ solid: join([...knifeShape([0, 0, 0.03]), ...knifeShape([-0.02, 0, 0], 0.42), ...knifeShape([0.02, 0, -0.03], -0.42)]) });

// ---- Drafts of the first tier ----

/** Two carved arms with a thistle where they meet. Its middle is at 0, and it lies in the plane of x and y. */
export function boomerangShape(): THREE.BufferGeometry[] {
  const way: Flat = [[-0.44, -0.2], [-0.26, 0.06], [0, 0.17], [0.26, 0.06], [0.44, -0.2]], swell = (t: number) => 0.55 + 0.45 * Math.sin(t * Math.PI), end = (t: number) => Math.min(1, t * 9, (1 - t) * 9) ** 0.5, thick = (t: number) => 0.035 * Math.max(0.1, end(t));
  return [
    piece(flank(way, t => 0.1 * swell(t) * end(t), thick, 1, 28), CARVED), piece(flank(way, t => 0.1 * swell(t) * end(t), thick, -1, 28), woods[3]),
    ...placed(thistle(0.1, 9), [0, 0.13, 0.02], [0, 0, 0]), thorn(-0.36, 0.05, -0.9, 0.14), thorn(0.36, 0.05, 0.9, 0.14),
    ...[-0.4, 0.4].map(x => piece(new THREE.TorusGeometry(0.06, 0.016, 7, 14).rotateY(Math.PI / 2), 0xe9dcc0, [x, -0.13, 0], [0, 0, x > 0 ? -0.95 : 0.95])),
  ];
}
export const thistleBoomerang = (): Shape => ({ solid: join(placed(boomerangShape(), [0, 0.3, 0], O)) });

/** A handle, a long stem in loops with thorns, and a small thistle at its end. */
export function thistleWhip(): Shape {
  const loops = Array.from({ length: 26 }, (_, i): Three => { const a = i / 25 * 4.4 * Math.PI, r = 0.22 - i * 0.002; return [0.17 - Math.cos(a) * r + 0.03, 0.33 + Math.sin(a) * r, 0.05 + i * 0.004]; });
  return { solid: join([
    rod([[0, -0.14, 0], [0, 0.26, 0]], 0.042, woods[1], 6), piece(ball(), woods[2], [0, -0.15, 0], O, [0.06, 0.05, 0.06]), ...wound(0.0, 5, 0.046), ...wound(0.18, 2, 0.05),
    rod([[0, 0.25, 0], [-0.03, 0.31, 0.03], ...loops], t => 0.032 - 0.012 * t, leaves[1], 90, 7),
    ...loops.filter((_, i) => i % 3 === 1).map(([x, y, z]) => { const a = Math.atan2(x - 0.2, y - 0.33); return piece(new THREE.ConeGeometry(0.018, 0.09, 5), plums[1], [x + Math.sin(a) * 0.045, y + Math.cos(a) * 0.045, z], [0, 0, -a]); }),
    ...placed(thistle(0.075, 8), [0.43, 0.27, 0.16], [0, 0, -2.3]),
  ]) };
}

/** The thistle at the end of the whip while it is out, pointing up. */
export const thistleTip = () => join(placed(thistle(0.13, 10), [0, 0, 0], O));

/** One thistle in a clay pot. */
export function pottedThistle(): Shape {
  const leaf = (a: number) => rod([[0, 0.26, 0], [Math.sin(a) * 0.13, 0.36, Math.cos(a) * 0.13], [Math.sin(a) * 0.23, 0.32, Math.cos(a) * 0.23]], t => 0.035 * Math.sin((t * 0.85 + 0.15) * Math.PI) + 0.004, leaves[2], 9, 6);
  return { solid: join([
    lathe([[0, 0], [0.13, 0], [0.15, 0.03], [0.185, 0.2], [0.21, 0.2], [0.215, 0.27], [0.18, 0.275], [0.17, 0.24], [0, 0.24]], 0xc9764f, O, O, 1, 24), piece(ball(14, 6), woods[0], [0, 0.235, 0], O, [0.17, 0.02, 0.17]),
    rod([[0, 0.22, 0], [0.02, 0.36, 0], [0, 0.48, 0]], 0.036, leaves[1], 8), ...[0.4, 2.5, 4.6].map(leaf),
    ...placed(thistle(0.15, 11), [0, 0.45, 0], O),
  ]) };
}

/** A thick mitten with a cuff and thorns on its knuckles. */
export function thistleGlove(): Shape {
  return { solid: join([
    lathe([[0.1, -0.02], [0.14, 0], [0.15, 0.09], [0.12, 0.13], [0, 0.13]], 0xe9dcc0, O, O, 1, 20), piece(new THREE.TorusGeometry(0.13, 0.022, 7, 22).rotateX(Math.PI / 2), golds[1], [0, 0.13, 0]),
    piece(ball(18, 14), plums[2], [0, 0.29, 0], O, [0.17, 0.19, 0.13]), piece(ball(12, 9), plums[2], [0.17, 0.24, 0.02], [0, 0, -0.5], [0.06, 0.105, 0.065]),
    ...[-0.1, 0, 0.1].flatMap((x, i) => [piece(new THREE.ConeGeometry(0.04, 0.17, 7), 0xf0d2a0, [x * 1.15, 0.5 - Math.abs(x) * 0.5, 0], [0, 0, -x * 3]), piece(new THREE.ConeGeometry(0.032, 0.12, 7), 0xf0d2a0, [x, 0.36 - i * 0.0, 0.15], [1.4, 0, -x * 2])]),
    ...placed(thistle(0.05, 7), [0, 0.2, 0.12], [1.3, 0, 0]),
  ]) };
}
