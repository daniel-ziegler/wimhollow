// What effects.ts can't know by itself: who reads. stats.ts fills it in.
import type { Bend } from '../../rules/elementals';

export const RATE = {
  /** How much damage a second they do with their main hand, for effects that go by that, such as Burn. Null without a main hand. */
  of: (): number | null => null,
  /** What their patches and tags change about elements. */
  bends: (): readonly Bend[] => [],
};
