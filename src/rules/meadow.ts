// The smallest land there is: a meadow with some forest around it, for trying one thing at a time. It is made in a moment, and nobody's save stands on it.
import { forest } from './forest';
import { withGlade } from './mantis-glade';
import type { WorldMap } from './map';
import { withoutLake } from './wider-land';

const SIZE = 64, MIDDLE = { x: SIZE / 2, z: SIZE / 2 };
export function meadow(): WorldMap {
  const { mantis: _, ...land } = withGlade(withoutLake(forest(20261227, SIZE), MIDDLE), { ...MIDDLE, radius: 11 });
  return { ...land, empty: true };
}
