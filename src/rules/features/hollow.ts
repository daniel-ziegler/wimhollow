// The Mushroom Hollow.
import { VINE_ON_PATH } from '../hollow-wide';
import type { Feature } from './feature';

export const hollow: Feature = {
  /** Where the end of the third vine lay across the stone path, nothing stops people any more. Worlds from before get it too. */
  open(adventure) { if (adventure.land.map.divided) for (const id of VINE_ON_PATH) adventure.fell(id); },
};
