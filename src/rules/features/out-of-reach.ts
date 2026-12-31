// Enemies that are shot from where they can't get to, such as from across a river or down from a cliff. They used to stand at the edge until they were dead.
// Now one gives up after a while: it shakes its head, walks home and is well again. Until then hits from over there don't bring it back, but anybody it can get to does so at once.
// Steps are in imps.ts, the head and the sign over it in view/features/leaves.ts. Bosses have rules of their own.
import { far } from '../numbers';
import type { Land } from '../land';
import type { ImpKind } from './kinds';
import { straight, wayAround } from './way';

/**
 * waits: so long nobody it is after can be reached before it gives up, in milliseconds, and `again` if it did so less than `soon` ago.
 * close: whoever is nearer than this, in tiles, can be fought. stays: it is stuck if it doesn't get further than this, although there is a way.
 * friends: it stays for anybody this near whom it can get to. shakes: how long it stands there before it goes.
 * looks: how long what it found out about the way holds. around: how much further than to them it looks for one, and at most how far.
 */
export const REACH = { on: true, waits: 5000, again: 2000, soon: 30_000, close: 2.6, stays: 1.5, friends: 10, shakes: 800, looks: 700, around: 8, most: 26 };
/** These hit people across water too, so they fight on for as long as they do. */
export const SHOOTS: ReadonlySet<ImpKind> = new Set<ImpKind>(['hive', 'bellstilt', 'netter', 'oompaw', 'drizzlepot']);

export type Way = 'straight' | 'around' | 'none';
interface Spot { x: number; z: number }
/** Whether something can walk there, straight on or around something. */
export function wayTo(land: Land, from: Spot, to: Spot): Way {
  if (straight(land, from, to)) return 'straight';
  const gap = far(from, to), next = wayAround(land, from, to, Math.min(REACH.most, Math.ceil(gap) + REACH.around));
  // Without a first step it says the place itself.
  return next.short || (next === to && gap > 1) ? 'none' : 'around';
}
