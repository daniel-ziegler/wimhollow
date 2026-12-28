// What people do that brings the next patches: enemies beaten with one on, and Shift. The steps themselves are in patch-steps.ts, which can't load combat.ts, because that one loads it.
import { KILLED } from './combat';
import type { Feature } from './feature';
import { foughtWith, lookAhead, shifted, tellSteps } from './patch-steps';
import { LET_GO } from './release';
import { hearTour } from './patch-tour';
import { trickle } from './teaching';

/** Each enemy counts once, however many people helped. */
const fallen = new WeakSet<object>();
KILLED.push((adventure, _, imp) => {
  if (fallen.has(imp) || adventure.land.map.empty) return;
  fallen.add(imp);
  for (const player of adventure.players.values()) if (imp.hitBy.has(adventure.key(player))) { foughtWith(adventure, player); trickle(adventure, player); }
});
LET_GO.push(shifted);

export const patchLessons: Feature = { gear: true, joined: tellSteps, step: lookAhead, ask: hearTour };
