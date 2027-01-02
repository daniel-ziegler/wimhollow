// What people can cook, in worlds with gear: what goes in the pot, which mixes of three work, and where each dish is made. What a dish does follows from its mix, see food.ts. How cooking runs is in features/cooking.ts.
import { DISH_ITEMS, MENU, type DeliciousId, type ExquisiteId, type ShiningId } from './gear-items';
import type { Buffs, FoodId } from './food';
import type { How } from './station';

export type DishId = keyof typeof DISH_ITEMS;
/** Every dish that there ever was. What left the kitchen stays eatable. */
export const ALL_DISHES = Object.keys(DISH_ITEMS) as DishId[];
/** What people can cook. Only these are in the recipe book. */
export const DISH_IDS: readonly DishId[] = MENU;
export const isOnMenu = (value: unknown): value is (typeof MENU)[number] => MENU.includes(value as (typeof MENU)[number]);
export const isDishId = (value: unknown): value is DishId => typeof value === 'string' && Object.hasOwn(DISH_ITEMS, value);

/** What enemies drop for cooking, see INGREDIENTS_OF in features/drops.ts. The sausage goes into three special dishes, and the honey is a spice. */
export const FROM_ENEMIES = ['pilfered_sausage', 'grumble_honey'] as const;
/** What people cook with: nine plants, each for one use, the sausage, and the rare Starlit Fruit for the Stubborn Stew. Honey and edelweiss are only spices, see spices.ts. */
export const INGREDIENTS: readonly Ingredient[] = ['starberry', 'heartbeet', 'acorn_squash', 'bellsquash', 'dewberry', 'cloudberry', 'unicorn_carrot', 'glowcap', 'bilberry', 'pilfered_sausage', 'starlit_fruit'];
/** What is or was in any dish. Old dishes and pots that were saved still have the others. */
const EVER = ['starberry', 'dewberry', 'cloudberry', 'bellsquash', 'moonmorel', 'glowcap', 'unicorn_carrot', 'acorn_squash', 'elderberry', 'bilberry', 'heartbeet', 'buckwheat', 'edelweiss', 'starlit_fruit', ...FROM_ENEMIES] as const;
export type Ingredient = (typeof EVER)[number];
export const isIngredient = (value: unknown): value is Ingredient => EVER.includes(value as Ingredient);
export const isFromEnemies = (id: Ingredient): id is (typeof FROM_ENEMIES)[number] => FROM_ENEMIES.some(one => one === id);
/** What nobody has at first, so it isn't shown to them before they have found one. */
export const isRareIngredient = (id: Ingredient) => id === 'starlit_fruit' || isFromEnemies(id);
/** How many go in at once. */
export const POT = 3;

/** Where the page of a recipe can turn up. Anyone can also find the mix by trying. */
export const PLACES = { forest: 'the forest', hollow: 'the Mushroom Hollow', mountain: 'the Mountain', wartlock: 'the Wartlock', seamantis: 'the Seamantis', bellwether: 'the Tollstorm' } as const;
export type PageFrom = keyof typeof PLACES;

