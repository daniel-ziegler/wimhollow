// What shows on your map because you are a good gatherer: wild plants, hiding places that nobody has emptied, and rare things that lie around, within so many tiles of you (`seesFrom` in rules/professions.ts).
import { CROPS, WILD_KINDS, wildCrop } from '../rules/crops';
import { RARE_LYING } from '../rules/features/gathering';
import { isItemId, ITEMS } from '../rules/items';
import { far } from '../rules/numbers';
import { seesFrom } from '../rules/professions';
import type { Thing } from '../rules/things';
import type { Game } from './game';
import { hasKnack, learned } from './skills';

export interface Find { x: number; z: number; name: string; hidden: boolean }
/** The map asks ten times a second, and this looks at all that lies in the world, so it only looks again this often, in milliseconds. */
const EVERY = 400;
let at = -Infinity, of: Game | null = null, seen: Find[] = [];
function nameOf(thing: Thing): string | null {
  const { kind, state } = thing, crop = wildCrop(thing);
  if (crop) return state.gone ? null : ITEMS[CROPS[crop].fruit].name;
  if (kind === 'hideaway') return state.open ? null : 'Hiding place';
  return isItemId(state.item) && !state.gone && RARE_LYING.includes(state.item) ? ITEMS[state.item].name : null;
}
export function findsNear(game: Game): readonly Find[] {
  const now = performance.now();
  if (!game.gear || !game.me) return [];
  if (of === game && now - at < EVERY) return seen;
  at = now; of = game;
  const sees = seesFrom(learned.gathering, hasKnack('far_eyes')), { shown } = game.me;
  seen = [...WILD_KINDS, 'hideaway' as const, 'pickup' as const].flatMap(kind => [...game.land.ofKind(kind)].flatMap(thing => { const name = far(thing, shown) <= sees ? nameOf(thing) : null; return name ? [{ x: thing.x, z: thing.z, name, hidden: kind === 'hideaway' }] : []; }));
  return seen;
}
