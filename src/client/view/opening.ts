// How far what hides you is open around you. It begins when one side of you is covered, never beside you, and follows how much is, so nothing jumps or flickers along an edge.
import { clamp, smooth } from '../../rules/numbers';

/** About how long opening and closing trail behind where you stand, in seconds. Closing takes longer, so that passing one tree after another stays calm. */
const OPENS = 0.16, CLOSES = 0.4;

/** How far something should be open, from 0 to 1. gap: how many tiles are left until it hides you, below 0 behind it. soon: the gap at which it begins, and full: the one at which it is all open. */
export const openAt = (gap: number, soon: number, full = 0) => smooth(clamp((soon - gap) / (soon - full)));

/** Where it is after this picture. */
function ease(now: number, goal: number, elapsed: number) {
  const next = goal + (now - goal) * Math.exp(-elapsed / (goal > now ? OPENS : CLOSES));
  return Math.abs(next - goal) < 0.004 ? goal : next;
}

/** How far you have to come out from behind something until its opening closes, in tiles, and how long it still stays then, in seconds. */
const CLEAR = 0.7, STAYS = 0.35;
/**
 * One opening. It grows as more of you gets covered and keeps that size until you have really left. Otherwise a small step at the edge of a tree
 * brings all of its leaves back and takes them away again, which Becca took for a glitch.
 */
export class Opening {
  /** How far it is open, from 0 to 1. */
  now = 0;
  private most = 0; private left = 0;
  /** goal: how far it should be open where you are. gap: how many tiles are left until it hides you, where that is known. */
  frame(goal: number, elapsed: number, gap = Infinity) {
    if (goal > 0 || gap < CLEAR) { this.most = Math.max(this.most, goal); this.left = 0; } else if ((this.left += elapsed) > STAYS) this.most = 0;
    return this.now = ease(this.now, this.most, elapsed);
  }
}
