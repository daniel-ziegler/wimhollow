// What people can cook, in worlds with gear: what goes in the pot, which mixes of three work, and where each dish is made. What a dish does follows from its mix, see food.ts. How cooking runs is in features/cooking.ts.
import { DISH_ITEMS, type ShiningId } from './gear-items';
import type { Buffs, FoodId } from './food';
import type { How } from './station';

export type DishId = keyof typeof DISH_ITEMS;
export const DISH_IDS = Object.keys(DISH_ITEMS) as DishId[];
export const isDishId = (value: unknown): value is DishId => typeof value === 'string' && Object.hasOwn(DISH_ITEMS, value);

/** What enemies drop for cooking, see INGREDIENTS_OF in features/drops.ts. Each goes into one special dish. */
export const FROM_ENEMIES = ['pilfered_sausage', 'grumble_honey', 'scrambled_egg', 'cloud_cheese'] as const;
/** What the pot takes: every plant that people can eat. Each has at least a dish of three of its kind, except the starlit fruit, which is for special dishes, as is what enemies drop. */
export const INGREDIENTS = ['starberry', 'dewberry', 'cloudberry', 'bellsquash', 'moonmorel', 'glowcap', 'unicorn_carrot', 'acorn_squash', 'elderberry', 'lantern_gourd', 'bilberry', 'button_squash', 'moon_truffle', 'heartbeet', 'buckwheat', 'edelweiss', 'starlit_fruit', ...FROM_ENEMIES] as const;
export type Ingredient = (typeof INGREDIENTS)[number];
export const isIngredient = (value: unknown): value is Ingredient => INGREDIENTS.includes(value as Ingredient);
export const isFromEnemies = (id: Ingredient): id is (typeof FROM_ENEMIES)[number] => FROM_ENEMIES.some(one => one === id);
/** What nobody has at first, so it isn't shown to them before they have found one. */
export const isRareIngredient = (id: Ingredient) => id === 'starlit_fruit' || isFromEnemies(id);
/** How many go in at once. */
export const POT = 3;

/** Where the page of a recipe can turn up. Anyone can also find the mix by trying. */
export const PLACES = { forest: 'the forest', hollow: 'the Mushroom Hollow', mountain: 'the Mountain', wartlock: 'the Wartlock', seamantis: 'the Seamantis', bellwether: 'the Tollstorm' } as const;
export type PageFrom = keyof typeof PLACES;
export const isPageFrom = (value: unknown): value is PageFrom => typeof value === 'string' && Object.hasOwn(PLACES, value);

