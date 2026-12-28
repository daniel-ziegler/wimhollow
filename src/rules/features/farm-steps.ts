// What comes first in farming and cooking: the goals that lead people into it once they are past the first trail. client/goals.ts has their words, and Wim says a word as they begin.
// Each person does them by themselves. Whatever they have done already, in any order, is left out.
import type { Adventure } from '../adventure';
import { CROP_IDS, PLANTER_SEEDS } from '../crops';
import { stepOf } from '../station';
import type { Player } from '../world';
import { hasPut } from './bag';
import { hasBook, skillOf } from './cooking';
import { hasWatered } from './farming';
import { ownStep } from './guide-steps';
import { hasFound } from './wild-crops';

/** In this order. pick: a plant that grows wild, which brings the first seed. book: the recipe book beside the ruin, which begins with how all of it works. grow: the cooking station's next step. */
export const FARM_STEPS = ['pick', 'plant', 'water', 'book', 'cook', 'grow'] as const;
export type FarmStep = (typeof FARM_STEPS)[number];
const IS_DONE: Readonly<Record<FarmStep, (adventure: Adventure, player: Player) => boolean>> = {
  pick: (a, p) => CROP_IDS.some(crop => hasFound(a, p, crop)),
  plant: (a, p) => PLANTER_SEEDS.some(seed => hasPut(a, p, seed)),
  water: hasWatered,
  book: hasBook,
  cook: (a, p) => skillOf(a, p).made.length > 0,
  // The station is everyone's.
  grow: a => a.thingsOf('cooking_fire').some(fire => stepOf(fire) > 1),
};
/** What this person could do next, 'done' after all of it, or null where it hasn't begun: on the first trail and in worlds without one. */
export function farmStep(adventure: Adventure, player: Player): FarmStep | 'done' | null {
  if (!adventure.gear || !adventure.intro || ownStep(adventure, player) !== 'done') return null;
  return FARM_STEPS.find(step => !IS_DONE[step](adventure, player)) ?? 'done';
}
