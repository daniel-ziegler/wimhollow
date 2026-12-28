// What someone saw when they pressed, so that slow pictures don't make good timing impossible.
import { clamp } from '../rules/numbers';

/** A picture this quick, in milliseconds, needs no help. Slower ones are also seen later, by as much as they take longer, up to a limit. */
const QUICK = 20, LATER = 150;
/** However slow the pictures are, a press counts for no more than this long. */
const MOST = 260;

export class Seen {
  private usual = 16; private shown = 0;
  /** Call for every picture. */
  frame(now: number, elapsed: number) { this.shown = now; this.usual += (Math.min(elapsed, 400) - this.usual) * 0.2; }
  /** From which moment to which a press may have been meant: from the picture people saw, up to when they really pressed. With quick pictures the two are almost the same. */
  span(at: number): readonly [from: number, to: number] {
    const later = clamp((this.usual - QUICK) / LATER) * LATER;
    return [Math.max(at - MOST, Math.min(this.shown, at) - later), at];
  }
}
/** The moment in a span that is closest to the right one. */
export const closestIn = ([from, to]: readonly [from: number, to: number], right: number) => Math.min(to, Math.max(from, right));
