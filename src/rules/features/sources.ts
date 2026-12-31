// What did the harm that is being dealt right now, so that the number over the enemy can show it (client/ui/features/damage-sources.ts). It never changes what a hit does.
// Whoever deals harm says so with dealsAs() around zap() or harm(). Without it, a blow from afar counts as an ability, and harm on top of a blow as a patch that went off by itself.
import type { Element } from '../patchwork';

/** swing: a blow of the main hand's combo, arrows and light included. ability: right click, Shift and whatever is charged. An element: its burn, burst, shine or clone. patch: a patch that acts by itself, mostly as a ghost. simmer: what the Simmering Pot holds back of your blows. */
export type Source = 'swing' | 'ability' | 'patch' | 'food' | 'simmer' | Element;
let now: Source | null = null;
export function dealsAs<T>(source: Source, run: () => T): T {
  const was = now; now = source;
  try { return run(); } finally { now = was; }
}
/** Whose harm this is, or `other` if nobody said. */
export const sourceOr = (other: Source): Source => now ?? other;
