// The round stone tops of the old spirits' puzzles. They come out of the ground, and whoever stands there is carried up with them. Only the picture knows about it: for the rules the ground stays flat, so people just walk off the side.
import * as THREE from 'three';

/** high: how high its top is, below 0 while it is in the ground. tilt: how much higher it is one tile further along x and along z, while it moves. */
export interface Disc { x: number; z: number; wide: number; high: number; tilt: { x: number; z: number } }
export const DISCS = new Set<Disc>();
/** For shadows, which lie on the top: the one that is nearest to the middle of the picture. */
export const DISC_VALUES = { uDisc: { value: new THREE.Vector4(0, 0, 0, 0) } };
export const DISC_GLSL = /* glsl */`uniform vec4 uDisc; float onDisc(vec2 p) { return distance(p, uDisc.xy) < uDisc.z ? max(0., uDisc.w) : 0.; }`;
/** Whoever steps off is down after this many tiles. */
const STEP = 0.22;
/** How high someone stands there, or 0 beside every disc. */
export function discAt(x: number, z: number): number {
  for (const { x: a, z: b, wide, high, tilt } of DISCS) {
    const far = Math.hypot(x - a, z - b);
    if (far < wide + STEP) return Math.max(0, high + tilt.x * (x - a) + tilt.z * (z - b)) * Math.min(1, (wide + STEP - far) / STEP);
  }
  return 0;
}
