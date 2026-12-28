// What someone saw when they pressed, so that slow pictures don't make good timing impossible.
import { STEP_MS } from '../rules/config';
import { MOST_LATE } from '../rules/features/combat';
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
/** How many steps later than usual someone can dodge, because they see attacks later. The server allows it, see MOST_LATE in combat.ts. */
export class Later {
  private usual = 16; private last = 0; private told = 0; private toldAt = 0;
  /** Everything begins again on the server when someone joins. */
  welcome() { this.told = 0; }
  /** Call for every picture. Returns the number when the server should hear of another one, at most every few seconds. */
  frame(now: number): number | null {
    const took = now - this.last; this.last = now;
    if (took > 1000) return null; // the page wasn't shown, which says nothing
    this.usual += (Math.min(took, this.usual * 2 + 10) - this.usual) * 0.05; // one long stop is not a slow computer
    // 25 pictures a second are quick enough. It changes only when it is clearly another number.
    const steps = clamp((this.usual - 40) / STEP_MS / MOST_LATE) * MOST_LATE, late = Math.ceil(steps);
    if (late === this.told || now - this.toldAt < 3000 || (late < this.told && steps > 0 && steps > this.told - 1.2)) return null;
    this.told = late; this.toldAt = now; return late;
  }
}
/** The moment in a span that is closest to the right one. */
export const closestIn = ([from, to]: readonly [from: number, to: number], right: number) => Math.min(to, Math.max(from, right));
