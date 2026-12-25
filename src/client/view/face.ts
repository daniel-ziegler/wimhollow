// The faces of the forest's creatures: big glossy eyes with petals for brows, on an egg-shaped head. In any units.
import * as THREE from 'three';
import { INK } from './palette';
import { bare, part, put } from './shapes';

type Three = readonly [number, number, number];
const FLAT: Three = [0, 0, 0];
export const ball = (wide = 14, high = 10) => new THREE.SphereGeometry(1, wide, high);
export const piece = (shape: THREE.BufferGeometry, color: number, at: Three = FLAT, turn: Three = FLAT, size: Three = [1, 1, 1]) => part(put(shape, at, turn, size), color);
/** A mark on a surface, without an ink line. */
export const spot = (color: number, at: Three, size: Three) => bare(piece(ball(), color, at, FLAT, size));

/** An egg with its middle at `at` and these half widths. */
export interface Egg { at: Three; size: Three }
/** Puts parts made around 0, looking along +z, onto the front of an egg: x and y from its middle, `out` from its skin. */
export function onEgg({ at, size: [wide, tall, deep] }: Egg, x: number, y: number, out: number, parts: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  const z = Math.sqrt(Math.max(0, 1 - (x / wide) ** 2 - (y / tall) ** 2)) * deep, n = new THREE.Vector3(x / wide ** 2, y / tall ** 2, z / deep ** 2).normalize();
  return parts.map(p => put(p, [at[0] + x + n.x * out, at[1] + y + n.y * out, at[2] + z + n.z * out], [-Math.asin(n.y), Math.atan2(n.x, n.z), 0]));
}
/** One eye around 0, `w` and `h` from its middle to its edge. The iris is lightest at the bottom, in `glint`. */
export const eye = (w: number, h: number, iris: number, glint: number, pupil = 0.62): THREE.BufferGeometry[] => [
  piece(ball(24, 16), INK, FLAT, FLAT, [w, h, w * 0.42]), spot(iris, [0, -h * 0.1, w * 0.14], [w * 0.84, h * 0.8, w * 0.35]), spot(glint, [0, -h * 0.42, w * 0.22], [w * 0.52, h * 0.34, w * 0.29]),
  spot(INK, [0, h * 0.1, w * 0.26], [w * pupil, h * pupil, w * 0.29]), spot(0xffffff, [-w * 0.3, h * 0.34, w * 0.473], [w * 0.29, h * 0.27, w * 0.12]), spot(0xffffff, [w * 0.34, -h * 0.3, w * 0.467], [w * 0.12, h * 0.11, w * 0.083]),
];
/** A calmer eye: dark, with one light and only a thin rim of color. */
export const calmEye = (w: number, h: number, iris: number): THREE.BufferGeometry[] => [
  piece(ball(24, 16), INK, FLAT, FLAT, [w, h, w * 0.4]), spot(iris, [0, -h * 0.12, w * 0.14], [w * 0.8, h * 0.76, w * 0.33]), spot(INK, [0, h * 0.1, w * 0.26], [w * 0.62, h * 0.62, w * 0.29]),
  spot(0xfff6e6, [-w * 0.26, h * 0.36, w * 0.46], [w * 0.25, h * 0.23, w * 0.1]),
];
/** A petal along +y from 0, one long and two wide before `size`. */
export const petal = (sides = 10, rows = 6) => new THREE.SphereGeometry(1, sides, rows).translate(0, 1, 0).scale(1, 0.5, 1);
