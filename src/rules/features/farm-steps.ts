// What comes first in farming and cooking: the goals that lead people into it once they are past the first trail. client/goals.ts has their words, and Wim says a word as they begin.
// Each person does them by themselves. Whatever they have done already, in any order, is left out.
import type { Adventure } from '../adventure';
import { CROP_IDS, PLANTER_SEEDS } from '../crops';
import { stepOf } from '../station';
import type { Player } from '../world';
import { hasPut } from './bag';
import { hasCook } from '../cook';
import { knowsCooking } from './cook-stage';
import { hasBook, skillOf } from './cooking';
import { hasWatered, waitsRipe } from './farming';
import { ownStep } from './guide-steps';
import { hasFound } from './wild-crops';

/** In this order. The first dish teaches the pail, so water comes after it: it only makes plants grow faster, and nobody needs it to begin. pick: a plant that grows wild, which brings the first seed. book: the recipe book, from the cook in the Mushroom Hollow or beside the ruin where there is none, which begins with how all of it works. grow, kitchen, oven: the cooking station's second, third and last step. */
export const FARM_STEPS = ['pick', 'plant', 'book', 'cook', 'water', 'grow', 'kitchen', 'oven'] as const;
/** Whoever has just got their fire from the cook in the Mushroom Hollow cooks on it first. */
const AFTER_COOK = ['cook', ...FARM_STEPS.filter(step => step !== 'cook')] as const;
/** harvest: the first plant that they grew. It takes a while to grow, so this comes in between the others once it is ripe, and nobody waits for it. */
export type FarmStep = (typeof FARM_STEPS)[number] | 'harvest';
const hasStation = (adventure: Adventure, step: number) => adventure.thingsOf('cooking_fire').some(fire => stepOf(fire) >= step);
const IS_DONE: Readonly<Record<(typeof FARM_STEPS)[number], (adventure: Adventure, player: Player) => boolean>> = {
  // Or they have a seed from a friend.
  pick: (a, p) => CROP_IDS.some(crop => hasFound(a, p, crop)) || PLANTER_SEEDS.some(seed => a.bag(p)[seed] || hasPut(a, p, seed)),
  plant: (a, p) => PLANTER_SEEDS.some(seed => hasPut(a, p, seed)),
  water: hasWatered,
  book: hasBook,
  cook: (a, p) => skillOf(a, p).made.length > 0,
  // The station is everyone's.
  grow: a => hasStation(a, 2),
  kitchen: a => hasStation(a, 3),
  oven: a => hasStation(a, 4),
};
/** What this person could do next, 'done' after all of it, or null where it hasn't begun: on the first trail and in worlds without one. */
export function farmStep(adventure: Adventure, player: Player): FarmStep | 'done' | null {
  if (!adventure.gear || !adventure.intro || ownStep(adventure, player) !== 'done' || !knowsCooking(adventure, player)) return null;
  if (waitsRipe(adventure, player)) return 'harvest';
  return (hasCook(adventure.land.map) ? AFTER_COOK : FARM_STEPS).find(step => !IS_DONE[step](adventure, player)) ?? 'done';
}
