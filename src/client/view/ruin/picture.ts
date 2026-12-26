// The painted stones of the ruin: three pictures of it as the camera sees it. "node scripts/rocks/paint.mjs walls floor tablet" paints them again.
import * as THREE from 'three';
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

/** The pictures, once they are all here. */
export async function ruinPictures() {
  const load = async (url: string) => { const t = await new THREE.TextureLoader().loadAsync(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = true; return t; };
  const [w, f, t] = await Promise.all([walls, floor, tablet].map(load));
  return { walls: w!, floor: f!, tablet: t! };
}
