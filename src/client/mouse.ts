// Where the mouse is, and whether you still look at it. Left alone for a while, you look where you walk, until you use it again.

/** How long you go on looking at a mouse that nobody moves, in milliseconds. */
export const RESTS_AFTER = 1000;
/** A resting mouse has to move this many pixels, so that a bump of the table doesn't turn you. */
const WAKES_AFTER = 8;

export class Mouse {
  /** Where it is on the screen. Null on a touch screen. */
  at: { x: number; y: number } | null = null;
  private used = -Infinity;
  /** Where it was left. Null while in use. */
  private left: { x: number; y: number } | null = null;
  private down = false;

  /** It moved here. */
  move(x: number, y: number, now: number) {
    if (this.at && !this.follows(now)) this.left ??= this.at;
    this.at = { x, y };
    if (this.left && Math.hypot(x - this.left.x, y - this.left.y) < WAKES_AFTER) return;
    this.left = null; this.used = now;
  }
  press(x: number, y: number, now: number) { this.at = { x, y }; this.left = null; this.used = now; this.down = true; }
  release(now: number) { if (this.down) this.used = now; this.down = false; }
  /** A finger touched the screen instead. */
  gone() { this.at = null; this.left = null; this.down = false; this.used = -Infinity; }
  /** You are done with it for now, such as after a puzzle: look where you walk until it is used again. */
  rest() { this.left = this.at; this.down = false; this.used = -Infinity; }

  /** Whether you look at it now. While a button is down you do, because you may be fighting. */
  follows(now: number) { return this.at !== null && this.left === null && (this.down || now - this.used < RESTS_AFTER); }
}
