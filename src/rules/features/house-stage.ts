// The houses that /?stage=house and /?stage=large-house begin beside. Each lacks only a little to its next level.
import type { Adventure } from '../adventure';
import type { PieceId } from '../furniture';
import type { Player } from '../world';
import { openGround } from './raid-try';
import { tryStone } from './tray-try';

type Put = readonly [x: number, z: number, piece: PieceId, way?: number, story?: number];
/** From the middle of the house. With these, a window and its size it has 13 points, and level 2 begins at 15. */
const SMALL: readonly Put[] = [[-1.2, -0.9, 'oak_bed'], [1.1, -1, 'oak_table']];
/** With these it has 96 points, and level 6 begins at 100. */
const LARGE: readonly Put[] = [[1.6, -1.6, 'stone_bed'], [0, -1.9, 'stone_night'], [1.2, 1.2, 'stone_table'], [1.2, 0.1, 'stone_seat'], [-0.6, 1.9, 'stone_light'], [0, 0, 'stone_rug'],
  [1.6, -1.9, 'oak_store', 0, 1], [0.2, -1.9, 'oak_dresser', 0, 1], [1.4, 0.2, 'oak_sofa', 6, 1], [0.1, 0.2, 'oak_round', 0, 1], [0.6, 2, 'oak_bench', 4, 1],
  [-0.9, 3.1, 'oak_pot'], [0.9, 3.1, 'cream_pot'], [2.1, 3.2, 'birch_trough'], [-2.2, 3.2, 'oak_barrel'], [3.3, 1.2, 'sage_shrub']];

export function stageHouse(adventure: Adventure, player: Player, large: boolean) {
  const at = openGround(adventure, { x: player.x, z: player.z }, 4, 4, 5);
  if (!at) return;
  const { x, z } = at, furnish = (all: readonly Put[]) => { for (const [px, pz, piece, way = 0, story = 0] of all) adventure.add('furniture', x + px, z + pz, { piece, way, on: 0, ...(story && { story }) }); };
  for (let tz = -4; tz <= 5; tz += 2) for (let tx = -4; tx <= 4; tx += 2) adventure.clearGround(x + tx, z + tz);
  if (large) { tryStone(adventure, at); furnish(LARGE); } else {
    for (let i = -2; i <= 2; i++) {
      adventure.add('wall', x + i, z - 1.5, { style: 'thatch', turn: 0 });
      adventure.add(i ? 'wall' : 'door', x + i, z + 1.5, { style: 'thatch', turn: 0, ...(!i && { cut: 'arch' }), ...(i === -1 && { pane: true, cut: 'cottage' }) });
      for (let j = -1; j <= 1; j++) { adventure.add('floor', x + i, z + j, { style: 'thatch' }); adventure.add('roof', x + i, z + j, { style: 'thatch', gable: true, turn: 0 }); }
    }
    for (let j = -1; j <= 1; j++) for (const side of [-2.5, 2.5]) adventure.add('wall', x + side, z + j, { style: 'thatch', turn: 1 });
    furnish(SMALL);
  }
  adventure.moveTo(player, x, z + (large ? 4 : 3));
}