export interface Dish {
  /** A whole dish in it is the filling of a pie. Then the other two, its crust and the last plant, bring no buffs of their own: the last plant sets off the surprise. */
  mix: readonly [Plain, Ingredient, Ingredient];
  page?: PageFrom;
  /** Where it is made. What is chopped on the board never sees a fire, see features/slicing.ts. */
  how: How;
  /** It does this too, besides what its plants do. */
  also?: Buffs;
  /** Its surprise: it does this too, which no plant can. Only one such dish works at a time. */
  special?: Buffs;
  /** Friends close by have some of it too, without the surprise. */
  shares?: true;
}
export const DISHES: Readonly<Record<DishId, Dish>> = {
  // Those on the MENU in gear-items.ts can be cooked. The mixes of all others only say what an old one in a bag does.
  // Three of a kind: the same as eating one, but stronger.
  star_salad: { mix: ['starberry', 'starberry', 'starberry'], how: 'board' },
  dewberry_compote: { mix: ['dewberry', 'dewberry', 'dewberry'], how: 'pot', shares: true },
  cloudberry_crumble: { mix: ['cloudberry', 'cloudberry', 'cloudberry'], how: 'oven' },
  roasted_squash: { mix: ['bellsquash', 'bellsquash', 'bellsquash'], how: 'pan' },
  morel_skewers: { mix: ['moonmorel', 'moonmorel', 'moonmorel'], how: 'pan' },
  glowcap_broth: { mix: ['glowcap', 'glowcap', 'glowcap'], how: 'pot' },
  glazed_carrots: { mix: ['unicorn_carrot', 'unicorn_carrot', 'unicorn_carrot'], how: 'pan', also: { luck: 1 } },
  baked_acorn_squash: { mix: ['acorn_squash', 'acorn_squash', 'acorn_squash'], how: 'oven' },
  elderberry_syrup: { mix: ['elderberry', 'elderberry', 'elderberry'], how: 'pot' },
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
  // A second life, so it takes a rare fruit, and its page comes from the last boss before the market. Tobias found it too easy to get.
  stubborn_stew: { mix: ['pilfered_sausage', 'starlit_fruit', 'starberry'], how: 'pot', page: 'bellwether', special: { saves: 0.5 } },
  wayfinder_soup: { mix: ['glowcap', 'glowcap', 'bilberry'], how: 'pot', page: 'wartlock', special: { leads: 2 } },
  foragers_hash: { mix: ['unicorn_carrot', 'unicorn_carrot', 'moonmorel'], how: 'pan' },
  squash_roast: { mix: ['acorn_squash', 'acorn_squash', 'bellsquash'], how: 'pan' },
  tiptoe_fritters: { mix: ['grumble_honey', 'bellsquash', 'bellsquash'], how: 'pan', special: { hides: 2 } },
  // Also a treat for thistlehogs, see TREATS in features/hogs.ts.
  hog_biscuits: { mix: ['buckwheat', 'buckwheat', 'unicorn_carrot'], how: 'pan' },
  // Pies: a whole dish that people know, and two plants, the last of which hints at the surprise.
  // Only a little more than the roast in it, because the shell is what it is for. As strong as other pies, it did more for people than their gear.
  nutshell_pie: { mix: ['squash_roast', 'heartbeet', 'cloudberry'], how: 'oven', page: 'mountain', also: { armor: 20, hearts: 1.5 }, special: { shell: 1 } },
  magpie_pie: { mix: ['glazed_carrots', 'acorn_squash', 'starberry'], how: 'oven', page: 'forest', special: { magpie: 1 } },
  shooting_star_pie: { mix: ['bilberry', 'bilberry', 'cloudberry'], how: 'oven', page: 'mountain', special: { stars: 3 } },
  harvest_moon_crepes: { mix: ['buckwheat', 'buckwheat', 'starlit_fruit'], how: 'pan', special: { bounty: 10 } },
  // With something from an enemy, and two of a plant.
  honey_carrots: { mix: ['grumble_honey', 'unicorn_carrot', 'unicorn_carrot'], how: 'pan', special: { bee: 1 } },
  // Whoever draws the enemies lives on the healing of friends in the fight.
  picnic_skillet: { mix: ['pilfered_sausage', 'dewberry', 'dewberry'], how: 'pan', also: { mends: 0.2 }, special: { lures: 1 }, shares: true },
  whirly_omelet: { mix: ['pilfered_sausage', 'heartbeet', 'heartbeet'], how: 'pan', page: 'seamantis', special: { whirls: 1 } },
  cloud_fondue: { mix: ['grumble_honey', 'heartbeet', 'heartbeet'], how: 'pot', special: { softens: 1 } },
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
/** With something that is hard to get, such as what an enemy drops, it always comes out at least tasty. */
export const isRareDish = (id: DishId) => allPlants(id).some(isRareIngredient);

/** A finished dish of three of a kind can go into the oven in place of that ingredient. When a whole dish goes in, two dishes come out. */
export type Part = Ingredient | DishId;
export const PLATTERS: readonly DishId[] = DISH_IDS.filter(isPlatter);
export const isPart = (value: unknown): value is Part => isPlain(value) || PLATTERS.includes(value as DishId);
/** What it counts as in a mix. */
export const plainPart = (part: Part): Plain => (isPlain(part) ? part : DISHES[part as DishId].mix[0]);
/** The plant that it tastes of most, for its color. */
export const mainPlant = (part: Part): Ingredient => (isIngredient(part) ? part : plantsOf(part)[0]!);

/** What a salad that was chopped on the beat used to be. Now that makes a better version likelier, as a flip of the pan does. */
export const FINE_SALAD = 'fine_star_salad';
/** Every dish comes out in one of these. How likely each is stands in cooks.ts, and what they do more in food.ts. */
export type Version = 'plain' | 'tasty' | 'delicious' | 'exquisite';
/** The best first. */
export const VERSIONS: readonly Version[] = ['exquisite', 'delicious', 'tasty', 'plain'];
/** A tasty dish, a delicious one, an exquisite one, which only a cook who picked that can make, and what any dish is without that. This is the one place that knows how their ids are made. */
export const shining = (item: DishId | typeof FINE_SALAD): ShiningId => `shining_${item}`;
export const isShining = (item: unknown): item is ShiningId => typeof item === 'string' && item.startsWith('shining_');
export const isDelicious = (item: unknown): item is DeliciousId => typeof item === 'string' && item.startsWith('delicious_');
export const isExquisite = (item: unknown): item is ExquisiteId => typeof item === 'string' && item.startsWith('exquisite_');
export const VERSION_NAMES: Readonly<Record<Version, string>> = { plain: 'Plain', tasty: 'Tasty', delicious: 'Delicious', exquisite: 'Exquisite' };
export const versionOf = (item: unknown): Version => (isExquisite(item) ? 'exquisite' : isDelicious(item) ? 'delicious' : isShining(item) ? 'tasty' : 'plain');
export const unboosted = (item: FoodId) => item.replace(/^(shining|delicious|exquisite)_/, '') as Exclude<FoodId, ShiningId | DeliciousId | ExquisiteId>;
/** This dish in that version. What left the kitchen is never better than tasty. */
export const inVersion = (dish: DishId, version: Version): DishId | ShiningId | DeliciousId | ExquisiteId => ((version === 'delicious' || version === 'exquisite') && isOnMenu(dish) ? `${version}_${dish}` : version === 'plain' ? dish : shining(dish));

/** The recipe book, which everyone shares. made: cooked at least once. pages: known from a page that somebody found. tried: mixes that gave nothing. */
export interface Book { made: DishId[]; pages: DishId[]; tried: string[] }
export const EMPTY_BOOK: Book = { made: [], pages: [], tried: [] };

/** Milliseconds: each ingredient hops in this long after the one before, then it simmers, then the lid of steam opens. */
export const COOKING = { hop: 420, simmer: 3000, reveal: 1300 } as const;
export const COOK_MS = COOKING.hop * POT + COOKING.simmer + COOKING.reveal;
/** What fries can be flipped once, `at` milliseconds after it goes on. Within `good` of that, a better version is likelier, see WELL in cooks.ts. Missing it costs nothing. `slack`: how long the message may take. */
export const FLIP = { at: COOKING.hop * POT + 1700, ring: 1200, good: 230, slack: 600 } as const;
