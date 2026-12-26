// What each puzzle brings in a world with gear, and what people know without one. This is the one list of it, so that recipes are easy to move.
// A solved puzzle teaches the whole group one recipe: those of FIRST in their order, whichever puzzles people solve, and then any other at random.
// How one is picked is in features/teaching.ts. Which board stands at which place is in features/puzzle-places.ts.
import type { ItemId, RecipeId } from './items';

/** The plain ones, which everyone knows from the start. */
export const KNOWN: readonly RecipeId[] = ['workbench', 'planter', 'pail', 'garden_plot', 'bramble_thorn'];
/** A sword and a dash, then a shield for whoever protects the others and a staff for whoever heals them, then more health. */
export const FIRST: readonly RecipeId[] = ['thorn_sword', 'leather_boots', 'acorn_shield', 'bloom_staff', 'cloth_heart'];
/** What a boss drops teaches the pendant that is made of it. */
export const FROM_BOSSES: { readonly [I in ItemId]?: RecipeId } = { living_thread: 'life_pendant', ember: 'fire_pendant', storm_pearl: 'lightning_pendant' };
/** These take something that only the mountain has, so they come once the way there is open. */
export const LATE: readonly RecipeId[] = ['magpie_nest', 'queen_bee', 'gem_heart'];

export interface Teaches { /** Always this one, whenever it is solved. */ recipe?: RecipeId; /** For each person, once: what opens a boss. */ gives?: ItemId }
/** The puzzles that bring something of their own. */
export const TEACHES: { readonly [puzzle: string]: Teaches } = {
  garden2: { gives: 'golden_thimble' },
  // It has the chest with the builder's wand.
  garden3: { recipe: 'builders_wand' },
  cairns1: { gives: 'waking_coal' },
  garden6: { gives: 'sky_bell' },
};
