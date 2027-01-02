// Ondalo, the trader on the beach where the river ends. It gives useful things for what people find: the Spirit Mount (steed.ts) and three backpacks (PACKS in items.ts).
// The Homeward Button is the old spirit's on land that has it (stump-spirit.ts), for whoever has built a home, and Ondalo's only on older land. Becca swapped the two, because a home comes early and the mount later.
// A backpack does its work by being in the bag (spacesIn in items.ts). What the Homeward Button does is in homeward.ts.
import type { Adventure } from '../adventure';
import { HAS_STALL, isStallPatch, STALL, type StallPatch } from '../builds';
import { backpacks, isPack, PACK_ITEMS, PACKS, type ItemId, type Items, type Pack, type RecipeId } from '../items';
import type { WorldMap } from '../map';
import type { Spot } from '../spots';
import type { FROM_TRADER } from '../teaches';
import type { Player } from '../world';
import { campsGive, isTreasure, swapsFor, type Treasure } from './camp-grounds/treasures';
import { isDown } from './combat';
import type { Feature } from './feature';
import { isTraderOpen } from './meet-trader';
import { hasSpirit } from '../stump-spirit';
import { besideSpirit, hasBuiltHome } from './stump-spirit-stage';

/** What it has, and what it wants for the first of each, the second and so on. Nobody gets more of one than it has prices. */
export const WARES = {
  homeward_button: [{ glow_gem: 3, glowcap: 5 }],
} as const satisfies { readonly [I in ItemId]?: readonly Items[] };
/** Its three backpacks. Tobias wants people to be able to skip to the best one right away, and each to be much harder to get than the one before. So flax from the brook behind its beach is in all of them, and above the first one the rarer drops of strong enemies (RARE_DROPS in drops.ts) are what takes long: a mane from the forest, an eye from the Hollow, a heart from the mountain.
 * The big camps give all three for sure, one or two each night and camp (camp-grounds/treasures.ts), so the second is four camps or so and the third nine. The first takes one Bellstilt, whose first petal is sure. */
export const PACK_PRICES: Readonly<Record<Pack, Items>> = {
  flax_backpack: { brook_flax: 8, branch: 12, bell_petal: 1 },
  amber_backpack: { brook_flax: 14, amber: 8, golden_mane: 2, whirl_eye: 2 },
  golden_backpack: { brook_flax: 28, golden_wood: 6, golden_mane: 3, whirl_eye: 3, mountain_heart: 3 },
};
/** Whether this backpack is larger than what someone has, so that they can still use it. */
export const isLarger = (pack: Pack, bag: Readonly<Items>) => PACKS[pack] > backpacks(bag);
/** Recipes that it teaches, and what it wants for each. */
export const LESSONS = { spirit_lamp: { glow_gem: 4, glowcap: 6 } } as const satisfies { readonly [R in (typeof FROM_TRADER)[number]]: Items };
export type Lesson = keyof typeof LESSONS;
export const LESSON_IDS = Object.keys(LESSONS) as Lesson[];
const isLesson = (value: unknown): value is Lesson => typeof value === 'string' && Object.hasOwn(LESSONS, value);
export type Ware = keyof typeof WARES;
export const isWare = (value: unknown): value is Ware => typeof value === 'string' && Object.hasOwn(WARES, value);
/** What it wants for the next one, for someone with this bag. Null once they have all. */
export const priceOf = (ware: Ware, bag: Readonly<Items>): Items | null => (WARES[ware] as readonly Items[])[bag[ware] ?? 0] ?? null;

/** From how far away people can trade, in tiles, with some room for a message that comes late. */
const NEAR = 6;
/** Where it stands, measured from where people step out of a canoe: to their left on the screen, clear of the canoes that lie there. */
const ASIDE = { x: -3.1, z: 3 } as const;
/** How far from the sea it stands at least, in tiles, so that no wave runs over its feet. */
const DRY = 2.2;
/** Null on lands whose river doesn't end at a beach. */
export function traderSpot({ wild }: Pick<WorldMap, 'wild'>): Spot | null {
  const out = wild?.river?.ride?.out, sea = wild?.coast;
  if (!out) return null;
  const at = { x: out[0] + ASIDE.x, z: out[1] + ASIDE.z };
  // The sand isn't as wide on every land: where the sea reaches that place, it stands further up the beach.
  for (let i = 0; sea && i < 24 && sea.land(at.x, at.z) < DRY; i++) {
    const dx = sea.land(at.x + 0.5, at.z) - sea.land(at.x - 0.5, at.z), dz = sea.land(at.x, at.z + 0.5) - sea.land(at.x, at.z - 0.5), steep = Math.hypot(dx, dz) || 1;
    at.x += dx / steep * 0.25; at.z += dz / steep * 0.25;
  }
  return at;
}