export interface Dish {
  /** A whole dish in it is the filling of a pie. Then the other two, its crust and the last plant, bring no buffs of their own: the last plant sets off the surprise. */
  mix: readonly [Plain, Ingredient, Ingredient];
  page?: PageFrom;
  /** Where it is made. What is chopped on the board never sees a fire, see features/slicing.ts. */
  how: How;
  /** Its surprise: it does this too, which no plant can. Only one such dish works at a time. */
  special?: Buffs;
}
export const DISHES: Readonly<Record<DishId, Dish>> = {
  // Three of a kind: the same as eating one, but stronger.
  star_salad: { mix: ['starberry', 'starberry', 'starberry'], how: 'board' },
  dewberry_compote: { mix: ['dewberry', 'dewberry', 'dewberry'], how: 'pot' },
  cloudberry_crumble: { mix: ['cloudberry', 'cloudberry', 'cloudberry'], how: 'oven' },
  roasted_squash: { mix: ['bellsquash', 'bellsquash', 'bellsquash'], how: 'pan' },
  morel_skewers: { mix: ['moonmorel', 'moonmorel', 'moonmorel'], how: 'pan' },
  glowcap_broth: { mix: ['glowcap', 'glowcap', 'glowcap'], how: 'pot' },
  glazed_carrots: { mix: ['unicorn_carrot', 'unicorn_carrot', 'unicorn_carrot'], how: 'pan' },
  buttered_squash: { mix: ['button_squash', 'button_squash', 'button_squash'], how: 'pan' },
  truffle_rounds: { mix: ['moon_truffle', 'moon_truffle', 'moon_truffle'], how: 'pan' },
  baked_acorn_squash: { mix: ['acorn_squash', 'acorn_squash', 'acorn_squash'], how: 'oven' },
  elderberry_syrup: { mix: ['elderberry', 'elderberry', 'elderberry'], how: 'pot' },
  gourd_puree: { mix: ['lantern_gourd', 'lantern_gourd', 'lantern_gourd'], how: 'pot' },
  bilberry_bowl: { mix: ['bilberry', 'bilberry', 'bilberry'], how: 'pot' },
  heartbeet_soup: { mix: ['heartbeet', 'heartbeet', 'heartbeet'], how: 'pot' },
  gilded_porridge: { mix: ['buckwheat', 'buckwheat', 'buckwheat'], how: 'pot' },
  edelweiss_tea: { mix: ['edelweiss', 'edelweiss', 'edelweiss'], how: 'pot' },
  // Mixes: a little of each.
  three_berry_pie: { mix: ['starberry', 'dewberry', 'cloudberry'], how: 'oven' },
  stuffed_squash: { mix: ['bellsquash', 'moonmorel', 'dewberry'], how: 'oven' },
  meadow_tart: { mix: ['starberry', 'starberry', 'dewberry'], how: 'oven', page: 'forest' },
  lantern_soup: { mix: ['bellsquash', 'glowcap', 'glowcap'], how: 'pot', page: 'hollow' },
  wartlock_stew: { mix: ['moonmorel', 'moonmorel', 'glowcap'], how: 'pot', page: 'wartlock' },
  silk_soup: { mix: ['bellsquash', 'bellsquash', 'starberry'], how: 'pot', page: 'seamantis' },
  cloud_pudding: { mix: ['cloudberry', 'cloudberry', 'starberry'], how: 'pot', page: 'bellwether', special: { leaps: 1 } },
  // All three grow in the meadow where people begin.
  berry_jam: { mix: ['dewberry', 'dewberry', 'starberry'], how: 'pot' },
  carrot_soup: { mix: ['unicorn_carrot', 'unicorn_carrot', 'dewberry'], how: 'pot' },
  star_stew: { mix: ['starberry', 'starberry', 'unicorn_carrot'], how: 'pot' },
  // One plant twice, so that its buff is the stronger one.
  cloud_jam: { mix: ['dewberry', 'dewberry', 'cloudberry'], how: 'pot' },
  midnight_jam: { mix: ['elderberry', 'elderberry', 'bilberry'], how: 'pot' },
  stubborn_stew: { mix: ['heartbeet', 'heartbeet', 'moon_truffle'], how: 'pot' },
  wayfinder_soup: { mix: ['lantern_gourd', 'lantern_gourd', 'unicorn_carrot'], how: 'pot' },
  foragers_hash: { mix: ['unicorn_carrot', 'unicorn_carrot', 'moonmorel'], how: 'pan' },
  squash_roast: { mix: ['acorn_squash', 'acorn_squash', 'bellsquash'], how: 'pan' },
  tiptoe_fritters: { mix: ['button_squash', 'button_squash', 'cloudberry'], how: 'pan' },
  // Also a treat for thistlehogs, see TREATS in features/hogs.ts.
  hog_biscuits: { mix: ['buckwheat', 'buckwheat', 'unicorn_carrot'], how: 'pan' },
  // Pies: a mix that people know, a crust of gilded buckwheat, and one last plant that hints at the surprise.
  nutshell_pie: { mix: ['squash_roast', 'buckwheat', 'edelweiss'], how: 'oven', page: 'mountain', special: { shell: 1 } },
  magpie_pie: { mix: ['foragers_hash', 'buckwheat', 'lantern_gourd'], how: 'oven', page: 'forest', special: { magpie: 1 } },
  // With a starlit fruit: these always come out boosted.
  shooting_star_pie: { mix: ['dewberry', 'cloudberry', 'starlit_fruit'], how: 'oven', special: { stars: 3 } },
  harvest_moon_crepes: { mix: ['buckwheat', 'buckwheat', 'starlit_fruit'], how: 'pan', special: { bounty: 10 } },
  // With something from an enemy, and two of a plant.
  honey_carrots: { mix: ['grumble_honey', 'unicorn_carrot', 'unicorn_carrot'], how: 'pan', special: { bee: 1 } },
  picnic_skillet: { mix: ['pilfered_sausage', 'acorn_squash', 'acorn_squash'], how: 'pan', special: { lures: 1 } },
  whirly_omelet: { mix: ['scrambled_egg', 'button_squash', 'button_squash'], how: 'pan', special: { whirls: 1 } },
  cloud_fondue: { mix: ['cloud_cheese', 'heartbeet', 'heartbeet'], how: 'pot', special: { softens: 1 } },
};

