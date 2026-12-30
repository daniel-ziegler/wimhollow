// What people can eat, in worlds with gear, and what it does for them. The server and the browser both work with this.
// Each plant has one buff of its own: a small one raw, a stronger one when two of it are in a dish, and the strongest with three. It works only for whoever eats.
import { KNACK } from './professions';
import { DISHES, isShining, plantsOf, type DishId, type FINE_SALAD } from './dishes';
import type { ShiningId } from './gear-items';
import { LASTS as DISH_LASTS, LONGER } from './station';
import type { ItemId } from './items';
import type { SpiceId } from './spices';
import { phaseAt } from './daytime';

/** The buffs and how much each does: raw, with two of the plant in a dish, with three, and with two or three of it out of the oven. What only counts in whole steps is as strong with two as with three. Never rename one, because running buffs are saved with it. */
export const BUFFS = {
  /** This part more from all healing. */
  mends: { raw: 0.15, twice: 0.2, strong: 0.25, baked: 0.35 },
  /** Whatever can be gathered this close shimmers, in tiles. From `strong` on, rare finds have their own color. */
  shows: { raw: 12, twice: 18, strong: 24, baked: 30 },
  /** Points of armor, see lessBy in features/shield.ts. */
  armor: { raw: 10, twice: 15, strong: 20, baked: 30 },
  /** The chance of a critical hit. At night there is more of it, see NIGHT_CRITS. */
  crits: { raw: 0.1, twice: 0.12, strong: 0.15, baked: 0.2 },
  hearts: { raw: 1, twice: 1.5, strong: 2, baked: 3 },
  /** A light leads to so many places that they haven't found yet. */
  leads: { raw: 1, twice: 2, strong: 2, baked: 3 },
  /** So many times as far as someone who eats it raw. */
  glows: { raw: 1, twice: 1.5, strong: 2, baked: 2.5 },
  /** This part more rare finds from rocks and trees. */
  luck: { raw: 0.5, twice: 0.75, strong: 1, baked: 1.5 },
  /** Spirit energy comes back this part faster. */
  flow: { raw: 0.25, twice: 0.35, strong: 0.5, baked: 0.75 },
  /** Small enemies don't notice them until they attack one. With 2 that first hit doesn't tell on them either. */
  hides: { raw: 1, twice: 2, strong: 2, baked: 2 },
  /** The next time they would be knocked out they stay up with this part of their health, and it is used up. */
  saves: { raw: 0.25, twice: 0.35, strong: 0.5, baked: 0.75 },
  /** This part more damage below half of their health. */
  rages: { raw: 0.15, twice: 0.2, strong: 0.25, baked: 0.35 },
  quick: { raw: 0.1, twice: 0.12, strong: 0.15, baked: 0.2 },
  /** This part of the wait for a dash is gone. */
  dash: { raw: 0.25, twice: 0.3, strong: 0.4, baked: 0.5 },
  /** Nothing pushes them. With 2 honey doesn't slow them down either. */
  steady: { raw: 1, twice: 2, strong: 2, baked: 2 },
  /** So many little stars circle them and shoot at enemies, see features/stars.ts. No plant has it. */
  stars: { raw: 3, twice: 3, strong: 3, baked: 3 },
  /** The next so many wild plants, rocks and trees give BOUNTY times as much. Each one makes it one less. No plant has it. */
  bounty: { raw: 10, twice: 10, strong: 10, baked: 10 },
  /** A bee follows them and helps what grows in planters, see features/bee.ts. No plant has it. */
  bee: { raw: 1, twice: 1, strong: 1, baked: 1 },
  /** So many more dashes in a row, see features/boots.ts. No plant has these three. */
  leaps: { raw: 1, twice: 1, strong: 1, baked: 1 },
  /** A shell takes a whole hit, and grows back, see features/shell.ts. */
  shell: { raw: 1, twice: 1, strong: 1, baked: 1 },
  /** A magpie comes along and brings small finds, see features/magpie.ts. */
  magpie: { raw: 1, twice: 1, strong: 1, baked: 1 },
  /** Small enemies go for them before anybody else, every few hits strike all around them, and every few hits they take are softer, see features/larder.ts. No plant has these. */
  lures: { raw: 1, twice: 1, strong: 1, baked: 1 },
  whirls: { raw: 1, twice: 1, strong: 1, baked: 1 },
  softens: { raw: 1, twice: 1, strong: 1, baked: 1 },
} as const satisfies Record<string, { raw: number; twice: number; strong: number; baked: number }>;
export type BuffId = keyof typeof BUFFS;
export const BUFF_IDS = Object.keys(BUFFS) as BuffId[];
export const isBuffId = (value: unknown): value is BuffId => typeof value === 'string' && Object.hasOwn(BUFFS, value);
/** How far the light of someone who glows reaches, in tiles, for each point of `glows`. */
export const GLOWS = 3.5;
/** How many times as much something gives while `bounty` works. Rare finds and seeds stay as they are. */
export const BOUNTY = 3;
/** On top of `crits` at night. */
export const NIGHT_CRITS = 0.05;
export const isNight = (now: number) => phaseAt(now).phase === 'night';
export type Buffs = { readonly [B in BuffId]?: number };

