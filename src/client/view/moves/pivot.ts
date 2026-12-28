// How people turn around for an attack that goes another way than they do, above all out of a dash. Before, they only began once the dash was over, always by the shorter way, and were still turning as the blow landed.
// Now the head goes first, the body follows the same way around as the blow does, so that the turn becomes its wind-up, and the weapon trails behind.
import { tuned } from '../../tune';

const TURN = Math.PI * 2;
/** quick: how far they are around when the blow lands: at 3 there is a fifth of the way left, at 5 a twentieth. most: never faster than this, in 1/seconds. head: how far the head looks ahead of the body, in radians. trails: how far the weapon hangs back, in radians for each radian a second. lifts: how far it goes up meanwhile, in radians, or it would mow the grass. low: how far they duck in it, in the figure's own units. */
export const PIVOTS = tuned('leather_boots', 'Turning around for an attack', { quick: 4.2, most: 30, head: 1, trails: 0.022, lifts: 0.35, low: 2.6 }, {
  quick: ['How soon they are around', 2, 7], most: ['Fastest turn', 10, 50], head: ['How far the head goes first', 0, 1.3], trails: ['How far the weapon trails', 0, 0.06], lifts: ['How far the weapon goes up', 0, 1], low: ['How far they duck', 0, 6],
});
/** From here on it is a turn around, in radians, and from FREE on both ways are about as long, so that they take the one that the blow goes. */
const AROUND = 0.9, FREE = 2.5;
const wrap = (a: number) => a - Math.round(a / TURN) * TURN;

export class Pivot {
  /** Which way around they go, or 0 while it doesn't matter. */
  private way = 0;
  /** How much of a turn around this is, from 0 to 1, and how far there is still to go. */
  private much = 0;
  /** Whether they are in a turn or were a moment ago, from 0 to 1. The blow out of it doesn't go into the ground, because they are still low from the turn. */
  low = 0;
  private left = 0;

  /** How far there is still to go. blow: the way around that the blow goes, 1 or -1, or 0. fresh: a blow or the turn to it has just begun. */
  goes(gap: number, blow: number, fresh: boolean): number {
    gap = wrap(gap);
    if (fresh && Math.abs(gap) > FREE) this.way = blow || Math.sign(gap);
    if (this.way && Math.abs(gap) < 1.4) this.way = 0;
    return this.left = this.way && gap * this.way < 0 ? gap + this.way * TURN : gap;
  }
  /** Which speed to turn at, in 1/seconds, with this many seconds until the blow lands. */
  soon(least: number, until: number) { return until > 0 ? Math.min(PIVOTS.most, Math.max(least, PIVOTS.quick / until)) : least; }
  /** What it adds to the pose. speed: how fast they turn, in radians a second. */
  adds(speed: number, seconds: number, turning: boolean): { head: number; trails: number; lifts: number; low: number } {
    if (!turning) this.left = 0;
    const to = Math.min(1, Math.max(0, (Math.abs(this.left) - 0.25) / AROUND));
    this.much += (to - this.much) * (1 - Math.exp(-seconds * (to > this.much ? 40 : 16)));
    this.low = Math.max(this.much, this.low * Math.exp(-seconds * 5));
    const fast = Math.max(-1, Math.min(1, speed / 16));
    return { head: Math.sign(this.left) * Math.min(Math.abs(this.left), PIVOTS.head) * this.much, trails: -Math.max(-0.7, Math.min(0.7, speed * PIVOTS.trails)) * this.much, lifts: PIVOTS.lifts * this.much, low: PIVOTS.low * Math.abs(fast) * this.much };
  }
}
