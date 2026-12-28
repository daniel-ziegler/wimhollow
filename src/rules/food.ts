// What people can eat, in worlds with gear, and what it does for them. The server and the browser both work with this.
// Each plant has one buff of its own: a small one raw, and a stronger one when three of it go in the pot. It works only for whoever eats.
import { DISHES, type DishId, type FINE_SALAD } from './dishes';
import type { ShiningId } from './gear-items';
import { LASTS as DISH_LASTS, LONGER } from './station';
import type { ItemId } from './items';
import { phaseAt } from './daytime';

/** The buffs and how much each does, raw and with three in the pot. Never rename one, because running buffs are saved with it. */
export const BUFFS = {
  /** This part more from all healing. */
  mends: { raw: 0.15, strong: 0.25 },
  /** Whatever can be gathered this close shimmers, in tiles. From `strong` on, rare finds have their own color. */
  shows: { raw: 12, strong: 24 },
  /** Points of armor, see lessBy in features/shield.ts. */
  armor: { raw: 10, strong: 20 },
  /** The chance of a critical hit. At night there is more of it, see NIGHT_CRITS. */
  crits: { raw: 0.1, strong: 0.15 },
  hearts: { raw: 1, strong: 2 },
  /** A light leads to so many places that they haven't found yet. */
  leads: { raw: 1, strong: 2 },
  /** So many times as far as someone who eats it raw. */
  glows: { raw: 1, strong: 2 },
  /** This part more rare finds from rocks and trees. */
  luck: { raw: 0.5, strong: 1 },
  /** Spirit energy comes back this part faster. */
  flow: { raw: 0.25, strong: 0.5 },
  /** Small enemies don't notice them until they attack one. With 2 that first hit doesn't tell on them either. */
  hides: { raw: 1, strong: 2 },
  /** The next time they would be knocked out they stay up with this part of their health, and it is used up. */
  saves: { raw: 0.25, strong: 0.5 },
  /** This part more damage below half of their health. */
  rages: { raw: 0.15, strong: 0.25 },
  quick: { raw: 0.1, strong: 0.15 },
  /** This part of the wait for a dash is gone. */
  dash: { raw: 0.25, strong: 0.4 },
  /** Nothing pushes them. With 2 honey doesn't slow them down either. */
  steady: { raw: 1, strong: 2 },
} as const satisfies Record<string, { raw: number; strong: number }>;
export type BuffId = keyof typeof BUFFS;
export const BUFF_IDS = Object.keys(BUFFS) as BuffId[];
export const isBuffId = (value: unknown): value is BuffId => typeof value === 'string' && Object.hasOwn(BUFFS, value);
/** How far the light of someone who glows reaches, in tiles, for each point of `glows`. */
export const GLOWS = 3.5;
/** On top of `crits` at night. */
export const NIGHT_CRITS = 0.05;
export const isNight = (now: number) => phaseAt(now).phase === 'night';
export type Buffs = { readonly [B in BuffId]?: number };

/** Which plant has which. Star berries heal instead. */
export const BUFF_OF = {
  dewberry: 'mends', unicorn_carrot: 'shows', acorn_squash: 'armor', elderberry: 'crits', bellsquash: 'hearts', lantern_gourd: 'leads',
  glowcap: 'glows', moonmorel: 'luck', bilberry: 'flow', button_squash: 'hides', moon_truffle: 'saves', heartbeet: 'rages', buckwheat: 'quick',
  cloudberry: 'dash', edelweiss: 'steady',
} as const satisfies { readonly [I in ItemId]?: BuffId };
export type BuffPlant = keyof typeof BUFF_OF;
const hasBuff = (item: ItemId): item is BuffPlant => Object.hasOwn(BUFF_OF, item);
/** What these plants do together: the raw buff of each, and the strong one where there are three. */
export function buffsOf(plants: readonly ItemId[]): Buffs {
  const all: { [B in BuffId]?: number } = {};
  for (const plant of plants) if (hasBuff(plant)) all[BUFF_OF[plant]] = BUFFS[BUFF_OF[plant]][plants.filter(p => p === plant).length >= 3 ? 'strong' : 'raw'];
  return all;
}

const MINUTE = 60_000;
/** How long the buff of a raw plant works, in milliseconds. A better dish lasts longer, see LASTS in station.ts. */
const RAW_LASTS = 3 * MINUTE;

