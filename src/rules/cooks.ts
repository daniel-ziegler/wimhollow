// How good someone is at cooking. Everyone has a level of their own (professions.ts), and every dish they make teaches them. A better cook makes boosted dishes more often, at any station. A level never closes anything: whoever tries something new just learns the most from it.
import type { DishId } from './dishes';
import { smallOf } from './professions';
import { STATION } from './station';

/** What a dish teaches whoever makes it for the first time themselves, and what it does from then on. */
export const TEACHES = { first: 5, again: 1 } as const;

/** What someone has learned, and which dishes they have made themselves. */
export interface Skill { learned: number; made: DishId[] }
/** How much more often a dish comes out boosted with the golden ladle, which a full recipe book brings to every station. A guess too. */
export const LADLE = 0.1;
/** How likely a dish comes out boosted at this step of a station. */
export const boostOf = (step: number, learned: number, ladle: boolean) => Math.min(1, STATION[step - 1]!.boost + smallOf('cooking', learned) + (ladle ? LADLE : 0));