/** The same mix always reads the same, whatever went in first. */
export const mixKey = (mix: readonly Plain[]) => [...mix].sort().join();
const BY_MIX = new Map(DISH_IDS.map(id => [mixKey(DISHES[id].mix), id]));
export const dishOf = (mix: readonly Plain[]): DishId | null => BY_MIX.get(mixKey(mix)) ?? null;
export const isPlatter = (id: DishId) => new Set(DISHES[id].mix).size === 1;
/** The mix that nobody has made yet which these two belong to, and what it needs besides them, or null. Three of a kind doesn't count: two of the same say nothing new. */
export function missingFrom(two: readonly Plain[], made: readonly DishId[]): { dish: DishId; third: Plain } | null {
  for (const dish of DISH_IDS) if (!made.includes(dish) && !isPlatter(dish)) {
    const left: Plain[] = [...DISHES[dish].mix];
    if (two.every(one => { const at = left.indexOf(one); if (at >= 0) left.splice(at, 1); return at >= 0; })) return { dish, third: left[0]! };
  }
  return null;
}
/** Two of these three that go together in a mix that nobody has made yet, or null. */
export function pairOf(mix: readonly Plain[], made: readonly DishId[]): [Plain, Plain] | null {
  return [0, 1, 2].map(skip => mix.filter((_, i) => i !== skip) as [Plain, Plain]).find(two => missingFrom(two, made)) ?? null;
}

/** What a mix is made of: plants, and the dishes that are the filling of a pie. */
export type Plain = Ingredient | DishId;
/** The dish that is baked into this one, for a pie. */
export const fillingOf = (id: DishId): DishId | null => DISHES[id].mix.find(isDishId) ?? null;
/** Every dish that goes into a pie, and which one that is. */
export const FILLINGS: ReadonlyMap<DishId, DishId> = new Map(DISH_IDS.flatMap(id => { const filling = fillingOf(id); return filling ? [[filling, id] as const] : []; }));
export const isPlain = (value: unknown): value is Plain => isIngredient(value) || FILLINGS.has(value as DishId);
/** The plants whose buffs it has. */
export const plantsOf = (id: DishId): readonly Ingredient[] => { const filling = fillingOf(id); return filling ? plantsOf(filling) : DISHES[id].mix.filter(isIngredient); };
/** Every plant that goes into it, also those of its filling. */
export const allPlants = (id: DishId): readonly Ingredient[] => DISHES[id].mix.flatMap(one => (isIngredient(one) ? [one] : allPlants(one)));
/** With something that is hard to get, a starlit fruit or what an enemy drops, it always comes out boosted. */
export const isRareDish = (id: DishId) => allPlants(id).some(isRareIngredient);
export const isStarlit = (id: DishId) => DISHES[id].mix.includes('starlit_fruit');

/** A finished dish of three of a kind can go into the oven in place of that ingredient. When a whole dish goes in, two dishes come out. */
export type Part = Ingredient | DishId;
export const PLATTERS: readonly DishId[] = DISH_IDS.filter(isPlatter);
export const isPart = (value: unknown): value is Part => isPlain(value) || PLATTERS.includes(value as DishId);
/** What it counts as in a mix. */
export const plainPart = (part: Part): Plain => (isPlain(part) ? part : DISHES[part as DishId].mix[0]);
/** The plant that it tastes of most, for its color. */
export const mainPlant = (part: Part): Ingredient => (isIngredient(part) ? part : plantsOf(part)[0]!);

/** What a salad is when it was chopped on the beat: the same dish, a little better. */
export const FINE_SALAD = 'fine_star_salad';
/** A boosted dish, and what any dish is without its boost. */
export const shining = (item: DishId | typeof FINE_SALAD): ShiningId => `shining_${item}`;
export const isShining = (item: unknown): item is ShiningId => typeof item === 'string' && item.startsWith('shining_');
export const unboosted = (item: FoodId) => (isShining(item) ? item.slice('shining_'.length) : item) as Exclude<FoodId, ShiningId>;

/** The recipe book, which everyone shares. made: cooked at least once. pages: known from a page that somebody found. tried: mixes that gave nothing. */
export interface Book { made: DishId[]; pages: DishId[]; tried: string[] }
export const EMPTY_BOOK: Book = { made: [], pages: [], tried: [] };

/** Milliseconds: each ingredient hops in this long after the one before, then it simmers, then the lid of steam opens. */
export const COOKING = { hop: 420, simmer: 3000, reveal: 1300 } as const;
export const COOK_MS = COOKING.hop * POT + COOKING.simmer + COOKING.reveal;
/** What fries can be flipped once, `at` milliseconds after it goes on. Within `good` of that, a boosted dish is `luck` likelier. Missing it costs nothing. `slack`: how long the message may take. */
export const FLIP = { at: COOKING.hop * POT + 1700, ring: 1200, good: 230, slack: 600, luck: 0.2 } as const;
