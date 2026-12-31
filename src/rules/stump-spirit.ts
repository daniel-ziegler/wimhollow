// The grumpy old spirit that sleeps on a hollow stump at the edge of the Mushroom Hollow. What people do with it is in features/stump-spirit.ts.
import { hasCook } from './cook';
import type { WorldMap } from './map';

/** The middle of its stump, in a clearing of the Near Woods about 65 tiles from the cook, with nothing in front that would hide it. Only on the land that has the cook. */
export const SPIRIT_AT = { x: 206.3, z: 275.6 } as const;
export const hasSpirit = (map: Pick<WorldMap, 'divided' | 'mountain'>) => hasCook(map);
