// Ways of moving on trial, beside today's: ?test=moves shows the same three sword swings in each, side by side.
// Everyone moves the way they do today unless `ways` says otherwise, and only that page fills it in. docs/guide/moves.md says how to add one.
import { bodyOf, heldOf, type Body, type Holds } from './body';
import { clipAt } from './clips';
import { posedAt } from './poses';
import { springAt } from './springs';

export type Way = 'today' | 'springs' | 'poses' | 'clips';
export const WAY_NAMES: Record<Way, string> = { today: 'Today', springs: 'Springs', poses: 'Key poses', clips: 'Animator’s clips' };
/** Who moves in which way, by their number. */
export const ways = new Map<number, Way>();

/** What a way needs to know of today's swing. */
export interface Today { move: number; /** When the blade sets off, and how long it is on its way, in milliseconds. */ cut: { from: number; for: number }; /** Its body and blade at a moment. */ at: (ms: number) => Body; /** The way of a blade that comes down from above, while it does. */ down: ((ms: number) => Pick<Body, 'yaw' | 'elev' | 'roll'> | null) | null }

/** Where someone is `ms` into a swing. `from` is where it began, the same object for the whole swing. */
export function movedAt(way: Way, today: Today, ms: number, from: Body): Holds & { hop: number } {
  switch (way) {
    case 'springs': return heldOf(springAt(ms, from, today.at));
    case 'poses': return heldOf(posedAt(today.move, ms, from, today.down));
    case 'clips': { const { glow } = today.at(ms); return heldOf({ ...clipAt(today.move, ms, from, today.cut), glow }); }
    default: return heldOf(today.at(ms));
  }
}
export { bodyOf };
