// How far what would hide you is open around you. It begins before it hides you, and follows how close it is, so nothing jumps.
import { clamp, smooth } from '../../rules/numbers';

/** About how long opening and closing trail behind where you stand, in seconds. Closing takes longer, so that passing one tree after another stays calm. */
const OPENS = 0.12, CLOSES = 0.32;

/** How far something should be open, from 0 to 1. gap: how many tiles are left until it hides you, below 0 behind it. soon: the gap at which it begins, and full: the one at which it is all open. */
export const openAt = (gap: number, soon: number, full = 0) => smooth(clamp((soon - gap) / (soon - full)));

/** Where it is after this picture. */
export function ease(now: number, goal: number, elapsed: number) {
  const next = goal + (now - goal) * Math.exp(-elapsed / (goal > now ? OPENS : CLOSES));
  return Math.abs(next - goal) < 0.004 ? goal : next;
}
