import type { Feature } from './feature';
/** The way from the cave to the camera, in radians. */
export const FRONT = 0.733;
const AT = { x: 234.5, z: 190.7 };
export const cave: Feature = {
  gear: true,
  open(adventure) {
    if (!adventure.land.map.divided) return;
    for (let x = -4.2; x <= 4.2; x += 0.9) for (let z = -4.2; z <= 3.6; z += 0.9) adventure.clearGround(AT.x + x * Math.cos(FRONT) + z * Math.sin(FRONT), AT.z - x * Math.sin(FRONT) + z * Math.cos(FRONT));
  },
};
