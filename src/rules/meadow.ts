// The smallest land there is: open grass with nothing on it, for trying one thing at a time. The page only makes what stands on a land,
// so whatever is added here makes every test link slower. Nobody's save stands on it.
import { forest, noise } from './forest';
import type { Tile, WorldMap } from './map';
import { withoutLake } from './wider-land';

const SIZE = 64, MIDDLE = { x: SIZE / 2, z: SIZE / 2 };
/** One thicket out of sight of the middle, for what tall plants do. */
export const FERNS = { x: 14, z: 46 };
/** A pond beside them, for what blows do to water. Whoever stands between the two has both in the picture. */
const POND = { x: 23.6, z: 49.2, radius: 2.9 };
/** wet: with the pond. Lands that are made out of this one have water of their own. */
export function meadow(wet = false): WorldMap {
  const { wild, solids: _, ...land } = withoutLake(forest(20261227, SIZE), MIDDLE);
  const shore = wet ? (x: number, z: number) => Math.hypot(x - POND.x, z - POND.z) - POND.radius + (noise(x * 0.6, z * 0.6, 77) - 0.5) * 0.9 : () => 99;
  return { ...land, tiles: land.tiles.map((_, i): Tile => (shore((i % SIZE) + 0.5, Math.floor(i / SIZE) + 0.5) < -0.1 ? 'water' : 'grass')), scenery: [], spawn: MIDDLE, wild: { ...wild!, path: () => 99, shore, woods: () => 0, scenery: () => [], plain: true, ferns: (x: number, z: number) => Math.hypot(x - FERNS.x, z - FERNS.z) < 6.5 }, empty: true };
}