/** Which plant has which. Star berries heal instead. */
export const BUFF_OF = {
  dewberry: 'mends', unicorn_carrot: 'shows', acorn_squash: 'armor', elderberry: 'crits', bellsquash: 'hearts',
  glowcap: 'glows', moonmorel: 'luck', bilberry: 'flow', heartbeet: 'rages', buckwheat: 'quick',
  cloudberry: 'dash', edelweiss: 'steady',
} as const satisfies { readonly [I in ItemId]?: BuffId };
export type BuffPlant = keyof typeof BUFF_OF;
const hasBuff = (item: ItemId): item is BuffPlant => Object.hasOwn(BUFF_OF, item);
/** What these plants do together: the raw buff of each, and a stronger one where there are two or three of it. From the oven each is as strong as with three, and stronger still where there are more of it, so that pies are worth their price. */
export function buffsOf(plants: readonly ItemId[], baked = false): Buffs {
  const all: { [B in BuffId]?: number } = {};
  for (const plant of plants) if (hasBuff(plant)) {
    const many = plants.filter(p => p === plant).length;
    all[BUFF_OF[plant]] = BUFFS[BUFF_OF[plant]][baked ? many > 1 ? 'baked' : 'strong' : many > 2 ? 'strong' : many > 1 ? 'twice' : 'raw'];
  }
  return all;
}

const MINUTE = 60_000;
/** How long the buff of a raw plant works, in milliseconds. A better dish lasts longer, see LASTS in station.ts. */
const RAW_LASTS = 4 * MINUTE;

