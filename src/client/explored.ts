// Which squares of the land you have seen, as the rules last told this browser. Nothing else is on your map.
import { type MapNews, squareAt } from '../rules/features/map';
import type { Game } from './game';

const all = new WeakMap<Game, Set<number>>();
/** The numbers of the squares, see rules/features/map.ts. */
export function exploredOf(game: Game): ReadonlySet<number> {
  let seen = all.get(game);
  if (!seen) all.set(game, seen = new Set());
  return seen;
}
export function hearExplored(game: Game, news: MapNews) {
  const seen = news.all ? new Set<number>() : new Set(exploredOf(game));
  for (const square of news.seen) seen.add(square);
  all.set(game, seen);
}
export const isExplored = (game: Game, { x, z }: { x: number; z: number }) => exploredOf(game).has(squareAt(x, z));
