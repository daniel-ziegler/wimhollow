// Only for the page that shows the cave people might wake up in (?test=wake-room): you begin in its device, with nothing in your bag.
import type { Adventure } from '../adventure';
import { CAVE } from '../cave';
import { AT, BOARD, inRoom, TEACHES } from '../wake-room';
import type { Player } from '../world';
import { noFirstBench } from './crafting';
import { fenceText } from './puzzle-board';
import { gardensOf } from './puzzle-places';

/** Before anyone comes. A world with so few puzzles knows every recipe from the beginning. */
export function prepareWake(adventure: Adventure, player: Player) {
  for (const recipe of TEACHES) adventure.forget(recipe);
  noFirstBench(adventure, player);
  const { x, z } = inRoom(...AT.bed);
  adventure.moveTo(player, x, z);
  // Gardens are only laid by themselves on large land.
  const garden = gardensOf(adventure.land.map, true).find(g => g.id === BOARD)!;
  adventure.add('garden', garden.x, garden.z, { board: BOARD, fence: fenceText([garden.board.start]), solved: false, gone: false, up: false, clues: 0, cave: CAVE.none });
  // A few loose stones, as on the map.
  for (const [r, u] of [[-0.6, 4.3], [4.9, 0.6], [-1.6, -3.6]] as const) { const at = inRoom(r, u); adventure.add('pickup', at.x, at.z, { item: 'stone' }); }
}
