// SHOW=mining on a page made for trying begins between a rock of each kind, with a stone pickaxe and what another takes. SHOW=mining-rare and SHOW=mining-epic have something rare in every rock.
import type { Adventure } from '../adventure';
import { ORES, type Ore, type Rarity } from '../mining';
import type { Player } from '../world';
import { wish } from './mining';

export function tryMining(adventure: Adventure, player: Player, find: Rarity | null) {
  const { x, z } = player;
  wish.find = find;
  // To the left, up and to the right on the screen.
  (Object.keys(ORES) as Ore[]).forEach((ore, i) => {
    const across = (i - 1) * 3, up = i === 1 ? -2.6 : -0.6, at = { x: x + 0.743 * across + 0.669 * up, z: z - 0.669 * across + 0.743 * up };
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) adventure.clearGround(at.x + dx, at.z + dz);
    adventure.add('ore_rock', at.x, at.z, { ore, shape: 0 });
  });
  adventure.give(player, { pick_stone: 1, branch: 10, stone: 4 });
}
