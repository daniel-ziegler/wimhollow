// A fire, a chopping table and full pockets for pages made to try cooking: SHOW=cooking with WORLD=gear.
import type { Adventure } from '../adventure';
import { INGREDIENTS } from '../dishes';
import type { Player } from '../world';

export function tryCooking(adventure: Adventure, player: Player) {
  const x = Math.round(player.x), z = Math.round(player.z);
  for (let dx = -4; dx <= 4; dx += 2) for (let dz = -4; dz <= 4; dz += 2) adventure.clearGround(x + dx, z + dz);
  adventure.add('cooking_fire', x + 0.2, z - 1.6);
  adventure.add('chopping_table', x - 2.2, z + 0.1);
  adventure.give(player, Object.fromEntries(INGREDIENTS.map(id => [id, 30])));
}