/** Whether this person is close enough to trade, and Ondalo talks to them yet. */
export function besideTrader(adventure: Adventure, player: Player): boolean {
  const [stands] = adventure.thingsOf('trader');
  return stands !== undefined && Math.hypot(stands.x - player.x, stands.z - player.z) <= NEAR && isTraderOpen(adventure, player);
}
/** Whether they are with whoever sells the Homeward Button and moves homes. */
export const besideHomeSeller = (adventure: Adventure, player: Player) => (hasSpirit(adventure.land.map) ? besideSpirit : besideTrader)(adventure, player);
/** `has`: how many of it they had when they asked, so that asking twice never pays twice. */
function trade(adventure: Adventure, player: Player, ware: Ware, has: unknown) {
  const bag = adventure.bag(player), price = priceOf(ware, bag);
  const beside = ware === 'homeward_button' ? besideHomeSeller(adventure, player) && (!hasSpirit(adventure.land.map) || hasBuiltHome(adventure, player)) : besideTrader(adventure, player);
  if (!price || !beside || (has ?? 0) !== (bag[ware] ?? 0)) return;
  if (adventure.take(player, price)) adventure.give(player, { [ware]: 1 });
}
/** The new backpack takes the place of a smaller one. */
function pack(adventure: Adventure, player: Player, item: Pack) {
  if (!besideTrader(adventure, player) || !isLarger(item, adventure.bag(player)) || !adventure.take(player, PACK_PRICES[item])) return;
  adventure.give(player, { [item]: 1 });
  for (const old of PACK_ITEMS) if (PACKS[old] < PACKS[item] && adventure.bag(player)[old]) adventure.take(player, { [old]: adventure.bag(player)[old]! });
}
/** Whoever has one, two or three Deeper Backpacks from before gets the backpack with as many spaces, once. The old ones stay in the save, so going back loses nothing either. */
export function changeOld(adventure: Adventure, player: Player) {
  const bag = adventure.bag(player), had = Math.min(PACK_ITEMS.length, bag.deeper_backpack ?? 0), item = PACK_ITEMS[had - 1];
  if (item && PACK_ITEMS.every(id => !bag[id])) adventure.give(player, { [item]: 1 });
}
function teach(adventure: Adventure, player: Player, recipe: Lesson & RecipeId) {
  if (!besideTrader(adventure, player) || adventure.hasLearned(player, recipe)) return;
  if (adventure.take(player, LESSONS[recipe])) adventure.learnFor(player, recipe);
}

/** One treasure of the camps for two of another land, or for a lot of what people gather. way: which of those prices. Only where camps give them. */
function swap(adventure: Adventure, player: Player, item: Treasure, way: unknown) {
  const price = typeof way === 'number' ? swapsFor(item)[way] : undefined;
  if (price && campsGive(adventure.land.map) && besideTrader(adventure, player) && adventure.take(player, price)) adventure.give(player, { [item]: 1 });
}

/** On trial (`HAS_STALL`): a patch, once. */
function sew(adventure: Adventure, player: Player, patch: StallPatch) {
  if (!HAS_STALL.has(adventure) || !besideTrader(adventure, player) || adventure.bag(player)[patch]) return;
  if (adventure.take(player, STALL[patch])) adventure.give(player, { [patch]: 1 });
}

export const trader: Feature = {
  gear: true,
  open(adventure) {
    const at = traderSpot(adventure.land.map), there = adventure.thingsOf('trader');
    if (at && there.length === 1 && Math.hypot(there[0]!.x - at.x, there[0]!.z - at.z) < 0.1) return;
    for (const old of there) adventure.remove(old);
    if (!at) return;
    adventure.clearGround(at.x, at.z);
    adventure.add('trader', at.x, at.z);
  },
  joined: changeOld,
  ask(adventure, player, { trade: ware, has, learn, patch, backpack, treasure, way }) {
    if (isDown(adventure, player)) return;
    if (isWare(ware)) trade(adventure, player, ware, has);
    else if (isTreasure(treasure)) swap(adventure, player, treasure, way);
    else if (isPack(backpack)) pack(adventure, player, backpack);
    else if (isLesson(learn)) teach(adventure, player, learn);
    else if (isStallPatch(patch)) sew(adventure, player, patch);
  },
};
