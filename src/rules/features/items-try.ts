// WORLD=gear SHOW=items npm run try: begins beside a workbench with a full bar, a bag with some of every kind, and enough to craft things for the ground.
import type { Adventure } from '../adventure';
import { NEW_BOARD } from '../patchwork';
import type { Player } from '../world';
import { recipesOf } from '../items';
import { bag, hasPlaced } from './bag';
import { lay, liftPockets } from './patchwork';

export function tryItems(adventure: Adventure, player: Player) {
  const recipes = recipesOf(true);
  for (const recipe of recipes) adventure.learn(recipe);
  // The first nine that aren't worn or sewn fill the bar.
  adventure.give(player, { bellsquash_seed: 4, amber: 6, pail: 1, builders_wand: 1, gem_seed: 5, dewberry: 7, chest_key: 1, thistle_tuft: 8, glowcap: 3 });
  // Nothing about them is news, so no card comes up first.
  bag.ask!(adventure, player, { old: [...recipes] });
  for (const seed of ['gem_seed', 'bellsquash_seed'] as const) hasPlaced(adventure, player, seed);
  liftPockets(adventure, player, NEW_BOARD.spaces.length + 2);
  lay(adventure, player, NEW_BOARD);
  adventure.give(player, { bellsquash: 5, needle: 1, branch: 24, stone: 9, thorn_sword: 1, bloom_staff: 1, acorn_shield: 1, leather_boots: 1, yellow_pendant: 1, fire_patch: 1, life_patch: 1, twin_cherry: 1, puffcap: 1, quick_feather: 1, forked_twig: 1, cloth_heart: 1, balm_leaf: 1 });
  // The first free place around them, close enough to craft from where they stand.
  const around = Array.from({ length: 12 }, (_, i) => adventure.spotFor('workbench', player.x + Math.sin(i * Math.PI / 6) * 1.7, player.z + Math.cos(i * Math.PI / 6) * 1.7)), spot = around.find(s => s !== null);
  if (spot) { adventure.clearGround(spot.x, spot.z); adventure.add('workbench', spot.x, spot.z); }
}
