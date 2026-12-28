// What people can eat, in worlds with gear, and what it does for them. The server and the browser both work with this.
import { DISH_IDS, DISHES, type DishId, type FINE_SALAD } from './dishes';
import { LASTS, LONGER } from './station';
import type { ShiningId } from './gear-items';
import type { ItemId } from './items';

/** To add one, such as a dish, give it a line here. Everything else follows from it: eating, the words and the countdown. Health that comes back bit by bit: `heals` every `each` milliseconds, for `lasts` milliseconds. */
export interface Food { heals: number; each: number; lasts: number }
const RAW = {
  /** One heart in all. A Wooden Staff gives a friend nearly as much in one cast. */
  starberry: { heals: 2, each: 2000, lasts: 20_000 },
} as const satisfies { readonly [I in ItemId]?: Food };
/** What each dish heals every two seconds. How long it lasts follows from where it is made, see LASTS in station.ts. What it does besides is an idea so far, see dishes.ts. */
const HEALS: Readonly<Record<DishId, number>> = {
  dewberry_compote: 3, glowcap_broth: 2, silk_soup: 2, lantern_soup: 2, wartlock_stew: 4, cloud_pudding: 3,
  star_salad: 4, roasted_squash: 3, morel_skewers: 3,
  meadow_tart: 3, three_berry_pie: 3, cloudberry_crumble: 3, stuffed_squash: 3,
};
const COOKED = { ...Object.fromEntries(DISH_IDS.map(id => [id, { heals: HEALS[id], each: 2000, lasts: LASTS[DISHES[id].how] }])), /** Chopped on the beat. */ fine_star_salad: { heals: 5, each: 2000, lasts: LASTS.board } } as Readonly<Record<DishId | typeof FINE_SALAD, Food>>;
type PlainId = keyof typeof RAW | keyof typeof COOKED;
/** A boosted dish heals just as well, for longer. */
export const FOODS = { ...RAW, ...COOKED, ...Object.fromEntries(Object.entries(COOKED).map(([id, food]) => [`shining_${id}`, { ...food, lasts: food.lasts * LONGER }])) } as Readonly<Record<PlainId | ShiningId, Food>>;
export type FoodId = keyof typeof FOODS;
export const isFood = (item: unknown): item is FoodId => typeof item === 'string' && Object.hasOwn(FOODS, item);
/** All the health that it gives. */
export const healsInAll = (id: FoodId): number => { const { heals, each, lasts }: Food = FOODS[id]; return heals * lasts / each; };
