// What people can eat, in worlds with gear, and what it does for them. The server and the browser both work with this.
// Each plant has one buff of its own: a small one raw, a stronger one when two of it are in a dish, and the strongest with three. It works only for whoever eats.
import { DISHES, isDishId, plantsOf, unboosted, versionOf, type DishId, type FINE_SALAD, type Version } from './dishes';
import { MENU, type DeliciousId, type ExquisiteId, type ShiningId } from './gear-items';
import { LASTS as DISH_LASTS } from './station';
import type { ItemId } from './items';
import { FIXED, isTrick, lastsIn, seasonOf, spicesIn, strongIn, type Season } from './spices';
import { phaseAt } from './daytime';

/** The buffs and how much each does: raw, with two of the plant in a dish, with three, and with two or three of it out of the oven. What only counts in whole steps is as strong with two as with three. Never rename one, because running buffs are saved with it. */
export const BUFFS = {
  /** Out of combat, health comes back by itself this part faster, see HERO.heals in features/combat.ts. What the first dish does, because Tobias wants the simplest food to be plain healing between fights. */
  rests: { raw: 1, twice: 2, strong: 4, baked: 5 },
  /** This part more from all healing. No plant has it any more. */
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
  /** This part more damage, always. */
  strikes: { raw: 0.05, twice: 0.07, strong: 0.1, baked: 0.14 },
  /** This part more damage below half of their health. No plant has it any more. */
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
  dewberry: 'rests', unicorn_carrot: 'shows', acorn_squash: 'armor', elderberry: 'crits', bellsquash: 'hearts',
  glowcap: 'glows', moonmorel: 'luck', bilberry: 'flow', heartbeet: 'strikes', buckwheat: 'quick',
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

/** Food that heals gives so many times as much while no enemy is after whoever ate it. Tobias chose this, so that it is the way to get health back between fights and no endless potion in one. Everything in this file is what it gives in a fight. */
export const CALM_HEALS = 4;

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
const dish = (id: DishId, healing?: Healing): Food => ({ ...(healing && { heals: healing }), does: { ...buffsOf(plantsOf(id), DISHES[id].how === 'oven'), ...DISHES[id].also, ...DISHES[id].special }, ...(DISHES[id].special && { special: true }), lasts: DISH_LASTS[DISHES[id].how] });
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
  stubborn_stew: dish('stubborn_stew', heals(4)),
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

/** What a version of a dish has more than the plain one: this part of its strength and of its time. Tobias chose these. */
export const BETTER: Readonly<Record<Version, { stronger: number; longer: number }>> = { plain: { stronger: 0, longer: 0 }, tasty: { stronger: 0.25, longer: 0.5 }, delicious: { stronger: 0.5, longer: 1 }, exquisite: { stronger: 0.6, longer: 1.25 } };
/** How many times as strong and as long as the plain dish: what the version adds, and what honey and edelweiss do. */
const timesOf = (food: FoodId, season?: Season) => { const { stronger, longer } = BETTER[versionOf(food)], on = spicesIn(season), more = 1 + strongIn(season) / 100; return { strength: 1 + stronger + (on.includes('edelweiss') ? FIXED.stronger * more : 0), length: 1 + longer + (on.includes('grumble_honey') ? FIXED.longer * more : 0) + lastsIn(season) / 100 }; };
/** What can be a little stronger. The others only count in whole steps, or there is nothing about them that could be more, so in a better dish they just last longer. */
const GROWS: readonly BuffId[] = ['rests', 'mends', 'shows', 'armor', 'crits', 'hearts', 'glows', 'luck', 'flow', 'saves', 'rages', 'strikes', 'quick'];
const neat = (much: number) => Math.round(much * 1000) / 1000;
function stronger(does: Buffs, by: number): Buffs {
  if (by === 1) return does;
  return Object.fromEntries((Object.entries(does) as [BuffId, number][]).map(([buff, much]) => [buff,
    // What grows is how fast the dash comes back, so that the wait never gets down to nothing.
    buff === 'dash' ? neat(1 - 1 / (1 + much / (1 - much) * by)) : buff === 'saves' ? Math.min(1, neat(much * by)) : buff === 'armor' ? Math.round(much * by) : GROWS.includes(buff) ? neat(much * by) : much]));
}
function better(food: Food, { strength, length }: { strength: number; length: number }): Food {
  const more = food.heals && { ...food.heals, much: Math.round(food.heals.much * strength) };
  return food.does ? { ...food, ...(more && { heals: more }), does: stronger(food.does, strength), lasts: Math.round(food.lasts * length) } : only({ ...more!, times: Math.round(more!.times * length) });
}
export type FoodId = keyof typeof LIST | ShiningId | DeliciousId | ExquisiteId;
const COOKED: readonly (DishId | typeof FINE_SALAD)[] = [...(Object.keys(DISHES) as DishId[]), 'fine_star_salad'];
const versions = (ids: readonly (DishId | typeof FINE_SALAD)[], name: 'shining' | 'delicious' | 'exquisite') => ids.map(id => [`${name}_${id}`, better(LIST[id], timesOf(`${name}_${id}` as FoodId))]);
export const FOODS = { ...LIST, ...Object.fromEntries([...versions(COOKED, 'shining'), ...versions(MENU, 'delicious'), ...versions(MENU, 'exquisite')]) } as Readonly<Record<FoodId, Food>>;
/** What it does with these spices on it. Their tricks are in features/spices.ts. */
export const foodWith = (food: FoodId, season?: Season): Food => (lastsIn(season) || spicesIn(season).some(id => !isTrick(id)) ? better(LIST[unboosted(food)], timesOf(food, season)) : FOODS[food]);
/** Edelweiss is a spice now and nobody eats it by itself, but what it did for those who had just eaten it goes on. */
export const isFood = (item: unknown): item is FoodId => typeof item === 'string' && Object.hasOwn(FOODS, item);
export const isEdible = (item: unknown): item is FoodId => isFood(item) && item !== 'edelweiss';

/** Something that somebody ate whose buffs still work. does: what is left of its buffs, also those that a stronger one from another food covers for now. until: by the clock of whoever keeps it. season: the spices on it, whose trick works as long. */
export interface Eaten { food: FoodId; until: number; lasts: number; does: Buffs; season?: Season }
/** How many foods work at once, however many buffs each has. Those that only heal don't count, unless there is a spice in them. */
export const MOST_FOODS = 3;
const idsIn = (does: Buffs) => Object.keys(does) as BuffId[];
/** Another food with a buff that already works is of use once less than this part of it is left. */
const RENEWS = 0.5;
/** After food kept someone on their feet, they can't eat more of that kind for so long, in milliseconds. */
export const SAVES_AGAIN = 600_000;
/** Eating takes this long, in milliseconds, with the button held all the time, and people walk at this part of their speed meanwhile. Tobias wants it to be a real cost in a fight, and long enough to see what makes room. */
export const EATS = { takes: 3000, pace: 0.4 } as const;
const tricksOn = (season?: Season) => spicesIn(season).filter(isTrick);
/** Whether another food has each of these buffs at least as strong, and the same trick, until then. */
const covered = ({ does, season }: Pick<Eaten, 'does' | 'season'>, until: number, by: readonly Eaten[]) => tricksOn(season).every(trick => by.some(e => tricksOn(e.season).includes(trick) && e.until >= until)) && idsIn(does).every(buff => by.some(e => (e.does[buff] ?? 0) >= does[buff]! && e.until >= until));
const surpriseOf = (food: FoodId): Buffs => { const id = unboosted(food); return (isDishId(id) && DISHES[id].special) || {}; };
/** Whether its surprise works. A friend who only got a share has none. */
const surprises = ({ food, does }: Pick<Eaten, 'food' | 'does'>) => idsIn(surpriseOf(food)).some(buff => does[buff]);

/** Each recipe works once for each person, whatever its version and its spices. */
const sameRecipe = (a: FoodId, b: FoodId) => unboosted(a) === unboosted(b);
const RANKS = { plain: 0, tasty: 1, delicious: 2, exquisite: 3 } as const satisfies Record<Version, number>;
const rankOf = (food: FoodId) => RANKS[versionOf(food)];
/** For a share of a friend's dish, which nobody chooses: whether this is the same recipe but weaker than what works already: a lower version, or the same one with nothing better about it. What was used up of the old one doesn't count any more. */
function isWeaker(old: Eaten, next: Eaten): boolean {
  if (!sameRecipe(old.food, next.food)) return false;
  const more = (a: Eaten, b: Eaten) => idsIn(a.does).some(buff => a.does[buff]! > (b.does[buff] ?? 0) + 1e-9), trick = (a: Eaten, b: Eaten) => tricksOn(a.season).some(id => !tricksOn(b.season).includes(id)), by = rankOf(next.food) - rankOf(old.food);
  if (by || more(next, old)) return by < 0 && !more(next, old);
  return !(next.lasts > old.lasts || trick(next, old)) && (next.lasts < old.lasts || more(old, next) || trick(old, next));
}
/** Whether anything of it is left. */
const works = ({ until, does, season }: Eaten, now: number) => until > now && (idsIn(does).length > 0 || tricksOn(season).length > 0);
/** The same recipe that still works for someone and isn't worse than this, which is why they can't eat this until that runs out. Tobias's rule: only a strictly better version replaces one, whatever the spices. null if there is none. */
export function runningOne(eaten: readonly Eaten[], healing: FoodId | null, food: FoodId, now: number): FoodId | null {
  const stops = (one: FoodId) => sameRecipe(one, food) && rankOf(one) >= rankOf(food);
  return eaten.find(e => works(e, now) && stops(e.food))?.food ?? (healing && stops(healing) ? healing : null);
}

/** What stays while someone eats, and what that does. The trick of a spice works as long as the dish, and in one that only heals as long as a dish made there would. */
function eating(food: FoodId, now: number, season?: Season): Eaten {
  const { does = {}, lasts } = foodWith(food, season), long = FOODS[food].does || !tricksOn(season).length ? lasts : Math.round(DISH_LASTS.board * timesOf(food, season).length);
  return { food, until: now + long, lasts: long, does, ...(season && { season }) };
}
/** Whatever would never count again doesn't keep its place. */
const stays = (others: readonly Eaten[], next: Eaten) => others.filter(e => !covered(e, e.until, [next])).sort((a, b) => a.until - b.until);
/** What works after someone eats this too, or null if it would bring them nothing. The same buff from two foods doesn't add up: the stronger counts, and the weaker takes over when that one ends. When there are more than MOST_FOODS, the one that ends the soonest makes room. */
export function afterEating(eaten: readonly Eaten[], food: FoodId, now: number, season?: Season): Eaten[] | null {
  const next = eating(food, now, season), { lasts } = next, old = eaten.filter(e => e.until > now && !(FOODS[food].special && surprises(e) && e.food !== food));
  const twins = old.filter(e => sameRecipe(e.food, food)), others = old.filter(e => !twins.includes(e));
  if (runningOne(twins, null, food, now)) return null;
  // A better version always goes in the place of the one before.
  if (twins.length) return [...stays(others, next).slice(-(MOST_FOODS - 1)), next];
  if (covered(next, now + lasts * RENEWS, old)) return null;
  const stay = stays(others, next);
  return [...stay.slice(Math.max(0, stay.length + 1 - MOST_FOODS)), next];
}
/** From how close a friend gets a share of a dish that is made for sharing, in tiles. */
export const SHARES = 6;
export const isShared = (food: FoodId): boolean => { const id = unboosted(food); return isDishId(id) && DISHES[id].shares === true; };
/** What works for a friend close by after somebody else ate this: its buffs, without the surprise and without the trick of a spice. null if it would bring them nothing, or if three other foods work for them already, because nobody loses what they chose themselves. */
export function afterShare(eaten: readonly Eaten[], food: FoodId, now: number, season?: Season): Eaten[] | null {
  const fixed = seasonOf(spicesIn(season).filter(id => !isTrick(id)), lastsIn(season), strongIn(season)), all = eating(food, now, fixed), hidden = surpriseOf(food);
  const next = { ...all, does: Object.fromEntries(Object.entries(all.does).filter(([buff]) => !Object.hasOwn(hidden, buff))) as Buffs };
  const old = eaten.filter(e => e.until > now), twins = old.filter(e => sameRecipe(e.food, food));
  if (covered(next, now + next.lasts * RENEWS, old) || twins.some(e => surprises(e) || isWeaker(e, next))) return null;
  const stay = stays(old.filter(e => !twins.includes(e)), next);
  return stay.length < MOST_FOODS ? [...stay, next] : null;
}
/** Whether someone would eat this now. healing: the food whose health is still coming back to them. */
export const canEat = (eaten: readonly Eaten[], healing: FoodId | null, food: FoodId, now: number, season?: Season) => runningOne(eaten, healing, food, now) === null && (!(FOODS[food].does || tricksOn(season).length) || afterEating(eaten, food, now, season) !== null);
/** Everything that works for them right now. */
export const buffsNow = (eaten: readonly Eaten[], now: number): Buffs => {
  const all: { [B in BuffId]?: number } = {};
  for (const { does, until } of eaten) if (until > now) for (const buff of idsIn(does)) all[buff] = Math.max(all[buff] ?? 0, does[buff]!);
  return all;
};
