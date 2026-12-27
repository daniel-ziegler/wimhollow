// The painted stones of the ruin: three pictures of it as the camera sees it. "node scripts/rocks/paint.mjs walls floor tablet" paints them again.
import * as THREE from 'three';
import { decoded, onChip } from '../decoded';
import floor from './floor.webp';
import tablet from './tablet.webp';
import walls from './walls.webp';

/** Where the camera always is, and what is right and up on the screen from there. The same as `lookFrom` in forest/forest.ts. */
export const LOOK_FROM = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(50), THREE.MathUtils.degToRad(42));
export const RIGHT = new THREE.Vector3(LOOK_FROM.z, 0, -LOOK_FROM.x).normalize(), UP = LOOK_FROM.clone().cross(RIGHT);

/** How far each picture reaches from the middle of the ruin, in tiles on the screen: left, bottom, right and top. `sharp` is how many points it has for each tile. The tablet has most, because people read it from close by. */
export const FRAMES = {
  walls: { frame: [-4.8, -2.75, 4.95, 4.1], sharp: 210 }, floor: { frame: [-3.3, -2.3, 4.2, 2.2], sharp: 150 }, tablet: { frame: [-1, -0.05, 1.22, 2.45], sharp: 440 },
} as const;

/** The pictures, once the graphics chip has them all. */
export async function ruinPictures() {
  const load = async (url: string) => { const t = await decoded(url, true, true); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const all = await Promise.all([walls, floor, tablet].map(load)), [w, f, t] = all;
  await onChip(all);
  return { walls: w!, floor: f!, tablet: t! };
}