/** Health that comes back bit by bit: `much` every `each` milliseconds, `times` times. */
export interface Healing { much: number; each: number; times: number }
/** To add one, such as a dish, give it a line in FOODS. Everything else follows from it: eating, the words and the countdown. lasts: how long its buffs work, or its healing if it has no buffs. */
export interface Food { heals?: Healing; does?: Buffs; lasts: number }
const heals = (much: number, times = 10): Healing => ({ much, each: 2000, times });
const raw = (plant: BuffPlant): Food => ({ does: buffsOf([plant]), lasts: RAW_LASTS });
const only = (healing: Healing): Food => ({ heals: healing, lasts: healing.each * healing.times });
const dish = (id: DishId, healing: Healing): Food => ({ heals: healing, does: buffsOf(DISHES[id].mix), lasts: DISH_LASTS[DISHES[id].how] });
const LIST = {
  /** One heart in all. A Wooden Staff gives a friend nearly as much in one cast. */
  starberry: only(heals(2)),
  dewberry: raw('dewberry'), unicorn_carrot: raw('unicorn_carrot'), acorn_squash: raw('acorn_squash'), elderberry: raw('elderberry'), bellsquash: raw('bellsquash'), lantern_gourd: raw('lantern_gourd'),
  glowcap: raw('glowcap'), moonmorel: raw('moonmorel'), bilberry: raw('bilberry'), button_squash: raw('button_squash'), moon_truffle: raw('moon_truffle'), heartbeet: raw('heartbeet'), buckwheat: raw('buckwheat'),
  cloudberry: raw('cloudberry'), edelweiss: raw('edelweiss'),
  // Dishes, see dishes.ts. Three star berries in one salad work three times as hard as one.
  star_salad: only(heals(6)),
  /** Chopped on the beat. */
  fine_star_salad: only(heals(7)),
  meadow_tart: dish('meadow_tart', heals(3, 20)),
  three_berry_pie: dish('three_berry_pie', heals(3)),
  silk_soup: dish('silk_soup', heals(2, 15)),
  dewberry_compote: dish('dewberry_compote', heals(4)),
  cloudberry_crumble: dish('cloudberry_crumble', heals(5)),
  roasted_squash: dish('roasted_squash', heals(4)),
  morel_skewers: dish('morel_skewers', heals(5)),
  glowcap_broth: dish('glowcap_broth', heals(2)),
  stuffed_squash: dish('stuffed_squash', heals(5)),
  lantern_soup: dish('lantern_soup', heals(3)),
  wartlock_stew: dish('wartlock_stew', heals(5)),
  cloud_pudding: dish('cloud_pudding', heals(4)),
} satisfies { readonly [I in ItemId]?: Food };
/** A boosted dish does the same for longer. One that only heals goes on healing for as long. */
const boosted = (food: Food): Food => (food.does ? { ...food, lasts: food.lasts * LONGER } : only({ ...food.heals!, times: food.heals!.times * LONGER }));
export type FoodId = keyof typeof LIST | ShiningId;
const COOKED: readonly (DishId | typeof FINE_SALAD)[] = [...(Object.keys(DISHES) as DishId[]), 'fine_star_salad'];
export const FOODS = { ...LIST, ...Object.fromEntries(COOKED.map(id => [`shining_${id}`, boosted(LIST[id])])) } as Readonly<Record<FoodId, Food>>;
export const isFood = (item: unknown): item is FoodId => typeof item === 'string' && Object.hasOwn(FOODS, item);
/** All the health that it gives. */
export const healsInAll = (id: FoodId): number => { const { heals: h } = FOODS[id]; return h ? h.much * h.times : 0; };

/** Something that somebody ate whose buffs still work. does: those of its buffs that count, because the same one from two foods doesn't add up. until: by the clock of whoever keeps it. */
export interface Eaten { food: FoodId; until: number; lasts: number; does: Buffs }
/** How many buffs from food work at once. */
export const MOST_BUFFS = 3;
const idsIn = (does: Buffs) => Object.keys(does) as BuffId[];
export const countOf = (eaten: readonly Eaten[]) => eaten.reduce((sum, { does }) => sum + idsIn(does).length, 0);
const without = (eaten: Eaten, buff: BuffId): Eaten => { const { [buff]: _, ...does } = eaten.does; return { ...eaten, does }; };
/** A buff can be renewed once less than this part of it is left, so that nobody eats twice by accident. */
const RENEWS = 0.5;

/** longer: so many times as long as usual, from a spice. What works after someone eats this too, or null if it would bring them nothing. A weaker buff than the one they have doesn't count. When there are more than MOST_BUFFS, the ones that end the soonest make room. */
export function afterEating(eaten: readonly Eaten[], food: FoodId, now: number, longer = 1): Eaten[] | null {
  const { does = {} } = FOODS[food], lasts = FOODS[food].lasts * longer;
  let old = eaten.filter(e => e.until > now), brings: Buffs = {};
  for (const buff of idsIn(does)) {
    const has = old.find(e => e.does[buff] !== undefined), power = does[buff]!;
    if (has && (has.does[buff]! > power || (has.does[buff] === power && has.until - now > lasts * RENEWS))) continue;
    if (has) old = old.map(e => (e === has ? without(e, buff) : e));
    brings = { ...brings, [buff]: power };
  }
  if (!idsIn(brings).length) return null;
  old = old.filter(e => idsIn(e.does).length).sort((a, b) => a.until - b.until);
  while (old.length && countOf(old) + idsIn(brings).length > MOST_BUFFS) { old[0] = without(old[0]!, idsIn(old[0]!.does)[0]!); if (!idsIn(old[0].does).length) old.shift(); }
  return [...old, { food, until: now + lasts, lasts, does: brings }];
}
/** Whether someone would eat this now. healing: the food whose health is still coming back to them. */
export const canEat = (eaten: readonly Eaten[], healing: FoodId | null, food: FoodId, now: number) => (FOODS[food].does ? afterEating(eaten, food, now) !== null : healing !== food);
/** Everything that works for them right now. */
export const buffsNow = (eaten: readonly Eaten[], now: number): Buffs => Object.assign({}, ...eaten.filter(e => e.until > now).map(e => e.does));
