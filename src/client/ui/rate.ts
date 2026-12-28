// What effects.ts can't know by itself: who reads. stats.ts fills it in.
import type { Bend } from '../../rules/elementals';

export const RATE = {
  /** What their patches and tags change about elements. */
  bends: (): readonly Bend[] => [],
};
