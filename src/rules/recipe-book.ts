// The recipe book that lies beside the ruin near the start, in worlds with gear. On land with the mushroom cook it is an item from them instead, see features/cook.ts. Whoever reads it has the Cooking page in their bag from then on, see features/cooking.ts.
import type { DishId } from './dishes';
import { fromRuin } from './features/ruin';
import type { Land } from './land';
import type { Spot } from './spots';

/** The dishes that are in it from the beginning: easy ones for the first pot, the closest plant first, because the goal for a first dish begins with that. */
export const BASICS: readonly DishId[] = ['dewberry_compote', 'heartbeet_soup', 'bilberry_bowl', 'lantern_soup'];
/** What the book tells whoever opens a station that has grown this far, so that there is something to make in the pan and the oven at once. */
export const WITH_STEP: readonly (readonly DishId[])[] = [BASICS, ['star_salad', 'glazed_carrots', 'squash_roast'], [], ['cloudberry_crumble']];
/** Seen from the ruin's middle, the first of these with room. All are in front of the heaped ground around it, which would cover the book. */
const BESIDE: readonly (readonly [x: number, z: number])[] = [[-2.6, 4.4], [2.6, 4.4], [-4, 4.2], [4, 4.2], [0, 5], [-5.6, 1.5], [5.6, 1.5]];
/** Where it lies, or null where something is in the way everywhere. */
export function bookSpot(land: Land, ruin: Spot): Spot | null {
  const clear = (p: Spot) => land.isFree(p.x, p.z, 0.45) && [...land.things.values()].every(t => t.kind === 'pickup' || Math.hypot(t.x - p.x, t.z - p.z) > 1);
  return BESIDE.map(([x, z]) => fromRuin(ruin, x, z)).find(clear) ?? null;
}
