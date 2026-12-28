// Spirit energy: the pendant holds it, and Shift, right clicks and strong patches use it up. How much it holds and how fast it comes back is in ENERGIES (rules/spirit.ts).
// Without a pendant there is none, so whatever costs some does nothing. Everything asks spend() here, and it only counts with the newer kind of gear.
import type { Adventure, Note } from '../adventure';
import { energyIn } from '../items';
import { ENERGIES, ENERGY_PATCHES, FLOW, holdsOf, SPIRIT, type Energy } from '../spirit';
import { round } from '../numbers';
import type { Player } from '../world';
import { buildOf } from './build';
import { drainPlayer, healthOf, HURT, STRUCK } from './combat';
import type { Feature } from './feature';
import { fedOf } from './fed';
import { wornBy } from './gear';

/** What a browser hears about its own: so much of `most` now, and `gains` more each second. short: something didn't work because there was too little. brims: a Full Moon works while there is plenty. */
export type SpiritNews = { kind: Energy; left: number; most: number; gains: number; short?: true; brims?: true } | { kind: null };
/** at: when `left` was right. until: how long the fight goes on. told: what the browser goes by. */
interface Pool { kind: Energy; left: number; most: number; at: number; until: number; told: string }
const pools = new WeakMap<Player, Pool>();

const kindOf = (adventure: Adventure, player: Player): Energy | null => (SPIRIT.on ? energyIn(wornBy(adventure, player).pendant) : null);
/** What the board makes of a pendant: one that is quicker fills faster. */
const flowOf = (adventure: Adventure, player: Player, pool: Pool) => ENERGIES[pool.kind][adventure.now < pool.until ? 'fights' : 'calm'] * (buildOf(adventure, player).slots.pendant?.quicker ?? 1) * (1 + (fedOf(player).flow ?? 0));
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
  const { brims } = buildOf(adventure, player).slots.weapon ?? {};
  adventure.news('spirit', (pool ? { kind: pool.kind, left: round(pool.left), most: pool.most, gains: round(flowOf(adventure, player, pool)), ...(short && { short }), ...(brims && { brims: true }) } : { kind: null }) satisfies SpiritNews as Note, player);
}
const fighting = (adventure: Adventure, player: Player) => { const pool = poolOf(adventure, player); if (pool) pool.until = adventure.now + FLOW.fight; };

/** Whether they have a right click at all, which only a pendant gives. Always true with the gear from before. */
export const hasRightClick = (adventure: Adventure, player: Player): boolean => !SPIRIT.on || kindOf(adventure, player) !== null;
/** Whether they have this much. Always true for what is free, and with the gear from before. */
export const canSpend = (adventure: Adventure, player: Player, costs: number): boolean => !SPIRIT.on || costs <= 0 || (poolOf(adventure, player)?.left ?? 0) >= costs - 0.01;
/** Takes it, or returns false and takes nothing. quiet: for patches that try by themselves. Too little of it isn't shown then, and with a Blood Thistle health pays for what is missing. */
export function spend(adventure: Adventure, player: Player, costs: number, quiet = false): boolean {
  if (!SPIRIT.on || costs <= 0) return true;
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
  pool.left = 0; tell(adventure, player, pool); drainPlayer(adventure, player, takes);
  return true;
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
      const { brims } = buildOf(adventure, player).slots.weapon ?? {}, now = [pool.kind, pool.most, flowOf(adventure, player, pool), !!brims].join();
      if (now !== pool.told) { pool.told = now; tell(adventure, player, pool); }
    }
  },
};
