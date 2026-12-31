// On the prototype and test copies everyone's map shows all of the land from the start, with every place marked, so that it is easy to look things over.
// The live game's address never does, whatever was merged to it: there the map shows only what you have seen. It changes only what this browser draws, so nobody counts as having been anywhere.
import type { Coast } from '../../../rules/coast';
import { noise } from '../../../rules/forest';
import { marketOf } from '../../market-place';
import { middleOfSquare, pastOf, SQUARE, squareAt } from '../../../rules/features/map';
import type { WorldMap } from '../../../rules/map';
import { CLIMB_BRIDGE, mountainOf, onMountain } from '../../../rules/mountain';
import { OURS, query } from '../../address';

/** The branch `dev`, where Tobias plays as a player does, so its map hides what nobody has seen. `?whole` shows all of it. */
const ON_DEV = !__TRY__ && location.hostname.startsWith('dev-wimhollow.') && !query.has('whole');
/** `?explore` in the address hides it there too, to try the map as players have it. */
export const WHOLE = OURS && !query.has('explore') && !ON_DEV;

/** In tiles: how far the clouds above the start show before anyone has been there, and how far they keep from the mountain. */
const HINT = { deep: 26, clear: 7 } as const;

/** How much cloud there is on the map. Its edge over the sea goes up and down, as in the world. */
export function cloudOf(coast: Coast, x: number, z: number): number {
  const by = 22 * (noise(x / 14 + 40, z / 14 + 40, 882) - 0.5) + 9 * (noise(x / 5 + 40, z / 5 + 40, 883) - 0.5);
  return coast.misty(x + by, z + by);
}

/** What squaresOf found: the worker that paints the map finds them too, which takes too long for the middle of a game. */
const all = new WeakMap<WorldMap, readonly number[]>();
export function foundSquares(map: WorldMap, squares: readonly number[] | null, hints: readonly number[]) { if (squares) all.set(map, squares); above.set(map, hints); }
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

const above = new WeakMap<WorldMap, readonly number[]>();
/** The clouds right above the start, with the near end of the bridge into them. Everyone has these on their map, so that it doesn't look as if the land ended there. Nothing of the mountain itself shows. */
export function hintsOf(map: WorldMap): readonly number[] {
  let squares = above.get(map);
  if (squares) return squares;
  const coast = map.wild?.coast, found: number[] = [];
  if (map.mountain === 'climb' && coast?.clouds) {
    const shape = mountainOf(map), first = -pastOf(map.mountain);
    for (let z = first; z < 140; z += SQUARE) for (let x = first; x < 190; x += SQUARE) {
      const square = squareAt(x, z), at = middleOfSquare(square), land = coast.land(at.x, at.z);
      if (land > 0 || land < -HINT.deep || cloudOf(coast, at.x, at.z) < 0.55) continue;
      // The pieces of the map are round and reach past their square, so the mountain has to be further away than that.
      const isMountain = [-1, 0, 1].some(a => [-1, 0, 1].some(b => { const p = { x: at.x + a * HINT.clear, z: at.z + b * HINT.clear }; return onMountain(p.x, p.z).v < CLIMB_BRIDGE.ends.v + 4 && shape.roomAt(p.x, p.z) > 0; }));
      if (!isMountain) found.push(square);
    }
  }
  above.set(map, squares = found);
  return squares;
}
