// The boards of every fence garden but the first three. puzzle-places.ts gives each a place.
// Each has exactly one answer, also for someone who thinks that
// the thistlehogs fit through the portals. Only `dawn`, the very first one, has several. The crow's hints for them are in garden-clues.json: a new or changed board needs its answer there.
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
