// What shows on your map because you are a good gatherer: wild plants, hiding places that nobody has emptied, rare things that lie around, and with a Treasure map better rocks and trees too, within so many tiles of you (`seesFrom` in rules/professions.ts).
import { CROPS, WILD_KINDS, wildCrop } from '../rules/crops';
import { isAway, rareTreesOf, treesOf, WOODS } from '../rules/chopping';
import { ORES, isOre } from '../rules/mining';
import { isSought, RARE_LYING } from '../rules/features/gathering';
import { isItemId, ITEMS } from '../rules/items';
import { far } from '../rules/numbers';
import { seesFrom } from '../rules/professions';
import type { Thing } from '../rules/things';
import type { Game } from './game';
import { hasKnack, learned, trial } from './skills';

export interface Find { x: number; z: number; name: string; icon: 'sprig' | 'cache' | 'nugget' | 'birch' | 'golden' | 'moon_tree' | 'ember_pine'; /** Beyond the small map, where a Sixth sense points. */ sensed?: true }
/** The map asks ten times a second, and this looks at all that lies in the world, so it only looks again this often, in milliseconds. */
const EVERY = 400;
/** Half of what the small map shows, in tiles (ACROSS in ui/features/map.ts). */
const RIM = 29;
let at = -Infinity, of: Game | null = null, seen: Find[] = [];
function nameOf(thing: Thing): string | null {
  const { kind, state } = thing, crop = wildCrop(thing);
  if (crop) return state.gone ? null : ITEMS[CROPS[crop].fruit].name;
  if (kind === 'hideaway') return state.open ? null : 'Hiding place';
  if (kind === 'ore_rock') return !state.gone && isOre(state.ore) && ORES[state.ore].prized && hasKnack('treasure_map') ? ORES[state.ore].name : null;
  return isItemId(state.item) && !state.gone && (RARE_LYING.includes(state.item) || isSought(thing)) ? ITEMS[state.item].name : null;
}
export function findsNear(game: Game): readonly Find[] {
  const now = performance.now();
  if (!game.gear || !game.me || !trial.on) return [];
  if (of === game && now - at < EVERY) return seen;
  at = now; of = game;
  const sees = seesFrom(learned.gathering), senses = hasKnack('sixth_sense'), { shown } = game.me;
  seen = []; if (!sees) return seen;
  let next: Find | null = null, least = Infinity;
  const look = (find: Find) => { const away = far(find, shown); if (away <= sees) seen.push(find); if (senses && away > RIM && away < least) { least = away; next = find; } };
  for (const kind of [...WILD_KINDS, 'hideaway' as const, 'pickup' as const, 'ore_rock' as const]) for (const thing of game.land.ofKind(kind)) { const name = nameOf(thing); if (name) look({ x: thing.x, z: thing.z, name, icon: kind === 'hideaway' ? 'cache' : kind === 'ore_rock' ? 'nugget' : 'sprig' }); }
  if (hasKnack('treasure_map')) for (const { id, x, z, wood } of treesOf(game.land).values()) if (WOODS[wood].prized && !game.land.felled.has(id)) look({ x, z, name: WOODS[wood].name, icon: 'birch' });
  if (hasKnack('treasure_map')) for (const { id, x, z, wood } of rareTreesOf(game.land)) if (!isAway(game.land, id)) look({ x, z, name: WOODS[wood].name, icon: wood === 'moon' ? 'moon_tree' : wood === 'ember' ? 'ember_pine' : 'golden' });
  if (next) seen.push({ ...(next as Find), sensed: true });
  return seen;
}
