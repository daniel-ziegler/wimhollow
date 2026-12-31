// All the shapes of an old fence puzzle that take long to make. A worker makes them while somebody walks there (../crop-worker.ts), and without one they are made in small parts.
import type { Garden } from '../../../rules/features/puzzle-board';
import { clods, disc, discSlowly, flagWayOf, goalFlag, keep, SAYS, staff, stoneMouse, tablet } from './ancient';
import { finished } from '../ahead';
import { keepPortals, portalsSlowly } from './portals';

/** What all old ones share. */
let shares: { mouse: ReturnType<typeof stoneMouse>; staff: ReturnType<typeof staff> } | null = null;
export const oldShapes = () => (shares ??= { mouse: stoneMouse(), staff: staff() });
/** The flags at their goals, one for each way they are made. */
const goals = new Map<string, ReturnType<typeof goalFlag>>(), wayOf = (garden: Garden) => { const way = flagWayOf(garden); return { way, id: `${way.side} ${way.taller}` }; };
export function goalFor(garden: Garden) {
  const { way, id } = wayOf(garden);
  let goal = goals.get(id);
  if (!goal) goals.set(id, goal = goalFlag(way));
  return goal;
}
/** All that it needs, with its round stone at the end. */
export function* oldSlowly(garden: Garden) {
  oldShapes(); yield; goalFor(garden); yield; clods(); yield; tablet(SAYS.fence); yield;
  if (garden.board.tunnel) yield* portalsSlowly();
  return yield* discSlowly(garden);
}
/** The same at once, for the worker. */
export const oldGarden = (garden: Garden) => ({ shares: oldShapes(), goal: goalFor(garden), clods: clods(), words: tablet(SAYS.fence), portals: garden.board.tunnel ? finished(portalsSlowly()) : null, stone: disc(garden) });
export type OldGarden = ReturnType<typeof oldGarden>;
/** Keeps what the worker made. Returns the round stone. */
export function keepOld(garden: Garden, made: OldGarden) {
  shares ??= made.shares; keep(SAYS.fence, made.words, made.clods);
  const { id } = wayOf(garden); if (!goals.has(id)) goals.set(id, made.goal);
  if (made.portals) keepPortals(made.portals);
  return made.stone;
}
