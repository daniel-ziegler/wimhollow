// On the prototype and test copies everyone's map shows all of the land from the start, with every place marked, so that it is easy to look things over.
// The live game's address never does, whatever was merged to it: there the map shows only what you have seen. It changes only what this browser draws, so nobody counts as having been anywhere.
import type { Coast } from '../../../rules/coast';
import { noise } from '../../../rules/forest';
import { marketOf } from '../../../rules/market';
import { middleOfSquare, pastOf, SQUARE, squareAt } from '../../../rules/features/map';
import type { WorldMap } from '../../../rules/map';
import { mountainOf } from '../../../rules/mountain';
import { takesNotes } from '../../../rules/notes';
import { query } from '../../address';

/** `?explore` in the address hides it there too, to try the map as players have it. */
export const WHOLE = takesNotes(location.hostname) && !query.has('explore');

/** How much cloud there is on the map. Its edge over the sea goes up and down, as in the world. */
export function cloudOf(coast: Coast, x: number, z: number): number {
  const by = 22 * (noise(x / 14 + 40, z / 14 + 40, 882) - 0.5) + 9 * (noise(x / 5 + 40, z / 5 + 40, 883) - 0.5);
  return coast.misty(x + by, z + by);
}

const all = new WeakMap<WorldMap, readonly number[]>();
/** Every square with land in it, the sea close to it, and all the clouds between the start and the larger mountain. */
export function squaresOf(map: WorldMap): readonly number[] {
  let squares = all.get(map);
  if (squares) return squares;
  const { size, wild, mountain, market } = map, found: number[] = [], first = mountain ? -pastOf(mountain) : 0, shape = mountain ? mountainOf(map) : null;
  const isLand = (x: number, z: number) => {
    if (market && marketOf(market).has(x, z)) return true;
    // As uneven on the far side as clouds are, so that they never end in a straight line.
    if (wild?.coast?.clouds && cloudOf(wild.coast, x, z) > 0.5 && wild.coast.land(x, z) > -36 - 44 * noise(x / 16 + 40, z / 16 + 40, 881)) return true;
    if (shape?.isBeyond(x, z)) return shape.roomAt(x, z) > 0;
    return (wild?.apron ? x > -100 && z > -100 && x + z > -60 : x >= 0 && z >= 0) && x < size && z < size && (!wild?.coast || wild.coast.land(x, z) > -6);
  };
  for (let z = first; z < size; z += SQUARE) for (let x = first; x < size; x += SQUARE) {
    const square = squareAt(x, z), middle = middleOfSquare(square);
    if ([-3, 0, 3].some(a => [-3, 0, 3].some(b => isLand(middle.x + a, middle.z + b)))) found.push(square);
  }
  all.set(map, squares = found);
  return squares;
}
