// What people can eat, in worlds with gear, and what it does for them. The server and the browser both work with this.
import type { ItemId } from './items';

/** To add one, such as a dish, give it a line here. Everything else follows from it: eating, the words and the countdown. Health that comes back bit by bit: `heals` every `each` milliseconds, for `lasts` milliseconds. */
export interface Food { heals: number; each: number; lasts: number }
export const FOODS = {
  /** One heart in all. A Wooden Staff gives a friend nearly as much in one cast. */
  starberry: { heals: 2, each: 2000, lasts: 20_000 },
  // Dishes, see dishes.ts. Three star berries in one salad work three times as hard as one.
  star_salad: { heals: 6, each: 2000, lasts: 20_000 },
  /** Chopped on the beat. */
  fine_star_salad: { heals: 7, each: 2000, lasts: 20_000 },
  meadow_tart: { heals: 3, each: 2000, lasts: 40_000 },
  three_berry_pie: { heals: 3, each: 2000, lasts: 20_000 },
  silk_soup: { heals: 2, each: 2000, lasts: 30_000 },
  // What these do besides is an idea so far, see dishes.ts.
  dewberry_compote: { heals: 4, each: 2000, lasts: 20_000 },
  cloudberry_crumble: { heals: 5, each: 2000, lasts: 20_000 },
  roasted_squash: { heals: 4, each: 2000, lasts: 20_000 },
  morel_skewers: { heals: 5, each: 2000, lasts: 20_000 },
  glowcap_broth: { heals: 2, each: 2000, lasts: 20_000 },
  stuffed_squash: { heals: 5, each: 2000, lasts: 20_000 },
  lantern_soup: { heals: 3, each: 2000, lasts: 20_000 },
  wartlock_stew: { heals: 5, each: 2000, lasts: 20_000 },
  cloud_pudding: { heals: 4, each: 2000, lasts: 20_000 },
} as const satisfies { readonly [I in ItemId]?: Food };
export type FoodId = keyof typeof FOODS;
export const isFood = (item: unknown): item is FoodId => typeof item === 'string' && Object.hasOwn(FOODS, item);
/** All the health that it gives. */
export const healsInAll = (id: FoodId): number => { const { heals, each, lasts }: Food = FOODS[id]; return heals * lasts / each; };
/** What it does, in words, for the tooltip and for whoever eats it. */
export function foodSays(id: FoodId): string {
  const { lasts }: Food = FOODS[id];
  return `Heals ${healsInAll(id)} health over ${lasts / 1000} s, also in a fight.`;
}
