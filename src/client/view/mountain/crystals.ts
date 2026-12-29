// The crystals of the ravine shine in the dark, each in its own color. They are part of the painted land, so this only knows where they stand.
import { fromMountain } from '../../../rules/mountain';
import { LAMPLIGHT, type Lamp } from '../sky';
import list from './crystals.json';

const COLORS = [LAMPLIGHT.violet, LAMPLIGHT.blue, LAMPLIGHT.pink] as const;
/** The larger one is, the further it shines, so that there is night between them. Each is right and down in the mountain's tiles, how high the ground is, how large, and which color. Written down from the `cluster` calls of concept/biome-climb-crystal.js, so do that again after the ravine was painted anew. */
export const CRYSTAL_LAMPS: readonly Lamp[] = (list as unknown as readonly (readonly [u: number, v: number, y: number, size: number, color: number])[])
  .map(([u, v, y, size, color]) => ({ ...fromMountain(u, v), y: y + size * 0.8, wide: 0.5 + size * 2, color: COLORS[color]! }));
