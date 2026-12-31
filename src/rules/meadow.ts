// The smallest land there is: open grass with nothing on it, for trying one thing at a time. The page only makes what stands on a land,
// so whatever is added here makes every test link slower. Nobody's save stands on it.
import { forest } from './forest';
import type { WorldMap } from './map';
import { withoutLake } from './wider-land';

const SIZE = 64, MIDDLE = { x: SIZE / 2, z: SIZE / 2 };
export function meadow(): WorldMap {
  const { wild, solids: _, ...land } = withoutLake(forest(20261227, SIZE), MIDDLE);
  return { ...land, tiles: land.tiles.map(() => 'grass' as const), scenery: [], spawn: MIDDLE, wild: { ...wild!, path: () => 99, shore: () => 99, woods: () => 0, scenery: () => [], plain: true }, empty: true };
}
