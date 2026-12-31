// How good someone is at cooking. Everyone has a level of their own (professions.ts), and every dish they make teaches them. A better cook makes tasty and delicious dishes more often, at any station. A level never closes anything: whoever tries something new just learns the most from it.
import type { DishId } from './dishes';
import { cookOf } from './professions';
import { batchOf, STATION } from './station';

/** What a dish teaches whoever makes it for the first time themselves, and what it does from then on. */
export const TEACHES = { first: 5, again: 1 } as const;

/** What someone has learned, and which dishes they have made themselves. */
export interface Skill { learned: number; made: DishId[]; /** What they had learned when cooking got 16 levels, or 0 for whoever began later, see BEFORE. */ since?: number }
/** The most of a dish at once that someone can make at this step. */
export const mostAt = (step: number, learned: number) => batchOf(step) + cookOf(learned).batch;
/** How much more often a dish comes out tasty with the golden ladle, which a full recipe book brings to every station. A guess too. */
export const LADLE = 0.1;
/** What a flip at the right moment, or chopping on the beat, does: a tasty dish is so much likelier, and a delicious one so many times as likely. */
export const WELL = { tasty: 0.2, delicious: 1.5 } as const;
/** Each spice leaves this part of the chance of a delicious dish. A tasty one stays as likely. */
export const PER_SPICE = 0.75;
/** Spirit salt, which is no spice. It makes a cook's own chances better, so whoever cooks well always gets more out of it. most: on one dish. tasty, delicious: how much likelier each is with that much, so 1 is twice as likely. The first bits do the most. */
export const SALT = { item: 'spirit_salt', most: 10, tasty: 0.9, delicious: 2 } as const;
export const isSaltCount = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= SALT.most;
export interface Odds { tasty: number; delicious: number }
/** The chances before cooking had 16 levels: what each step of a station brought, and what a cook brought from so much learned on. Whoever cooked then keeps what they had at that moment for as long as it is better than what their level brings, so that nobody ever got worse. */
const BEFORE = { station: [0.05, 0.1, 0.17, 0.25], cooks: [[160, 0.1], [80, 0.07], [35, 0.04], [10, 0.02], [0, 0]] } as const;
function oddsBefore(step: number, since: number, ladle: boolean): Odds {
  const tasty = BEFORE.station[step - 1]! + BEFORE.cooks.find(([from]) => since >= from)![1] + (ladle ? LADLE : 0);
  return { tasty, delicious: 0.005 + (tasty - BEFORE.station[0]) * 7 / 60 };
}
/** What they had at the best kitchen, for the texts of the levels. */
export const hadBefore = (since: number): Odds => since > 0 ? oddsBefore(STATION.length, since, false) : { tasty: 0, delicious: 0 };
/** How likely a dish comes out tasty, and how likely delicious, at this step of a station. The rest are plain. What a cook can do counts in full at the best kitchen, and a smaller station has a share of it, so that both grow all the way. A delicious one is very rare: 1 in 200 for a beginner at their first fire, 1 in 20 for a master at the best kitchen. The ladle only helps tasty ones. */
export function oddsOf(step: number, learned: number, ladle: boolean, { spices = 0, well = false, salt = 0, since = 0 }: { spices?: number; well?: boolean; salt?: number; /** See Skill. */ since?: number | undefined } = {}): Odds {
  const cook = cookOf(learned), { share } = STATION[step - 1]!, had = since > 0 ? oddsBefore(step, since, ladle) : { tasty: 0, delicious: 0 };
  const tasty = Math.max(had.tasty, cook.tasty * share + (ladle ? LADLE : 0)), delicious = Math.max(had.delicious, cook.delicious * share);
  const salted = 1 - (1 - salt / SALT.most) ** 2, best = Math.min(1, delicious * (well ? WELL.delicious : 1) * PER_SPICE ** spices * (1 + SALT.delicious * salted));
  return { tasty: Math.min(1 - best, (tasty + (well ? WELL.tasty : 0)) * (1 + SALT.tasty * salted)), delicious: best };
}
