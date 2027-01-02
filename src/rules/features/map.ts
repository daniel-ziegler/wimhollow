// What each person has seen of the land, which fills in their map. Only this is kept here: the browser draws the map, see client/ui/features/map.ts.
import type { Adventure } from '../adventure';
import type { WorldMap } from '../map';
import type { Player } from '../world';
import type { Feature } from './feature';

/** The map fills in by squares of this many tiles. */
export const SQUARE = 8;
/** Squares are numbered by row and column, so that their numbers stay the same when the land gets wider. Those of the mountain are below 0. */
const ROW = 1000;
const placeOf = (square: number) => { const row = Math.floor((square + ROW / 2) / ROW); return { x: square - row * ROW, z: row }; };
/** The mountain lies up to this many tiles past the first corner of the land, or the larger one. */
export const pastOf = (mountain: WorldMap['mountain']) => (mountain === 'climb' ? 400 : 160);
export const squareAt = (x: number, z: number) => Math.floor(z / SQUARE) * ROW + Math.floor(x / SQUARE);
/** The middle of a square, in tiles. */
export const middleOfSquare = (square: number) => { const { x, z } = placeOf(square); return { x: (x + 0.5) * SQUARE, z: (z + 0.5) * SQUARE }; };

/** Squares someone has seen. all: these are all of them, and otherwise they are new ones. */
export type MapNews = { seen: number[]; all: boolean };

const note = (adventure: Adventure, player: Player) => `map:${adventure.key(player)}`;
/** From this near, in tiles, the middle of a square counts as seen. That is about what fits on a screen, so that nothing is on the map before it was in sight. */
const SIGHT = 14;
/** Looked at again after this many tiles, so that it is saved seldom. */
const LOOKS = 4;
/** What somebody saw is written down together, in milliseconds. Four people on new land wrote up to four times a second, and Cloudflare holds back what it tells everyone until each write is safe. Whoever a crash catches only sees these few squares again. */
const SAVES = 5000;
/** at: where they were when that was last looked at. save: when what is new gets written down, if there is any. */
const walks = new WeakMap<Player, { seen: Set<number>; at: string; save?: number }>();
/** The squares that are on someone's map. */
export const seenBy = (player: Player): ReadonlySet<number> => walks.get(player)?.seen ?? new Set();
/** Whether this spot is on someone's map. */
export const hasSeen = (player: Player, { x, z }: { x: number; z: number }): boolean => walks.get(player)?.seen.has(squareAt(x, z)) ?? false;

/** The same from what is saved, also before they have joined. */
export function isOnSavedMap(adventure: Adventure, player: Player): (at: { x: number; z: number }) => boolean {
  const saved = adventure.recall(note(adventure, player)), seen = new Set<unknown>(Array.isArray(saved) ? saved : []);
  return ({ x, z }) => seen.has(squareAt(x, z));
}

/** The squares that someone at this spot sees. */
function around(at: { x: number; z: number }, { size, mountain }: WorldMap): number[] {
  const { x, z } = placeOf(squareAt(at.x, at.z)), first = mountain ? -pastOf(mountain) / SQUARE : 0, last = Math.ceil(size / SQUARE) - 1, found: number[] = [];
  for (let b = Math.max(first, z - 2); b <= Math.min(last, z + 2); b++) for (let a = Math.max(first, x - 2); a <= Math.min(last, x + 2); a++) if (Math.hypot((a + 0.5) * SQUARE - at.x, (b + 0.5) * SQUARE - at.z) < SIGHT) found.push(b * ROW + a);
  return found;
}

/** Puts all the land that fits on someone's map, for a stage. */
export function hasWalked(adventure: Adventure, player: Player, fits: (x: number, z: number) => boolean) {
  const { size, mountain } = adventure.land.map, first = mountain ? -pastOf(mountain) / SQUARE : 0, last = Math.ceil(size / SQUARE), seen = new Set(seenBy(player));
  for (let z = first; z < last; z++) for (let x = first; x < last; x++) if (fits((x + 0.5) * SQUARE, (z + 0.5) * SQUARE)) seen.add(z * ROW + x);
  const walk = walks.get(player);
  if (walk) { walk.seen = seen; walk.save = undefined; }
  adventure.remember(note(adventure, player), [...seen]);
}

/** One row, and only after someone saw new land. */
function save(adventure: Adventure, player: Player) {
  const walk = walks.get(player);
  if (walk?.save === undefined) return;
  walk.save = undefined;
  adventure.remember(note(adventure, player), [...walk.seen]);
}

export const map: Feature = {
  joined(adventure, player) {
    const saved = adventure.recall(note(adventure, player)), seen = new Set(Array.isArray(saved) ? saved.filter(n => typeof n === 'number') : []);
    walks.set(player, { seen, at: '' });
    adventure.news('map', { seen: [...seen], all: true } satisfies MapNews, player);
  },
  step(adventure) {
    for (const player of adventure.players.values()) {
      const walk = walks.get(player);
      if (walk?.save !== undefined && adventure.now >= walk.save) save(adventure, player);
      const at = `${Math.floor(player.x / LOOKS)},${Math.floor(player.z / LOOKS)}`;
      if (!walk || walk.at === at) continue;
      walk.at = at;
      const fresh = around(player, adventure.land.map).filter(square => !walk.seen.has(square));
      if (!fresh.length) continue;
      for (const square of fresh) walk.seen.add(square);
      walk.save ??= adventure.now + SAVES;
      adventure.news('map', { seen: fresh, all: false } satisfies MapNews, player);
    }
  },
  left(adventure, player) { save(adventure, player); },
};
