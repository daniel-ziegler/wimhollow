// What shows on your map because you are a good gatherer: wild plants, hiding places that nobody has emptied, and rare things that lie around, within so many tiles of you (`seesFrom` in rules/professions.ts). A Treasure map shows rare trees and every rock with more than stone, from much further away (`KNACK.map`).
import { CROPS, WILD_KINDS, wildCrop } from '../rules/crops';
import { isAway, rareTreesOf, WOODS } from '../rules/chopping';
import { isOre, ORES, type Ore } from '../rules/mining';
import { RARE_LYING } from '../rules/features/gathering';
import { isItemId, ITEMS } from '../rules/items';
import { far } from '../rules/numbers';
import { KNACK, seesFrom } from '../rules/professions';
import type { Thing } from '../rules/things';
import type { Game } from './game';
import { hasKnack, learned } from './skills';

export interface Find { x: number; z: number; name: string; icon: 'sprig' | 'cache' | Exclude<Ore, 'stone'> | 'golden' | 'moon_tree' | 'ember_pine'; /** From a Treasure map. */ prized?: true }
/** The map asks ten times a second, and this looks at all that lies in the world, so it only looks again this often, in milliseconds. */
const EVERY = 400;
let at = -Infinity, of: Game | null = null, seen: Find[] = [];
function nameOf(thing: Thing): string | null {
  const { kind, state } = thing, crop = wildCrop(thing);
  if (crop) return state.gone ? null : ITEMS[CROPS[crop].fruit].name;
  if (kind === 'hideaway') return state.open ? null : 'Hiding place';
  return isItemId(state.item) && !state.gone && RARE_LYING.has(state.item) ? ITEMS[state.item].name : null;
}
export function findsNear(game: Game): readonly Find[] {
  const now = performance.now();
  if (!game.gear || !game.me) return [];
  if (of === game && now - at < EVERY) return seen;
  at = now; of = game;
  const sees = seesFrom(learned.gathering), { shown } = game.me;
  seen = []; if (!sees) return seen;
  const look = (find: Find) => { if (far(find, shown) <= (find.prized ? KNACK.map : sees)) seen.push(find); };
  for (const kind of [...WILD_KINDS, 'hideaway' as const, 'pickup' as const]) for (const thing of game.land.ofKind(kind)) { const name = nameOf(thing); if (name) look({ x: thing.x, z: thing.z, name, icon: kind === 'hideaway' ? 'cache' : 'sprig' }); }
  if (!hasKnack('treasure_map')) return seen;
  for (const { x, z, state: { ore, gone } } of game.land.ofKind('ore_rock')) if (!gone && isOre(ore) && ore !== 'stone') look({ x, z, name: ORES[ore].name, icon: ore, prized: true });
  for (const { id, x, z, wood } of rareTreesOf(game.land)) if (!isAway(game.land, id)) look({ x, z, name: WOODS[wood].name, icon: wood === 'moon' ? 'moon_tree' : wood === 'ember' ? 'ember_pine' : 'golden', prized: true });
  return seen;
}
