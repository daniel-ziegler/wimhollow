// The rocks of the waterfall and of its spring are painted ahead, as the camera sees them, with a second picture that says how near each point is.
// So all of them together cost as much as one flat card. "node scripts/rocks/paint.mjs falls fallsDepth spring springDepth water" paints them again,
// and works out how the water runs over them, after any change to rules/waterfall.ts or scripts/rocks/falls.js.
import * as THREE from 'three';
import { fallsAt, SPRING } from '../../../rules/waterfall';

const from = (u: number, v: number) => { const { x, z } = fallsAt(u, v); return new THREE.Vector3(x, 0, z); };
/** What each picture is measured from, and how far it reaches from there on the screen, in tiles: left, bottom, right and top. */
export const FRAMES = {
  falls: { middle: from(0, 0), frame: [-6.6, -1.9, 7.2, 5.1] }, spring: { middle: from(SPRING.u, SPRING.v), frame: [-4.6, -2.4, 4.6, 3.6] },
} as const;
/** Points for each tile, in the pictures and in those of how near it is. */
export const SHARP = 150, SHARP_DEPTH = 60;
/** The nearest and furthest that a rock can be from the middle, toward the camera, in tiles. */
export const REACH = 4;
/** Straight pieces along each side of a chunk where the ground isn't flat. */
export const PIECES = 48;
