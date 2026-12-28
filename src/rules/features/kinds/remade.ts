// New versions of enemies that are being tried in the combat lab (?test=feel), beside those of today. The game itself has today's until one is approved:
// then its numbers take the place of the old file's, and its line here goes.
import { FORGET } from './ranks';

/** Numbers that may change while the game runs, of the same shape as fixed ones. */
export type Loose<T> = T extends number ? number : T extends object ? { -readonly [K in keyof T]: Loose<T[K]> } : T;

/** on: whether the new versions are here, in place of today's. most: how many enemies of any kind may attack the same person at once then. Today each kind counts only its own.
 * mean: how hard all of them hit. */
export const REMADE = { on: false, most: 2, mean: 1.15 };
/** Call it after any change of what new versions are made of. */
export const remadeAnew = () => { for (const forget of FORGET) forget(); };
export function useRemade(on: boolean) { if (REMADE.on !== on) { REMADE.on = on; remadeAnew(); } }
