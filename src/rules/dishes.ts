// What people can cook, in worlds with gear: what goes in the pot, which mixes of three work, and what each dish is for. How cooking runs is in features/cooking.ts.
import { foodSays, isFood } from './food';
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
export const PLACES = { forest: 'the forest', hollow: 'the Mushroom Hollow', wartlock: 'the Wartlock', seamantis: 'the Seamantis', bellwether: 'the Bellwether' } as const;
export type PageFrom = keyof typeof PLACES;
export const isPageFrom = (value: unknown): value is PageFrom => typeof value === 'string' && Object.hasOwn(PLACES, value);

export interface Dish {
  mix: readonly [Ingredient, Ingredient, Ingredient];
  /** What it should do besides healing, in one short line. An idea so far: nothing does it yet. Healing is in food.ts, and works. */
  idea?: string;
  page?: PageFrom;
  /** It is chopped at a chopping table and never sees the pot, see features/slicing.ts. */
  chopped?: true;
}
export const DISHES: Readonly<Record<DishId, Dish>> = {
  // Three of a kind: the same as eating one, but stronger.
  star_salad: { mix: ['starberry', 'starberry', 'starberry'], chopped: true },
  dewberry_compote: { mix: ['dewberry', 'dewberry', 'dewberry'], idea: 'All healing in a fight is much stronger.' },
  cloudberry_crumble: { mix: ['cloudberry', 'cloudberry', 'cloudberry'], idea: 'Every enemy you help beat gives health.' },
  roasted_squash: { mix: ['bellsquash', 'bellsquash', 'bellsquash'], idea: '2 more hearts.' },
  morel_skewers: { mix: ['moonmorel', 'moonmorel', 'moonmorel'], idea: 'Much more luck with rare finds.' },
  glowcap_broth: { mix: ['glowcap', 'glowcap', 'glowcap'], idea: 'You glow brightly in the dark.' },
  // Mixes: a little of each.
  three_berry_pie: { mix: ['starberry', 'dewberry', 'cloudberry'], idea: 'Healing in a fight is a little stronger.' },
  stuffed_squash: { mix: ['bellsquash', 'moonmorel', 'dewberry'], idea: '1 more heart, and a little luck.' },
  meadow_tart: { mix: ['starberry', 'starberry', 'dewberry'], page: 'forest' },
  lantern_soup: { mix: ['bellsquash', 'glowcap', 'glowcap'], idea: '1 more heart, and you glow in the dark.', page: 'hollow' },
  wartlock_stew: { mix: ['moonmorel', 'moonmorel', 'glowcap'], idea: 'Luck, and poison hurts you less.', page: 'wartlock' },
  silk_soup: { mix: ['bellsquash', 'bellsquash', 'starberry'], idea: '1 more heart.', page: 'seamantis' },
  cloud_pudding: { mix: ['cloudberry', 'cloudberry', 'starberry'], idea: 'A quicker dash.', page: 'bellwether' },
};

/** What it does, in words. ideas: also what it doesn't do yet. */
export const dishSays = (id: DishId, ideas = false) => [isFood(id) && foodSays(id), ideas && DISHES[id].idea && `Planned: ${DISHES[id].idea}`].filter(Boolean).join(' ');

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
