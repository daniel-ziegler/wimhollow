// What each person has seen of the land, which fills in their map. Only this is kept here: the browser draws the map, see client/ui/features/map.ts.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import type { Feature } from './feature';

/** The map fills in by squares of this many tiles. */
export const SQUARE = 8;
/** Squares are numbered by row and column, so that their numbers stay the same when the land gets wider. */
const ROW = 1000;
export const squareAt = (x: number, z: number) => Math.floor(z / SQUARE) * ROW + Math.floor(x / SQUARE);
/** The middle of a square, in tiles. */
export const middleOfSquare = (square: number) => ({ x: (square % ROW + 0.5) * SQUARE, z: (Math.floor(square / ROW) + 0.5) * SQUARE });

/** Squares someone has seen. all: these are all of them, and otherwise they are new ones. */
export type MapNews = { seen: number[]; all: boolean };

const note = (adventure: Adventure, player: Player) => `map:${adventure.key(player)}`;
/** at: the square they were in last. */
const walks = new WeakMap<Player, { seen: Set<number>; at: number }>();

/** The square someone is in and those up to two away, without the corners. That is about what fits on a screen that is zoomed out. */
function around(square: number, size: number): number[] {
  const x = square % ROW, z = Math.floor(square / ROW), last = Math.ceil(size / SQUARE) - 1, found: number[] = [];
  for (let b = Math.max(0, z - 2); b <= Math.min(last, z + 2); b++) for (let a = Math.max(0, x - 2); a <= Math.min(last, x + 2); a++) if (Math.abs(a - x) + Math.abs(b - z) < 4) found.push(b * ROW + a);
  return found;
}

export const map: Feature = {
  joined(adventure, player) {
    const saved = adventure.recall(note(adventure, player)), seen = new Set(Array.isArray(saved) ? saved.filter(n => typeof n === 'number') : []);
    walks.set(player, { seen, at: -1 });
    adventure.news('map', { seen: [...seen], all: true } satisfies MapNews, player);
  },
  step(adventure) {
    for (const player of adventure.players.values()) {
      const walk = walks.get(player), at = squareAt(player.x, player.z);
      if (!walk || walk.at === at) continue;
      walk.at = at;
      const fresh = around(at, adventure.land.map.size).filter(square => !walk.seen.has(square));
      if (!fresh.length) continue;
      for (const square of fresh) walk.seen.add(square);
      // One row, and only when someone sees new land, so it is written a few hundred times at most for each person.
      adventure.remember(note(adventure, player), [...walk.seen]);
      adventure.news('map', { seen: fresh, all: false } satisfies MapNews, player);
    }
  },
};
