// More boards for the fence puzzle, which stand nowhere in the world yet: a pool for gardens that will open more recipes.
// To use one, give it a line in GARDENS, with this id. Each has exactly one answer, also for someone who thinks that
// the thistlehogs fit through the tunnel. The crow has no clues for them yet: CLUES in crow.ts needs a list for each one that is used.
import boards from './more-gardens.json';
import type { Board } from './puzzle-board';

export interface MoreGarden {
  /** Will be saved in the `board` of its thing, so never rename one. */
  id: string;
  /** A small one that shows a new part of the puzzle, before the hard ones with it. */
  small: boolean;
  board: Board;
}
/** From the easiest to the hardest, as far as a search can tell, with each new part shown in a small one first. */
export const MORE_GARDENS = boards as unknown as readonly MoreGarden[];
