// What shows on your map with the pick Treasure map: rare trees, every rock with more than stone, wild plants and rare things that lie around, all within `KNACK.map` tiles (rules/professions.ts). Hiding places stay secret, because they are for looking around and not for gathering: Tobias's wish. Levels show nothing by themselves.
import { CROPS, WILD_KINDS, wildCrop } from '../rules/crops';
import { isAway, rareTreesOf, WOODS } from '../rules/chopping';
import { isOre, ORES, type Ore } from '../rules/mining';
import { RARE_LYING } from '../rules/features/gathering';
import { isItemId, ITEMS } from '../rules/items';
import { far } from '../rules/numbers';
import { KNACK } from '../rules/professions';
import type { Thing } from '../rules/things';
import type { Game } from './game';
import { hasKnack } from './skills';

export interface Find { x: number; z: number; name: string; icon: 'sprig' | Exclude<Ore, 'stone'> | 'golden' | 'moon_tree' | 'ember_pine'; /** Worth a way: its icon is larger, and it leads people there (find-leads.ts). */ prized?: true }
/** The map asks ten times a second, and this looks at all that lies in the world, so it only looks again this often, in milliseconds. */
const EVERY = 400;
let at = -Infinity, of: Game | null = null, seen: Find[] = [];
function nameOf(thing: Thing): string | null {
  const { state } = thing, crop = wildCrop(thing);
  if (crop) return state.gone ? null : ITEMS[CROPS[crop].fruit].name;
  return isItemId(state.item) && !state.gone && RARE_LYING.has(state.item) ? ITEMS[state.item].name : null;
}
export function findsNear(game: Game): readonly Find[] {
  const now = performance.now();
  if (!game.gear || !game.me) return [];
  if (of === game && now - at < EVERY) return seen;
  at = now; of = game;
  const { shown } = game.me;
  seen = []; if (!hasKnack('treasure_map')) return seen;
  const look = (find: Find) => { if (far(find, shown) <= KNACK.map) seen.push(find); };
  for (const kind of [...WILD_KINDS, 'pickup' as const]) for (const thing of game.land.ofKind(kind)) { const name = nameOf(thing); if (name) look({ x: thing.x, z: thing.z, name, icon: 'sprig' }); }
  for (const { x, z, state: { ore, gone } } of game.land.ofKind('ore_rock')) if (!gone && isOre(ore) && ore !== 'stone') look({ x, z, name: ORES[ore].name, icon: ore, prized: true });
  for (const { id, x, z, wood } of rareTreesOf(game.land)) if (!isAway(game.land, id)) look({ x, z, name: WOODS[wood].name, icon: wood === 'moon' ? 'moon_tree' : wood === 'ember' ? 'ember_pine' : 'golden', prized: true });
  return seen;
}
