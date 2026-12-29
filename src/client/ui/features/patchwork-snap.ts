// What is held over the patchwork page settles on the most logical spot close by, turned the way that does the most, as long as one is clearly better than the others.
// In the middle of a square, that square always wins: the pull is shorter than the way from one middle to the next. So every spot can still be chosen by hand.
import { keyOf, type Cell } from '../../../rules/patchwork';
import { tuned } from '../../tune';

export const SNAP = tuned('ladybird', 'Patchwork: snapping', { pull: 0.8, clear: 1, over: 0.3 }, {
  pull: ['How far it is pulled, in squares', 0, 2], clear: ['How much better a spot must be, in things it helps', 0.5, 4], over: ['How close to the middle of a patch it swaps', 0, 0.5],
});
/** Whether what is in hand hangs freely at the pointer where it can't go. Otherwise it lies on the squares there too, as before. The test page has a switch for it. */
export const FREE = { on: true };
/** How much closer one of two equally good spots has to be. */
const LEAD = 0.1;
/** Another turn, or hanging on another of its squares, counts as this much further away. */
export const OTHERWISE = 0.15;

/** One way to lay it down: what it covers, how far that is from the pointer in squares, and how much works then. */
export interface Spot<T> { cells: readonly Cell[]; far: number; worth: number; is: T }
/** The one to settle on. here: how much works right under the pointer, or null if it doesn't fit there. Null if it should stay where it is. */
export function mostLogical<T>(spots: readonly Spot<T>[], here: number | null): T | null {
  const places = new Map<string, Spot<T>>();
  for (const s of spots) {
    const key = s.cells.map(c => keyOf(...c)).sort((a, b) => a - b).join(), had = places.get(key);
    if (s.far <= SNAP.pull && (!had || s.worth > had.worth || (s.worth === had.worth && s.far < had.far))) places.set(key, s);
  }
  const all = [...places.values()], most = Math.max(...all.map(s => s.worth));
  if (!all.length || (here !== null && most < here + SNAP.clear)) return null;
  const [first, second] = all.filter(s => s.worth > most - SNAP.clear && (here === null || s.worth >= here + SNAP.clear)).sort((a, b) => a.far - b.far);
  return second && second.far - first!.far < LEAD ? null : first!.is;
}
