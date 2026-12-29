// How Wim asks you along with its movement while it waits for you on the way: it darts toward you and back the way it wants to go, sighs, and then comes back to fetch you and flies ahead again.
// companion.ts says when it waits, and wim-voice.ts when it sighs (CALLS). They share one clock, so it never sighs in the middle of a dart.
import { CALLS } from './wim-voice';

/** What it does so long after it began to wait in a spot, in milliseconds. */
interface Move { at: number; does: 'darts' | 'fetches' }
const LASTS = { darts: 1700, fetches: 4300 } as const;
/** So long after each sigh it comes to fetch you. */
const AFTER_SIGH = 2400;
const MOVES: readonly Move[] = [{ at: 500, does: 'darts' }, { at: 11_500, does: 'darts' }, { at: 26_000, does: 'darts' }, ...CALLS.map(at => ({ at: at + AFTER_SIGH, does: 'fetches' as const }))];
/** After all of that it only darts now and then, so that it doesn't get on your nerves. */
const LATER = { from: 52_000, every: 20_000 };

/** toward: how far it is from its spot toward you, in tiles. comes: how much of the whole way to you it has come instead, from 0 to 1. round: how far around on its loop beside you, from 0 to 1. up: in tiles. */
export interface Beckon { toward: number; comes: number; round: number; up: number }
const { sin, PI, abs, max, min } = Math;
const smooth = (k: number) => { const t = max(0, min(1, k)); return t * t * (3 - 2 * t); };
/** One pull: toward you, and then a little past its spot, the way it wants to go. */
const pull = (k: number) => (k <= 0 || k >= 1 ? 0 : k < 0.5 ? 1.5 * sin(PI * k * 2) : -0.7 * sin(PI * (k - 0.5) * 2));

export function beckonAt(waited: number): Beckon | null {
  const later = waited - LATER.from, move = later >= 0 ? { at: waited - later % LATER.every, does: 'darts' as const } : MOVES.find(m => waited >= m.at && waited < m.at + LASTS[m.does]);
  if (!move) return null;
  const s = waited - move.at, k = s / LASTS[move.does];
  if (k >= 1) return null;
  if (move.does === 'darts') return { toward: pull((k * 2) % 1), comes: 0, round: 0, up: 0.22 * abs(sin(PI * k * 4)) };
  // To you, once around in front of you, and off again. One more dart at the end says "this way".
  const there = smooth(s / 900) * (1 - smooth((s - 2200) / 800));
  return { toward: pull((s - 3300) / 1000), comes: there, round: smooth((s - 800) / 1400), up: 0.3 * abs(sin(PI * min(1, max(0, (s - 800) / 1400)) * 2)) };
}
