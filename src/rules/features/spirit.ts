// Spirit energy: the pendant holds it, and right clicks and strong patches use it up. How much it holds and how fast it comes back is in ENERGIES (rules/spirit.ts).
// Without a pendant there is none, so whatever costs some does nothing. Everything asks spend() here, and it only counts with the newer kind of gear.
import type { Adventure, Note } from '../adventure';
import { energyIn } from '../items';
import { ENERGIES, ENERGY_PATCHES, FLOW, holdsOf, SPIRIT, type Energy } from '../spirit';
import { round } from '../numbers';
import type { Player } from '../world';
import { buildOf } from './build';
import { drainPlayer, healthOf, HURT, STRUCK } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';

/** What a browser hears about its own: so much of `most` now, and `gains` more each second. short: something didn't work because there was too little. brims: a Full Moon works while there is plenty. bleeds: a Blood Thistle pays for a right click with health. */
export type SpiritNews = { kind: Energy; left: number; most: number; gains: number; short?: true; brims?: true; bleeds?: true } | { kind: null };
/** at: when `left` was right. until: how long the fight goes on. told: what the browser goes by. */
interface Pool { kind: Energy; left: number; most: number; at: number; until: number; told: string }
const pools = new WeakMap<Player, Pool>();

const kindOf = (adventure: Adventure, player: Player): Energy | null => (SPIRIT.on ? energyIn(wornBy(adventure, player).pendant) : null);
/** What the board makes of a pendant: one that is quicker fills faster. */
const flowOf = (adventure: Adventure, player: Player, pool: Pool) => ENERGIES[pool.kind][adventure.now < pool.until ? 'fights' : 'calm'] * (buildOf(adventure, player).slots.pendant?.quicker ?? 1);
/** Counts what has come back since it was last looked at. */
function poolOf(adventure: Adventure, player: Player): Pool | null {
  const kind = kindOf(adventure, player), { now } = adventure;
  let pool = pools.get(player);
  if (!kind) { pools.delete(player); return null; }
  const most = holdsOf(kind, buildOf(adventure, player).slots.pendant?.holds);
  // Another kind begins full, which is no trick because nobody changes gear in a fight.
  if (pool?.kind !== kind) pools.set(player, pool = { kind, left: most, most, at: now, until: 0, told: '' });
  pool.most = most;
  pool.left = Math.min(most, pool.left + flowOf(adventure, player, pool) * Math.max(0, now - pool.at) / 1000); pool.at = now;
  return pool;
}
function tell(adventure: Adventure, player: Player, pool: Pool | null, short = false) {
  const { brims, bleeds } = buildOf(adventure, player).slots.weapon ?? {};
  adventure.news('spirit', (pool ? { kind: pool.kind, left: round(pool.left), most: pool.most, gains: round(flowOf(adventure, player, pool)), ...(short && { short }), ...(brims && { brims: true }), ...(bleeds && { bleeds }) } : { kind: null }) satisfies SpiritNews as Note, player);
}
const fighting = (adventure: Adventure, player: Player) => { const pool = poolOf(adventure, player); if (pool) pool.until = adventure.now + FLOW.fight; };

/** Whether they have this much. Always true for what is free, and with the gear from before. */
export const canSpend = (adventure: Adventure, player: Player, costs: number): boolean => !SPIRIT.on || costs <= 0 || (poolOf(adventure, player)?.left ?? 0) >= costs - 0.01;
/** Takes it, or returns false and takes nothing. quiet: too little of it isn't shown, for patches that try by themselves. */
export function spend(adventure: Adventure, player: Player, costs: number, quiet = false): boolean {
  if (!SPIRIT.on || costs <= 0) return true;
  const pool = poolOf(adventure, player), enough = canSpend(adventure, player, costs);
  if (pool && enough) pool.left = Math.max(0, pool.left - costs);
  if (enough || !quiet) tell(adventure, player, pool, !enough);
  return enough;
}
/** Whether a right click can be paid. With a Blood Thistle, health pays for the energy that is missing, but never the last of it. */
export const canPay = (adventure: Adventure, player: Player, costs: number, bleeds = false): boolean => canSpend(adventure, player, costs) || (bleeds && healthOf(adventure, player).health > missing(adventure, player, costs));
const missing = (adventure: Adventure, player: Player, costs: number) => Math.ceil((costs - (poolOf(adventure, player)?.left ?? 0)) * ENERGY_PATCHES.health);
export function payRight(adventure: Adventure, player: Player, costs: number, bleeds = false) {
  const pool = poolOf(adventure, player);
  if (!pool || !bleeds || canSpend(adventure, player, costs)) { spend(adventure, player, costs); return; }
  const health = missing(adventure, player, costs);
  pool.left = 0; tell(adventure, player, pool); drainPlayer(adventure, player, health);
}
/** Whether there is as much left as a Full Moon needs. It only looks, because buildOf() asks this while energy itself asks buildOf(). */
export const hasPlenty = (player: Player): boolean => { const pool = pools.get(player); return !!pool && pool.left >= pool.most * ENERGY_PATCHES.plenty; };
/** Gives some back. */
export function refill(adventure: Adventure, player: Player, much: number) {
  const pool = poolOf(adventure, player);
  if (!pool) return;
  pool.left = Math.min(pool.most, pool.left + much); tell(adventure, player, pool);
}
STRUCK.push((adventure, { player }) => { fighting(adventure, player); });
HURT.push((adventure, player) => { fighting(adventure, player); });

export const spirit: Feature = {
  gear: true,
  joined(adventure, player) { if (SPIRIT.on) tell(adventure, player, poolOf(adventure, player)); },
  left(_, player) { pools.delete(player); },
  step(adventure) {
    if (!SPIRIT.on) return;
    for (const player of adventure.players.values()) {
      // The browser counts on by itself, and hears only when something about that changes.
      const had = pools.get(player), pool = poolOf(adventure, player);
      if (!pool) { if (had) tell(adventure, player, null); continue; }
      const { brims, bleeds } = buildOf(adventure, player).slots.weapon ?? {}, now = [pool.kind, pool.most, flowOf(adventure, player, pool), !!brims, !!bleeds].join();
      if (now !== pool.told) { pool.told = now; tell(adventure, player, pool); }
    }
  },
};
