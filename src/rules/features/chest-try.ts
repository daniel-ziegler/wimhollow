// The page for trying how a chest opens (/?test=chest-open): a full one that fills again by itself, an empty one close by, and one of each further away. Only for a world that runs in one page.
import type { Adventure } from '../adventure';
import type { Items } from '../items';
import { far } from '../numbers';
import type { Thing } from '../things';
import type { Player } from '../world';
import { TRIED } from './regions';

/** What can be in it. */
export const HAULS = {
  few: { name: 'A few things', gives: { branch: 2, amber: 1 } },
  camp: { name: 'Camp chest', gives: { blue_silk: 2, amber: 2, golden_acorn: 1 } },
  rare: { name: 'Something rare', gives: { blue_silk: 2, amber: 1, golden_acorn: 1, owl_feather: 1 } },
} as const satisfies Record<string, { name: string; gives: Items }>;
export type HaulId = keyof typeof HAULS;
export const isHaul = (id: unknown): id is HaulId => typeof id === 'string' && Object.hasOwn(HAULS, id);
/** Milliseconds from opening it until it is full again. */
const FILLS = 7000;

interface Trial { haul: HaulId; readonly chests: Thing[]; /** What you got out of them, which goes away again before the next time, or the bag would be full soon. */ owes: Items }
const trials = new WeakMap<Adventure, Trial>();

export function tryChests(adventure: Adventure, player: Player) {
  const { x, z } = player, chests: Thing[] = [], trial: Trial = { haul: 'camp', chests, owes: {} };
  // up: up the screen from you. right: to the right on it.
  const put = (right: number, up: number, open: boolean) => {
    const at = { x: Math.round((x + (right - up) * Math.SQRT1_2) * 100) / 100, z: Math.round((z + (-right - up) * Math.SQRT1_2) * 100) / 100 };
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) adventure.clearGround(at.x + dx, at.z + dz);
    chests.push(adventure.add('camp_chest', at.x, at.z, { region: 'try', open, until: open ? Number.MAX_SAFE_INTEGER : 0 }));
  };
  // Beside and below you, where neither the description at the top nor a phone's buttons at the left lie over them.
  put(1.4, 0.2, false); put(-0.1, -1.9, true); put(-2.4, 7.5, false); put(2.6, 7.5, true);
  trials.set(adventure, trial);
  TRIED.set(adventure, (who, chest) => {
    if (!chests.some(c => c.id === chest.id)) return false;
    if (chest.state.open) return true;
    const { gives } = HAULS[trial.haul];
    settle(adventure, who, trial);
    trial.owes = gives;
    adventure.change(chest, { open: true, until: adventure.now + FILLS });
    adventure.give(who, gives);
    return true;
  });
}
function settle(adventure: Adventure, player: Player, trial: Trial) { adventure.take(player, trial.owes); trial.owes = {}; }
/** Fills the one nearest to you at once, also the empty one. Or puts something else in from now on. */
export function askChests(adventure: Adventure, player: Player, ask: unknown) {
  const trial = trials.get(adventure);
  if (!trial) return;
  if (isHaul(ask)) trial.haul = ask;
  const nearest = [...trial.chests].sort((a, b) => far(a, player) - far(b, player))[0];
  if (nearest?.state.open) adventure.change(nearest, { open: false, until: 0 });
}