/** Health that comes back bit by bit: `much` every `each` milliseconds, `times` times. */
export interface Healing { much: number; each: number; times: number }
/** To add one, such as a dish, give it a line in FOODS. Everything else follows from it: eating, the words and the countdown. lasts: how long its buffs work, or its healing if it has no buffs. */
export interface Food { heals?: Healing; does?: Buffs; lasts: number; /** Only one of these works at a time. */ special?: true }
const heals = (much: number, times = 10): Healing => ({ much, each: 2000, times });
const raw = (plant: BuffPlant): Food => ({ does: buffsOf([plant]), lasts: RAW_LASTS });
const only = (healing: Healing): Food => ({ heals: healing, lasts: healing.each * healing.times });
/** healing: only for dishes with star berries in them, because that is what star berries do. Every other dish is about its buffs, so that not everything heals. */
const dish = (id: DishId, healing?: Healing): Food => ({ ...(healing && { heals: healing }), does: { ...buffsOf(plantsOf(id), DISHES[id].how === 'oven'), ...DISHES[id].special }, ...(DISHES[id].special && { special: true }), lasts: DISH_LASTS[DISHES[id].how] });
const LIST = {
  /** One heart in all. A Wooden Staff gives a friend nearly as much in one cast. */
  starberry: only(heals(2)),
  dewberry: raw('dewberry'), unicorn_carrot: raw('unicorn_carrot'), acorn_squash: raw('acorn_squash'), elderberry: raw('elderberry'), bellsquash: raw('bellsquash'),
  glowcap: raw('glowcap'), moonmorel: raw('moonmorel'), bilberry: raw('bilberry'), heartbeet: raw('heartbeet'), buckwheat: raw('buckwheat'),
  cloudberry: raw('cloudberry'), edelweiss: raw('edelweiss'),
  // Dishes, see dishes.ts. Three star berries in one salad work three times as hard as one.
  star_salad: only(heals(6)),
  /** Chopped on the beat. */
  fine_star_salad: only(heals(7)),
  meadow_tart: dish('meadow_tart', heals(3, 20)),
  three_berry_pie: dish('three_berry_pie', heals(3)),
  silk_soup: dish('silk_soup', heals(2, 15)),
  dewberry_compote: dish('dewberry_compote'),
  cloudberry_crumble: dish('cloudberry_crumble'),
  roasted_squash: dish('roasted_squash'),
  morel_skewers: dish('morel_skewers'),
  glowcap_broth: dish('glowcap_broth'),
  stuffed_squash: dish('stuffed_squash'),
  lantern_soup: dish('lantern_soup'),
  wartlock_stew: dish('wartlock_stew'),
  cloud_pudding: dish('cloud_pudding', heals(4)),
  glazed_carrots: dish('glazed_carrots'),
  baked_acorn_squash: dish('baked_acorn_squash'),
  elderberry_syrup: dish('elderberry_syrup'),
  bilberry_bowl: dish('bilberry_bowl'),
  heartbeet_soup: dish('heartbeet_soup'),
  gilded_porridge: dish('gilded_porridge'),
  edelweiss_tea: dish('edelweiss_tea'),
  berry_jam: dish('berry_jam', heals(3)),
  carrot_soup: dish('carrot_soup'),
  star_stew: dish('star_stew', heals(4)),
  cloud_jam: dish('cloud_jam'),
  midnight_jam: dish('midnight_jam'),
  stubborn_stew: dish('stubborn_stew'),
  wayfinder_soup: dish('wayfinder_soup'),
  foragers_hash: dish('foragers_hash'),
  squash_roast: dish('squash_roast'),
  tiptoe_fritters: dish('tiptoe_fritters'),
  nutshell_pie: dish('nutshell_pie'),
  magpie_pie: dish('magpie_pie'),
  shooting_star_pie: dish('shooting_star_pie'),
  harvest_moon_crepes: dish('harvest_moon_crepes'),
  hog_biscuits: dish('hog_biscuits'),
  honey_carrots: dish('honey_carrots'),
  picnic_skillet: dish('picnic_skillet'),
  whirly_omelet: dish('whirly_omelet'),
  cloud_fondue: dish('cloud_fondue'),
} satisfies { readonly [I in ItemId]?: Food };
/** A boosted dish does the same for longer. One that only heals goes on healing for as long. */
const boosted = (food: Food): Food => (food.does ? { ...food, lasts: food.lasts * LONGER } : only({ ...food.heals!, times: food.heals!.times * LONGER }));
export type FoodId = keyof typeof LIST | ShiningId;
const COOKED: readonly (DishId | typeof FINE_SALAD)[] = [...(Object.keys(DISHES) as DishId[]), 'fine_star_salad'];
export const FOODS = { ...LIST, ...Object.fromEntries(COOKED.map(id => [`shining_${id}`, boosted(LIST[id])])) } as Readonly<Record<FoodId, Food>>;
export const isFood = (item: unknown): item is FoodId => typeof item === 'string' && Object.hasOwn(FOODS, item);
/** All the health that it gives. */
export const healsInAll = (id: FoodId): number => { const { heals: h } = FOODS[id]; return h ? h.much * h.times : 0; };

