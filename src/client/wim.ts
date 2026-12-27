// How far out of its lantern Wim is, as this browser shows it. Whoever is here when someone lights the lantern sees it come out, and everyone who comes later finds it there.
// view/features/wim.ts draws it, and ui/features/wim.ts lets people talk to it once it is out.
import { FLAG } from '../rules/features/grove';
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
/** The same for the first puzzle, which the flag comes to once Wim is out, or on the longer first trail some steps later. */
export function sinceLesson(game: Game): number {
  const lantern = lanternOf(game.land.things.values());
  if (lantern?.state.waits === undefined) return sinceLit(game);
  const waits = lantern.state.waits === true || lantern.state.lit !== true, before = lessons.get(game), now = performance.now();
  if (!before || before.waits !== waits) lessons.set(game, { waits, at: before ? now : -Infinity });
  return waits ? 0 : now - lessons.get(game)!.at + OUT_AFTER - FLAG.wait;
}
const lessons = new WeakMap<Game, { waits: boolean; at: number }>();
export const isOut = (game: Game) => sinceLit(game) >= OUT_AFTER;
