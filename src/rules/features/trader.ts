// Ondalo, the trader on the beach where the river ends. It gives useful things for what people find: the Homeward Button once to each person, and the Deeper Backpack three times.
// The Deeper Backpack does its work by being in the bag (spacesIn in items.ts). The Homeward Button takes whoever presses it home.
import type { Adventure } from '../adventure';
import type { ItemId, Items } from '../items';
import type { WorldMap } from '../map';
import type { Spot } from '../spots';
import type { Player } from '../world';
import { isRiding } from './canoe';
import { isDown } from './combat';
import type { Feature } from './feature';
import { wakesAt } from './revive';

/** What it has, and what it wants for the first of each, the second and so on. Nobody gets more of one than it has prices.
 * It rubs beeswax into its pack against the rain, and bell petals look like the flower that it woke up in. Those come from Bellstilts, so they are only in the later prices. */
export const WARES = {
  homeward_button: [{ glow_gem: 3, glowcap: 5 }],
  deeper_backpack: [
    { reed: 8, branch: 12, glow_gem: 4, beeswax: 3 },
    { reed: 10, branch: 16, glow_gem: 5, beeswax: 4, bell_petal: 2 },
    { reed: 12, branch: 20, glow_gem: 6, beeswax: 5, bell_petal: 4 },
  ],
} as const satisfies { readonly [I in ItemId]?: readonly Items[] };
export type Ware = keyof typeof WARES;
export const isWare = (value: unknown): value is Ware => typeof value === 'string' && Object.hasOwn(WARES, value);
/** What it wants for the next one, for someone with this bag. Null once they have all. */
export const priceOf = (ware: Ware, bag: Readonly<Items>): Items | null => WARES[ware][bag[ware] ?? 0] ?? null;

/** From how far away people can trade, in tiles, with some room for a message that comes late. */
const NEAR = 6;
/** Where it stands, measured from where people step out of a canoe: to their left on the screen, clear of the canoes that lie there. */
const ASIDE = { x: -3.1, z: 3 } as const;
/** Null on lands whose river doesn't end at a beach. */
export function traderSpot({ wild }: Pick<WorldMap, 'wild'>): Spot | null {
  const out = wild?.river?.ride?.out;
  return out ? { x: out[0] + ASIDE.x, z: out[1] + ASIDE.z } : null;
}

/** Whether this person is close enough to trade. */
export function besideTrader(adventure: Adventure, player: Player): boolean {
  const [stands] = adventure.thingsOf('trader');
  return stands !== undefined && Math.hypot(stands.x - player.x, stands.z - player.z) <= NEAR;
}
/** `has`: how many of it they had when they asked, so that asking twice never pays twice. */
function trade(adventure: Adventure, player: Player, ware: Ware, has: unknown) {
  const bag = adventure.bag(player), price = priceOf(ware, bag);
  if (!price || !besideTrader(adventure, player) || (has ?? 0) !== (bag[ware] ?? 0)) return;
  if (adventure.take(player, price)) adventure.give(player, { [ware]: 1 });
}
function goHome(adventure: Adventure, player: Player) {
  if (!adventure.bag(player).homeward_button || isRiding(adventure, player)) return;
  const { x, z } = wakesAt(adventure, player);
  adventure.moveTo(player, x, z);
  adventure.news('trader', { home: true }, player);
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
  ask(adventure, player, { trade: ware, has, home }) {
    if (isDown(adventure, player)) return;
    if (isWare(ware)) trade(adventure, player, ware, has);
    else if (home === true) goHome(adventure, player);
  },
};
