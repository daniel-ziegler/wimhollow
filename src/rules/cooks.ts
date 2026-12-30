// How good someone is at cooking. Everyone has a level of their own, and every dish they make teaches them. A better cook makes boosted dishes more often, at any station. A level never closes anything: whoever tries something new just learns the most from it.
import type { DishId } from './dishes';
import { STATION } from './station';

/** from: what they have learned by then. boost: how much more often a dish comes out boosted than the station brings by itself. Every number here is a guess. Louise wants it to take a while to become a master: making each of the first 13 dishes once brings 65. */
export const COOKS: readonly { readonly name: string; readonly from: number; readonly boost: number }[] = [
  { name: 'Beginner', from: 0, boost: 0 },
  { name: 'Home cook', from: 10, boost: 0.02 },
  { name: 'Good cook', from: 35, boost: 0.04 },
  { name: 'Fine cook', from: 80, boost: 0.07 },
  { name: 'Master cook', from: 160, boost: 0.1 },
];
/** What a dish teaches whoever makes it for the first time themselves, and what it does from then on. */
export const TEACHES = { first: 5, again: 1 } as const;

/** What someone has learned, and which dishes they have made themselves. */
export interface Skill { learned: number; made: DishId[] }
/** From 1. */
export const cookLevel = (learned: number) => COOKS.filter(({ from }) => learned >= from).length;
/** How much more often a dish comes out boosted with the golden ladle, which a full recipe book brings to every station. A guess too. */
export const LADLE = 0.1;
/** How likely a dish comes out boosted at this step of a station. */
export const boostOf = (step: number, learned: number, ladle: boolean) => Math.min(1, STATION[step - 1]!.boost + COOKS[cookLevel(learned) - 1]!.boost + (ladle ? LADLE : 0));
