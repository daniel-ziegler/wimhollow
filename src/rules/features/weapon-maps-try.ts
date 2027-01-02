// Only for a page made for trying weapon maps (/?test=maps): the board that sells them beside the puzzle of the first one, enough for all of them, and what that first weapon is made of. A server never calls this.
import type { Adventure } from '../adventure';
import { signOf } from '../cave';
import { listItems, RECIPES, type Items } from '../items';
import { MAP_IDS, PENDANT_IDS, puzzleOf, WEAPON_MAPS, type BiomeId } from '../weapon-maps';
import type { ThingState } from '../things';
import type { Player } from '../world';
import { readyAt } from './levels';
import { gardensOf } from './puzzle-places';
import { POWERS } from '../powers';
import { markTaught } from './teaching';
import { hasBeen } from './weapon-maps';

/** Areas that you have been to there. The others show how the list looks before that. */
const BEEN: readonly BiomeId[] = ['woods', 'brook', 'giants', 'birches', 'caps', 'shelves', 'puffs', 'foot'];

/** Some maps are sold at this one, and more with the next. */
const LEVEL = 4, FIRST_PENDANTS = 3;

export function tryMaps(adventure: Adventure, player: Player) {
  const { land } = adventure, thing = puzzleOf(adventure.thingsOf('garden'), 'harvest_sickle'), garden = gardensOf(land.map, true).find(g => g.id === thing?.state.board);
  const all: Partial<Record<keyof Items, number>> = {};
  for (const id of MAP_IDS) for (const [item, many] of listItems(WEAPON_MAPS[id].price)) all[item] = (all[item] ?? 0) + many;
  adventure.give(player, { ...all, thorn_sword: 1, leather_boots: 1, branch: 8, glow_gem: 3, reed: (all.reed ?? 0) + 2, deeper_backpack: 3 });
  hasBeen(adventure, player, BEEN);
  // With the pendants: their puzzles are solved already, so that each map teaches at once, and there is enough to make all of them.
  if (POWERS.on) for (const id of PENDANT_IDS) { adventure.give(player, RECIPES[id].needs); markTaught(adventure, player, WEAPON_MAPS[id].puzzle!); }
  // A shrine beside it brings the next level, with which more maps are sold. The pendants begin at the level of their first ones.
  readyAt(adventure, player, POWERS.on ? FIRST_PENDANTS : LEVEL);
  if (!garden) return;
  // Down the screen from the puzzle's sign, with room around each.
  const sign = signOf(garden), put = (kind: 'mapmaker' | 'workbench' | 'shrine', right: number, down: number, state: ThingState = {}) => {
    const at = land.nearestFree(sign.x + 0.743 * right + 0.669 * down, sign.z - 0.669 * right + 0.743 * down);
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) adventure.clearGround(at.x + dx, at.z + dz);
    adventure.add(kind, at.x, at.z, state);
    return at;
  };
  put('workbench', -5, 3); put('shrine', 3, 5, { name: 'try' });
  const board = put('mapmaker', -1.5, 4), at = land.nearestFree(board.x + 0.2, board.z + 2);
  adventure.moveTo(player, at.x, at.z);
}
