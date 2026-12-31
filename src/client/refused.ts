// Chests that somebody tried and that stay shut: they rattle for everyone who sees them. The rules say so with `staysShut` (rules/features/chest.ts).
// One idea: hands pull the lid up against its lock, three times and weaker each time, and it bangs down again. What draws a part of a chest asks here how it moves.
import { clamp } from '../rules/numbers';
import type { Game } from './game';

/** Milliseconds: how long all of it takes, and how long one pull does. */
export const RATTLES = 600, PULL = 170, PULLS = 3;
/** So long a lock shows on a chest that has none hanging on it, so that it is plain why it stays shut. */
export const LOCK_SHOWS = 1500;

/** How a chest moves so long after it was tried. shake: to the side, from -1 to 1. lid: how far that is up against the lock, from 0 to 1. */
export function rattleAt(t: number): { shake: number; lid: number } {
  if (t < 0 || t >= RATTLES) return { shake: 0, lid: 0 };
  const nth = Math.floor(t / PULL), k = t / PULL - nth;
  // Up fast, held for a moment, and down with a bang.
  return { shake: Math.sin(t / 22) * (1 - t / RATTLES), lid: nth < PULLS ? (k < 0.3 ? k / 0.3 : clamp((1 - k) / 0.25)) * (1 - nth * 0.25) : 0 };
}

const all = new WeakMap<Game, Map<number, number>>();
/** When each chest was last tried in vain, by its number. */
export function refusedOf(game: Game): Map<number, number> { let one = all.get(game); if (!one) all.set(game, one = new Map()); return one; }
