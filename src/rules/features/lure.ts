// The smell of a Picnic Skillet: small enemies that already fight somebody go for whoever ate it instead, see resent() in imps.ts. It never begins a fight.
import type { Player } from '../world';
import { fedOf } from './fed';
import { far } from '../numbers';

/** So close they smell it, in tiles. */
export const LURE = { reach: 6 } as const;
/** Whom an enemy here goes for because of the smell: the nearest that it may go for, or undefined. */
export function lureOf(at: { x: number; z: number }, players: Iterable<Player>, may: (player: Player) => boolean): Player | undefined {
  let best: Player | undefined, gap: number = LURE.reach;
  for (const p of players) if (fedOf(p).lures) { const g = far(p, at); if (g <= gap && may(p)) { best = p; gap = g; } }
  return best;
}