/** Something that somebody ate whose buffs still work. does: what is left of its buffs, also those that a stronger one from another food covers for now. until: by the clock of whoever keeps it. season: the spice in it, whose trick works as long. */
export interface Eaten { food: FoodId; until: number; lasts: number; does: Buffs; season?: SpiceId }
/** How many foods work at once, however many buffs each has. Those that only heal don't count, unless there is a spice in them. */
export const MOST_FOODS = 3;
/** What someone's cooking knacks do for what they eat. glows: how many times as long a boosted dish works. foods: how many work at once. */
export interface Eater { readonly glows: number; readonly foods: number }
export const PLAIN_EATER: Eater = { glows: 1, foods: MOST_FOODS };
export const eaterOf = (longGlow: boolean, appetite: boolean): Eater => ({ glows: longGlow ? KNACK.lasts : 1, foods: appetite ? KNACK.foods : MOST_FOODS });
const idsIn = (does: Buffs) => Object.keys(does) as BuffId[];
/** Another food with a buff that already works is of use once less than this part of it is left. */
const RENEWS = 0.5;
/** The same food just starts its time over, but not within so many milliseconds, so that a second press by accident costs nothing. */
const AGAIN = 5000;
/** Whether another food has each of these buffs at least as strong, and the same spice, until then. */
const covered = ({ does, season }: Pick<Eaten, 'does' | 'season'>, until: number, by: readonly Eaten[]) => (!season || by.some(e => e.season === season && e.until >= until)) && idsIn(does).every(buff => by.some(e => (e.does[buff] ?? 0) >= does[buff]! && e.until >= until));

/** How long the trick of a spice works: as long as the dish, and in one that only heals as long as a dish made there would. */
const lastsWith = (food: FoodId, season?: SpiceId) => (FOODS[food].does || !season ? FOODS[food].lasts : DISH_LASTS.board * (isShining(food) ? LONGER : 1));
/** What works after someone eats this too, or null if it would bring them nothing. The same buff from two foods doesn't add up: the stronger counts, and the weaker takes over when that one ends. When there are more than work at once for them, the one that ends the soonest makes room. */
export function afterEating(eaten: readonly Eaten[], food: FoodId, now: number, season?: SpiceId, by: Eater = PLAIN_EATER): Eaten[] | null {
  const { does = {} } = FOODS[food], lasts = lastsWith(food, season) * (isShining(food) ? by.glows : 1), what = { does, ...(season && { season }) }, old = eaten.filter(e => e.until > now && !(FOODS[food].special && FOODS[e.food].special && e.food !== food));
  const same = old.find(e => e.food === food), others = old.filter(e => e !== same);
  if (same ? now + lasts - same.until < AGAIN || same.season === season && covered(what, now + lasts, others) : covered(what, now + lasts * RENEWS, old)) return null;
  const next: Eaten = { food, until: now + lasts, lasts, ...what };
  // Whatever would never count again doesn't keep its place.
  const stay = others.filter(e => !covered(e, e.until, [next])).sort((a, b) => a.until - b.until);
  return [...stay.slice(Math.max(0, stay.length + 1 - by.foods)), next];
}
/** Whether someone would eat this now. healing: the food whose health is still coming back to them. */
export const canEat = (eaten: readonly Eaten[], healing: FoodId | null, food: FoodId, now: number, season?: SpiceId, by: Eater = PLAIN_EATER) => (FOODS[food].does || season ? afterEating(eaten, food, now, season, by) !== null : healing !== food);
/** Everything that works for them right now. */
export const buffsNow = (eaten: readonly Eaten[], now: number): Buffs => {
  const all: { [B in BuffId]?: number } = {};
  for (const { does, until } of eaten) if (until > now) for (const buff of idsIn(does)) all[buff] = Math.max(all[buff] ?? 0, does[buff]!);
  return all;
};
