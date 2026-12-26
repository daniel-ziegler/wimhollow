// How far out of its lantern Wim is, as this browser shows it. Whoever is here when someone lights the lantern sees it come out, and everyone who comes later finds it there.
// view/features/wim.ts draws it, and ui/features/wim.ts lets people talk to it once it is out.
import { lanternOf } from '../rules/features/wim';
import type { Game } from './game';

/** How long it takes to come out and float to its place, in milliseconds. */
export const OUT_AFTER = 4700;

/** Whether the lantern was lit when this browser last looked, and since when. */
const seen = new WeakMap<Game, { lit: boolean; at: number }>();

/** Milliseconds since the lantern was lit, 0 while it isn't, and Infinity when it was already lit as you came. */
export function sinceLit(game: Game): number {
  const lantern = lanternOf(game.land.things.values()), before = seen.get(game), now = performance.now();
  if (!lantern) return 0;
  const lit = lantern.state.lit === true;
  if (!before || before.lit !== lit) seen.set(game, { lit, at: before ? now : -Infinity });
  return lit ? now - seen.get(game)!.at : 0;
}
export const isOut = (game: Game) => sinceLit(game) >= OUT_AFTER;
