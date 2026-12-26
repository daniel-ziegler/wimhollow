// What each puzzle teaches in a world with gear, and what everyone gets with it. This is the one list of it, so that recipes are easy to move.
// Which board stands at which place is a list of its own, so any board can be swapped without touching this.
import type { ItemId, RecipeId } from './items';

export interface Teaches { recipes: readonly RecipeId[]; /** For each person, once: what opens a boss. */ gives?: ItemId }
export const TEACHES = {
  // The forest
  garden1: { recipes: ['workbench', 'thorn_sword', 'bramble_thorn', 'planter', 'pail'] },
  garden2: { recipes: ['leather_boots', 'acorn_shield', 'glow_lantern', 'bloom_staff', 'harvest_sickle', 'life_pendant'], gives: 'golden_thimble' },
  garden3: { recipes: ['quick_feather', 'puffcap', 'balm_leaf', 'cloth_heart', 'builders_wand', 'garden_plot'] },
  garden4: { recipes: ['ladybird', 'shy_snail', 'grumpy_stone'] },
  garden5: { recipes: ['acorn_maul', 'twin_cherry'] },
  // The Mushroom Hollow. The first also has the Lightning Pendant until the mountain is there.
  cairns1: { recipes: ['buckle', 'quilted_heart', 'fire_pendant', 'lightning_pendant'], gives: 'waking_coal' },
  cairns2: { recipes: ['clover_boots', 'root_knot', 'firefly'] },
  cairns3: { recipes: ['raindrop', 'twine'] },
  // The mountain
  garden6: { recipes: ['lightning_pendant'], gives: 'sky_bell' },
  cairns4: { recipes: ['magpie_nest', 'queen_bee', 'gem_heart'] },
} as const satisfies Record<string, Teaches>;
export type PuzzlePlace = keyof typeof TEACHES;
