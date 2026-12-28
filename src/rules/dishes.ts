// What people can cook, in worlds with gear: what goes in the pot, and which mixes of three work. What each dish does follows from its mix, see food.ts. How cooking runs is in features/cooking.ts.
import { DISH_ITEMS } from './gear-items';

export type DishId = keyof typeof DISH_ITEMS;
export const DISH_IDS = Object.keys(DISH_ITEMS) as DishId[];
export const isDishId = (value: unknown): value is DishId => typeof value === 'string' && Object.hasOwn(DISH_ITEMS, value);

/** What the pot takes. */
export const INGREDIENTS = ['starberry', 'dewberry', 'cloudberry', 'bellsquash', 'moonmorel', 'glowcap'] as const;
export type Ingredient = (typeof INGREDIENTS)[number];
export const isIngredient = (value: unknown): value is Ingredient => INGREDIENTS.includes(value as Ingredient);
/** How many go in at once. */
export const POT = 3;

/** Where the page of a recipe can turn up. Anyone can also find the mix by trying. */
export const PLACES = { forest: 'the forest', hollow: 'the Mushroom Hollow', wartlock: 'the Wartlock', seamantis: 'the Seamantis', bellwether: 'the Tollstorm' } as const;
export type PageFrom = keyof typeof PLACES;
export const isPageFrom = (value: unknown): value is PageFrom => typeof value === 'string' && Object.hasOwn(PLACES, value);

export interface Dish {
  mix: readonly [Ingredient, Ingredient, Ingredient];
  page?: PageFrom;
  /** It is chopped at a chopping table and never sees the pot, see features/slicing.ts. */
  chopped?: true;
}
export const DISHES: Readonly<Record<DishId, Dish>> = {
  // Three of a kind: the same as eating one, but stronger.
  star_salad: { mix: ['starberry', 'starberry', 'starberry'], chopped: true },
  dewberry_compote: { mix: ['dewberry', 'dewberry', 'dewberry'] },
  cloudberry_crumble: { mix: ['cloudberry', 'cloudberry', 'cloudberry'] },
  roasted_squash: { mix: ['bellsquash', 'bellsquash', 'bellsquash'] },
  morel_skewers: { mix: ['moonmorel', 'moonmorel', 'moonmorel'] },
  glowcap_broth: { mix: ['glowcap', 'glowcap', 'glowcap'] },
  // Mixes: a little of each.
  three_berry_pie: { mix: ['starberry', 'dewberry', 'cloudberry'] },
  stuffed_squash: { mix: ['bellsquash', 'moonmorel', 'dewberry'] },
  meadow_tart: { mix: ['starberry', 'starberry', 'dewberry'], page: 'forest' },
  lantern_soup: { mix: ['bellsquash', 'glowcap', 'glowcap'], page: 'hollow' },
  wartlock_stew: { mix: ['moonmorel', 'moonmorel', 'glowcap'], page: 'wartlock' },
  silk_soup: { mix: ['bellsquash', 'bellsquash', 'starberry'], page: 'seamantis' },
  cloud_pudding: { mix: ['cloudberry', 'cloudberry', 'starberry'], page: 'bellwether' },
};

/** The same mix always reads the same, whatever went in first. */
export const mixKey = (mix: readonly Ingredient[]) => [...mix].sort().join();
const BY_MIX = new Map(DISH_IDS.map(id => [mixKey(DISHES[id].mix), id]));
export const dishOf = (mix: readonly Ingredient[]): DishId | null => BY_MIX.get(mixKey(mix)) ?? null;
export const isPlatter = (id: DishId) => new Set(DISHES[id].mix).size === 1;
/** Two of these three that go together in a mix that nobody has made yet, or null. Three of a kind doesn't count: two of the same say nothing new. */
export function pairOf(mix: readonly Ingredient[], made: readonly DishId[]): [Ingredient, Ingredient] | null {
  for (const id of DISH_IDS) if (!made.includes(id) && !isPlatter(id)) for (const skip of [0, 1, 2]) {
    const two = mix.filter((_, i) => i !== skip) as [Ingredient, Ingredient], left: Ingredient[] = [...DISHES[id].mix];
    if (two.every(one => { const at = left.indexOf(one); if (at >= 0) left.splice(at, 1); return at >= 0; })) return two;
  }
  return null;
}

/** What a salad is when it was chopped on the beat: the same dish, a little better. */
export const FINE_SALAD = 'fine_star_salad';

/** The recipe book, which everyone shares. made: cooked at least once. pages: known from a page that somebody found. tried: mixes that gave nothing. */
export interface Book { made: DishId[]; pages: DishId[]; tried: string[] }
export const EMPTY_BOOK: Book = { made: [], pages: [], tried: [] };

/** Milliseconds: each ingredient hops in this long after the one before, then it simmers, then the lid of steam opens. */
export const COOKING = { hop: 420, simmer: 3000, reveal: 1300 } as const;
export const COOK_MS = COOKING.hop * POT + COOKING.simmer + COOKING.reveal;
