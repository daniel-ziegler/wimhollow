// What people can cook, in worlds with gear: what goes in the pot, which mixes of three work, and what each dish is for. How cooking runs is in features/cooking.ts.
import { DISH_ITEMS, type ShiningId } from './gear-items';
import type { FoodId } from './food';
import type { How } from './station';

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
  /** What it should do besides healing, in one short line. An idea so far: nothing does it yet. Healing is in food.ts, and works. */
  idea?: string;
  page?: PageFrom;
  /** Where it is made. What is chopped on the board never sees a fire, see features/slicing.ts. */
  how: How;
}
export const DISHES: Readonly<Record<DishId, Dish>> = {
  // Three of a kind: the same as eating one, but stronger.
  star_salad: { mix: ['starberry', 'starberry', 'starberry'], how: 'board' },
  dewberry_compote: { mix: ['dewberry', 'dewberry', 'dewberry'], how: 'pot', idea: 'All healing in a fight is much stronger.' },
  cloudberry_crumble: { mix: ['cloudberry', 'cloudberry', 'cloudberry'], how: 'oven', idea: 'Every enemy you help beat gives health.' },
  roasted_squash: { mix: ['bellsquash', 'bellsquash', 'bellsquash'], how: 'pan', idea: '2 more hearts.' },
  morel_skewers: { mix: ['moonmorel', 'moonmorel', 'moonmorel'], how: 'pan', idea: 'Much more luck with rare finds.' },
  glowcap_broth: { mix: ['glowcap', 'glowcap', 'glowcap'], how: 'pot', idea: 'You glow brightly in the dark.' },
  // Mixes: a little of each.
  three_berry_pie: { mix: ['starberry', 'dewberry', 'cloudberry'], how: 'oven', idea: 'Healing in a fight is a little stronger.' },
  stuffed_squash: { mix: ['bellsquash', 'moonmorel', 'dewberry'], how: 'oven', idea: '1 more heart, and a little luck.' },
  meadow_tart: { mix: ['starberry', 'starberry', 'dewberry'], how: 'oven', page: 'forest' },
  lantern_soup: { mix: ['bellsquash', 'glowcap', 'glowcap'], how: 'pot', idea: '1 more heart, and you glow in the dark.', page: 'hollow' },
  wartlock_stew: { mix: ['moonmorel', 'moonmorel', 'glowcap'], how: 'pot', idea: 'Luck, and poison hurts you less.', page: 'wartlock' },
  silk_soup: { mix: ['bellsquash', 'bellsquash', 'starberry'], how: 'pot', idea: '1 more heart.', page: 'seamantis' },
  cloud_pudding: { mix: ['cloudberry', 'cloudberry', 'starberry'], how: 'pot', idea: 'A quicker dash.', page: 'bellwether' },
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

/** A finished dish of three of a kind can go into the oven in place of that ingredient, and then two dishes come out. */
export type Part = Ingredient | DishId;
export const PLATTERS: readonly DishId[] = DISH_IDS.filter(isPlatter);
export const isPart = (value: unknown): value is Part => isIngredient(value) || PLATTERS.includes(value as DishId);
/** What it counts as in a mix. */
export const plainPart = (part: Part): Ingredient => (isIngredient(part) ? part : DISHES[part].mix[0]);

/** What a salad is when it was chopped on the beat: the same dish, a little better. */
export const FINE_SALAD = 'fine_star_salad';
/** A boosted dish, and what any dish is without its boost. */
export const shining = (item: DishId | typeof FINE_SALAD): ShiningId => `shining_${item}`;
export const isShining = (item: unknown): item is ShiningId => typeof item === 'string' && item.startsWith('shining_');
export const unboosted = (item: FoodId) => (isShining(item) ? item.slice('shining_'.length) : item) as Exclude<FoodId, ShiningId>;

/** What a fourth ingredient does to any dish, on top of what the dish does. All of it works. */
export const SEASONS = {
  starberry: { name: 'Sweet', does: 'Heals a little more each time.' },
  dewberry: { name: 'Juicy', does: 'Heals a whole heart with the first bite.' },
  cloudberry: { name: 'Airy', does: 'One time in four, two dishes come out.' },
  bellsquash: { name: 'Hearty', does: 'Lasts half as long again.' },
  moonmorel: { name: 'Lucky', does: 'Three times as likely to come out boosted.' },
  glowcap: { name: 'Glowing', does: 'You light up the dark while it lasts.' },
} as const satisfies Record<Ingredient, { name: string; does: string }>;
export const SEASONING = { sweet: 1, juicy: 20, airy: 0.25, hearty: 1.5, lucky: 3 } as const;

/** The recipe book, which everyone shares. made: cooked at least once. pages: known from a page that somebody found. tried: mixes that gave nothing. */
export interface Book { made: DishId[]; pages: DishId[]; tried: string[] }
export const EMPTY_BOOK: Book = { made: [], pages: [], tried: [] };

/** Milliseconds: each ingredient hops in this long after the one before, then it simmers, then the lid of steam opens. */
export const COOKING = { hop: 420, simmer: 3000, reveal: 1300 } as const;
export const COOK_MS = COOKING.hop * POT + COOKING.simmer + COOKING.reveal;
