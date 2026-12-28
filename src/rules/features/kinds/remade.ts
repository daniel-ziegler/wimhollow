// The newer versions of enemies, which the game has since 28 December 2026. Those before them are still here to compare in the combat lab (?test=feel, "Old versions").
import { FORGET } from './ranks';

/** Numbers that may change while the game runs, of the same shape as fixed ones. */
export type Loose<T> = T extends number ? number : T extends object ? { -readonly [K in keyof T]: Loose<T[K]> } : T;

/** on: whether the newer versions are here. most: how many enemies of any kind may attack the same person at once then. With the older ones each kind counted only its own.
 * mean: how hard all of them hit. */
export const REMADE = { on: true, most: 2, mean: 1.15 };
/** Call it after any change of what new versions are made of. */
export const remadeAnew = () => { for (const forget of FORGET) forget(); };
export function useRemade(on: boolean) { if (REMADE.on !== on) { REMADE.on = on; remadeAnew(); } }
