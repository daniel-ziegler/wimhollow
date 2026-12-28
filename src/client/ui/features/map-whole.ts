// On the prototype and test copies everyone's map shows all of the land from the start, with every place marked, so that it is easy to look things over.
// The live game's address never does, whatever was merged to it: there the map shows only what you have seen. It changes only what this browser draws, so nobody counts as having been anywhere.
import { marketOf } from '../../../rules/market';
import { middleOfSquare, pastOf, SQUARE, squareAt } from '../../../rules/features/map';
import type { WorldMap } from '../../../rules/map';
import { mountainOf } from '../../../rules/mountain';
import { takesNotes } from '../../../rules/notes';
import { query } from '../../address';

/** `?explore` in the address hides it there too, to try the map as players have it. */
export const WHOLE = takesNotes(location.hostname) && !query.has('explore');

const all = new WeakMap<WorldMap, readonly number[]>();
/** Every square with land in it, and the sea close to it. */
export function squaresOf(map: WorldMap): readonly number[] {
  let squares = all.get(map);
  if (squares) return squares;
  const { size, wild, mountain, market } = map, found: number[] = [], first = mountain ? -pastOf(mountain) : 0, shape = mountain ? mountainOf(map) : null;
  const isLand = (x: number, z: number) => {
    if (market && marketOf(market).has(x, z)) return true;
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
