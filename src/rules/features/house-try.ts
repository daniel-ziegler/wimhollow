// A house with two rooms that is ready at once, for trying how its walls slide down. A server never calls this.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { openGround } from './raid-try';

export function tryHouse(adventure: Adventure, player: Player) {
  const at = openGround(adventure, player, 4, 3, 4);
  if (!at) return;
  const { x, z } = at;
  for (let tz = -3; tz <= 4; tz++) for (let tx = -4; tx <= 4; tx++) adventure.clearGround(x + tx, z + tz);
  for (let i = -3; i <= 3; i++) {
    adventure.add('wall', x + i, z - 2.5, { turn: 0 });
    adventure.add(i === -1 ? 'door' : 'wall', x + i, z + 1.5, { turn: 0 });
    for (let j = -2; j <= 1; j++) adventure.add('floor', x + i, z + j);
  }
  for (let j = -2; j <= 1; j++) {
    adventure.add('wall', x - 3.5, z + j, { turn: 1 }); adventure.add('wall', x + 3.5, z + j, { turn: 1 });
    // The way between the rooms has no door.
    if (j) adventure.add('wall', x + 0.5, z + j, { turn: 1 });
  }
  adventure.add('workbench', x - 2, z - 1.6);
  adventure.add('storage_chest', x + 2, z - 1.5, { branch: 2 });
  adventure.add('storage_chest', x - 3, z + 1, {});
  adventure.moveTo(player, x - 1, z + 3);
  adventure.give(player, { builders_wand: 1, branch: 40 });
}
