// Spirit energy: the pendant holds it, and Shift, right clicks and strong patches use it up. How much it holds and how fast it comes back is in ENERGIES (rules/spirit.ts).
// Without a pendant there is none, so whatever costs some does nothing. Everything asks spend() here, and it only counts with the newer kind of gear.
import type { Adventure, Note } from '../adventure';
import { energyIn } from '../items';
import { ENERGIES, ENERGY_PATCHES, isPlenty, holdsOf, SPIRIT, type Energy } from '../spirit';
import { round } from '../numbers';
import type { Player } from '../world';
import { buildOf } from './build';
import { drainPlayer, healthOf } from './combat';
import { inCombat } from './in-combat';
import type { Feature } from './feature';
import { fedOf } from './fed';
import { wornBy } from './gear';

/** What a browser hears about its own: so much of `most` now, and `gains` more each second. short: something didn't work because there was too little. brims: a Full Moon works while there is plenty. */
export type SpiritNews = { kind: Energy; left: number; most: number; gains: number; short?: true; brims?: true } | { kind: null };
/** at: when `left` was right. fights: whether they were in combat then. told: what the browser goes by. */
interface Pool { kind: Energy; left: number; most: number; at: number; fights: boolean; told: string }
const pools = new WeakMap<Player, Pool>();
/** Energy that the pendant they wear now has no room for, from one that they took off in this fight. It comes back with a pendant that has. */
const spare = new WeakMap<Player, number>();

const kindOf = (adventure: Adventure, player: Player): Energy | null => (SPIRIT.on ? energyIn(wornBy(adventure, player).pendant) : null);
/** What the board makes of a pendant: one that is quicker fills faster. */
const flowOf = (adventure: Adventure, player: Player, pool: Pool) => ENERGIES[pool.kind][pool.fights ? 'fights' : 'calm'] * (buildOf(adventure, player).slots.pendant?.quicker ?? 1) * (1 + (fedOf(player).flow ?? 0));
/** Counts what has come back since it was last looked at. */
function poolOf(adventure: Adventure, player: Player): Pool | null {
  const kind = kindOf(adventure, player), { now } = adventure;
  let pool = pools.get(player);
  const fights = inCombat(adventure, player);
  if (!fights) spare.delete(player);
  if (!kind) { if (pool && fights) spare.set(player, pool.left + (spare.get(player) ?? 0)); pools.delete(player); return null; }
  const most = holdsOf(kind, buildOf(adventure, player).slots.pendant?.holds);
  if (pool?.kind !== kind) {
    // Another kind begins full, but in a fight it has only what is left of the one before. So nobody gets energy by changing, and nobody loses any.
    const had = pool || spare.has(player) ? (pool?.left ?? 0) + (spare.get(player) ?? 0) : most, left = fights ? Math.min(most, had) : most;
    if (fights) spare.set(player, had - left);
    pools.set(player, pool = { kind, left, most, at: now, fights, told: '' });
  } else if (fights && most !== pool.most) {
    // A patch that changes how much it holds found no place with the new gear, or has one again.
    const had = pool.left + (spare.get(player) ?? 0);
    pool.left = Math.min(most, had); spare.set(player, had - pool.left);
  }
  pool.most = most;
  pool.left = Math.min(most, pool.left + flowOf(adventure, player, pool) * Math.max(0, now - pool.at) / 1000); pool.at = now; pool.fights = fights;
  return pool;
}
function tell(adventure: Adventure, player: Player, pool: Pool | null, short = false) {
  const { brims } = buildOf(adventure, player).slots.weapon ?? {};
  adventure.news('spirit', (pool ? { kind: pool.kind, left: round(pool.left), most: pool.most, gains: round(flowOf(adventure, player, pool)), ...(short && { short }), ...(brims && { brims: true }) } : { kind: null }) satisfies SpiritNews as Note, player);
}

/** Whether they have a right click at all, which only a pendant gives. Always true with the gear from before. */
export const hasRightClick = (adventure: Adventure, player: Player): boolean => !SPIRIT.on || SPIRIT.free || kindOf(adventure, player) !== null;
/** Whether they have this much. Always true for what is free, and with the gear from before. */
export const canSpend = (adventure: Adventure, player: Player, costs: number): boolean => !SPIRIT.on || SPIRIT.free || costs <= 0 || (poolOf(adventure, player)?.left ?? 0) >= costs - 0.01;
/** Takes it, or returns false and takes nothing. quiet: for patches that try by themselves. Too little of it isn't shown then, and with a Blood Thistle health pays for what is missing. */
export function spend(adventure: Adventure, player: Player, costs: number, quiet = false): boolean {
  if (!SPIRIT.on || SPIRIT.free || costs <= 0) return true;
  if (quiet && !canSpend(adventure, player, costs) && bleed(adventure, player, costs)) return true;
  const pool = poolOf(adventure, player), enough = canSpend(adventure, player, costs);
  if (pool && enough) pool.left = Math.max(0, pool.left - costs);
  if (enough || !quiet) tell(adventure, player, pool, !enough);
  return enough;
}
/** Empties the pool and takes health for the rest, unless that would leave too little of it. */
function bleed(adventure: Adventure, player: Player, costs: number): boolean {
  const pool = poolOf(adventure, player);
  if (!pool || !buildOf(adventure, player).slots.pendant?.bleeds) return false;
  const takes = Math.ceil((costs - pool.left) * ENERGY_PATCHES.health), { health, most } = healthOf(adventure, player);
  if (health - takes < most * ENERGY_PATCHES.spares) return false;
  pool.left = 0; tell(adventure, player, pool); drainPlayer(adventure, player, takes, true);
  return true;
}
/** Whether there is as much left as a Full Moon needs. It only looks, because buildOf() asks this while energy itself asks buildOf(). */
export const hasPlenty = (player: Player): boolean => { const pool = pools.get(player); return !!pool && isPlenty(pool.left, pool.most); };
/** Gives some back. */
export function refill(adventure: Adventure, player: Player, much: number) {
  const pool = poolOf(adventure, player);
  if (!pool) return;
  pool.left = Math.min(pool.most, pool.left + much); tell(adventure, player, pool);
}

export const spirit: Feature = {
  gear: true,
  joined(adventure, player) { if (SPIRIT.on) tell(adventure, player, poolOf(adventure, player)); },
  left(_, player) { pools.delete(player); spare.delete(player); },
  step(adventure) {
    if (!SPIRIT.on) return;
    for (const player of adventure.players.values()) {
      // The browser counts on by itself, and hears only when something about that changes.
      const had = pools.get(player), pool = poolOf(adventure, player);
      if (!pool) { if (had) tell(adventure, player, null); continue; }
      const { brims } = buildOf(adventure, player).slots.weapon ?? {}, now = [pool.kind, pool.most, flowOf(adventure, player, pool), !!brims].join();
      if (now !== pool.told) { pool.told = now; tell(adventure, player, pool); }
    }
  },
};
