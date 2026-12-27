// What people can eat, in worlds with gear, and what it does for them. The server and the browser both work with this.
import type { ItemId } from './items';

/** To add one, such as a dish, give it a line here. Everything else follows from it: eating, the words and the countdown. Health that comes back bit by bit: `heals` every `each` milliseconds, for `lasts` milliseconds. */
export interface Food { heals: number; each: number; lasts: number }
export const FOODS = {
  /** One heart in all. A Bloom Staff gives a friend nearly as much in one cast. */
  starberry: { heals: 2, each: 2000, lasts: 20_000 },
} as const satisfies { readonly [I in ItemId]?: Food };
export type FoodId = keyof typeof FOODS;
export const isFood = (item: unknown): item is FoodId => typeof item === 'string' && Object.hasOwn(FOODS, item);
/** What it does, in words, for the tooltip and for whoever eats it. */
export function foodSays(id: FoodId): string {
  const { heals, each, lasts }: Food = FOODS[id];
  return `Heals ${heals * lasts / each} health over ${lasts / 1000} s, also in a fight.`;
}
