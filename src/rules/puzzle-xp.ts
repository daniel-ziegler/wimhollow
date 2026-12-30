// How much XP a puzzle gives: more the harder it is, because Tobias wants puzzles to be worth it through the whole game.
// How hard each one is comes from Becca's order of them, whose rings are in docs/guide/wide.md. A puzzle that isn't here counts as one of the easiest.
import type { Thing } from './things';

const HARDER: readonly { readonly xp: number; readonly puzzles: readonly string[] }[] = [
  { xp: 75, puzzles: ['hogs-small', 'mole-first', 'even-1'] },
  // The first cairns wake the Wartlock, so everybody solves them.
  { xp: 100, puzzles: ['even-2', 'hogs-mid', 'cairns6', 'cairns1'] },
  { xp: 150, puzzles: ['mole-mid', 'more-2'] },
  // About as hard as each other, in the large areas and on the mountain. mole-1 wakes the last boss, so everybody solves that one too.
  { xp: 200, puzzles: ['mole-2', 'both-1', 'cairns5', 'hogs-2', 'hogs-3', 'both-2', 'hogs-1', 'more-3', 'mole-3', 'more-1', 'cairns2', 'cairns3', 'mole-1', 'cairns4'] },
];
/** For everyone else who plays when a puzzle that all share is solved, this part of it. */
export const WATCHED = 0.5;
/** easiest: what the easiest give. */
export function puzzleXp({ kind, state }: Pick<Thing, 'kind' | 'state'>, easiest: number): number {
  const name = String(kind === 'garden' ? state.board : state.place ?? 'cairns1');
  return HARDER.find(h => h.puzzles.includes(name))?.xp ?? easiest;
}
