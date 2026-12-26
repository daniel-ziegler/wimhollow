// The faces of all creatures, in the simple style that Becca chose: eyes that are almost all pupil with a thin white rim, evenly lit, and a small
// soft brow only on what is cross. On an egg-shaped head, in any units.
import * as THREE from 'three';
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
/** The color of eyes, mouths and other small marks on a face. */
export const MARK = 0x5f3f48;
/** Catches the light evenly, so that no hard edge of shade runs across a face. `share` is how evenly, from 0 to 1. */
export function even(shape: THREE.BufferGeometry, share = 0.75) {
  const n = shape.getAttribute('normal'), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i).lerp(up, share).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return shape;
}
/** One eye around 0: almost all pupil, with a thin white rim. `w` and `h` are the room it has from its middle, and it fills two thirds of that. */
export function eye(w: number, h: number): THREE.BufferGeometry[] {
  const wide = w * 0.65, high = h * 0.66, rim = high * 0.17;
  const flat = (color: number, z: number, size: Three) => bare(even(piece(ball(28, 18), color, [0, 0, z], FLAT, size), 0.9));
  return [flat(0xffffff, wide * 0.05, [wide, high, wide * 0.2]), flat(MARK, wide * 0.12, [wide - rim, high - rim, wide * 0.24])];
}
/** A small, soft brow over the eye of what is cross, in a color close to its own. `side` is -1 or 1, and `cross` tilts it further. */
export const softBrow = (w: number, h: number, side: number, color: number, cross: boolean) => piece(petal(), color, [side * w * 0.56, h * (cross ? 1.02 : 0.98), w * 0.2], [-0.12, 0, side * (cross ? 2.05 : 1.82)], [w * 0.17, w * 1.12, w * 0.17]);
/** A petal along +y from 0, one long and two wide before `size`. */
export const petal = (sides = 10, rows = 6) => new THREE.SphereGeometry(1, sides, rows).translate(0, 1, 0).scale(1, 0.5, 1);
