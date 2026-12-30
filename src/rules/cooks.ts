// How good someone is at cooking. Everyone has a level of their own, and every dish they make teaches them. A better cook makes tasty and delicious dishes more often, at any station. A level never closes anything: whoever tries something new just learns the most from it.
import type { DishId } from './dishes';
import { STATION } from './station';

/** from: what they have learned by then. boost: how much more often a dish comes out tasty than the station brings by itself. Every number here is a guess. It should take a while to become a master: making each dish once brings 80. */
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
/** How likely a dish comes out tasty, and how likely delicious, at this step of a station. The rest are plain. A delicious one is very rare: 1 in 200 for a beginner at their first fire, 1 in 25 for a master at the best kitchen. */
export function oddsOf(step: number, learned: number, ladle: boolean, { spices = 0, well = false, salt = 0 }: { spices?: number; well?: boolean; salt?: number } = {}): Odds {
  const tasty = STATION[step - 1]!.boost + COOKS[cookLevel(learned) - 1]!.boost + (ladle ? LADLE : 0), delicious = 0.005 + (tasty - STATION[0]!.boost) * 7 / 60;
  const salted = 1 - (1 - salt / SALT.most) ** 2, best = Math.min(1, delicious * (well ? WELL.delicious : 1) * PER_SPICE ** spices * (1 + SALT.delicious * salted));
  return { tasty: Math.min(1 - best, (tasty + (well ? WELL.tasty : 0)) * (1 + SALT.tasty * salted)), delicious: best };
}
