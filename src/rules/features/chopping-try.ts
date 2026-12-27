// SHOW=chopping on a page made for trying begins beside green trees with a Stone Axe and what the better ones take, and SHOW=chopping-silver with the best axe. SHOW=chopping-uncommon, -rare, -superb and -epic shake that loose with every blow.
// AT=505,88 begins among birches, AT=240,250 among the purple trees and AT=80,470 beside a giant one, all in the world `wide`.
import type { Adventure } from '../adventure';
import type { Rarity } from '../chopping';
import type { Player } from '../world';
import { wish } from './chopping';

export function tryChopping(adventure: Adventure, player: Player, find: Rarity | null, silver: boolean) {
  wish.find = find;
  adventure.give(player, silver ? { axe_silver: 1 } : { axe_stone: 1, amber: 6, dawnsilver: 6 });
  adventure.add('workbench', player.x + 0.669 * 3, player.z + 0.743 * 3);
}
