// SHOW=chopping on a page made for trying begins between a tree of each level, with a stone axe and what the better ones take. SHOW=chopping-silver begins with the best axe. SHOW=chopping-uncommon, -rare, -superb and -epic shake that loose with every blow.
import type { Adventure } from '../adventure';
import { WOOD_IDS, type Rarity } from '../chopping';
import type { Player } from '../world';
import { wish } from './chopping';

export function tryChopping(adventure: Adventure, player: Player, find: Rarity | null, silver: boolean) {
  const { x, z } = player;
  wish.find = find;
  // To the left, up and to the right on the screen.
  WOOD_IDS.forEach((wood, i) => {
    const across = (i - 1) * 3.4, up = i === 1 ? -2.6 : -0.6, at = { x: x + 0.743 * across + 0.669 * up, z: z - 0.669 * across + 0.743 * up };
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) adventure.clearGround(at.x + dx, at.z + dz);
    adventure.add('wood_tree', at.x, at.z, { wood });
  });
  adventure.give(player, silver ? { axe_silver: 1 } : { axe_stone: 1, amber: 6, dawnsilver: 6 });
  adventure.add('workbench', x + 0.669 * 3, z + 0.743 * 3);
}
