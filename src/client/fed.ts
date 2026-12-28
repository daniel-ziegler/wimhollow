// What food does for you and for everyone around right now, as the rules last told this browser. The icons by your health, the lights in the world and eating itself look here.
import type { FoodNews } from '../rules/features/food';
import { afterEating, buffsNow, canEat, type BuffId, type Buffs, type Eaten, type FoodId } from '../rules/food';
import type { Game } from './game';

/** Times are by this page's clock. */
export interface Fed { eaten: Eaten[]; healing: { food: FoodId; until: number; lasts: number } | null }
const NOTHING: Fed = { eaten: [], healing: null }, all = new WeakMap<Game, Map<number, Fed>>();
const inGame = (game: Game) => all.get(game) ?? all.set(game, new Map()).get(game)!;
export const fedOf = (game: Game, who = game.you): Fed => inGame(game).get(who) ?? NOTHING;
export const buffsOf = (game: Game, who?: number): Buffs => buffsNow(fedOf(game, who).eaten, performance.now());

/** Whom the guiding light has just led to a place. The drawing says so, and the screen, which may send something, tells the rules. */
export const LED = new WeakSet<Game>();

export function hearFed(game: Game, { who, eaten, healing }: FoodNews) {
  const now = performance.now();
  inGame(game).set(who, { eaten: eaten.map(({ left, ...e }) => ({ ...e, until: now + left })), healing: healing && { food: healing.food, until: now + healing.left, lasts: healing.lasts } });
}
export const forgetFed = (game: Game) => { inGame(game).clear(); };
/** Honey doesn't slow them down, on this side too. Call for each picture. */
export function keepSure(game: Game) {
  const { sure } = game.land, is = (buffsOf(game).steady ?? 0) >= 2;
  if (is !== sure.has(game.position)) { sure.clear(); if (is) sure.add(game.position); }
}
export const wouldEat = (game: Game, food: FoodId): boolean => { const now = performance.now(), { eaten, healing } = fedOf(game); return canEat(eaten, healing && healing.until > now ? healing.food : null, food, now); };
/** Which of their buffs would go if you ate this. */
export function wouldLose(game: Game, food: FoodId): BuffId[] {
  const now = performance.now(), { eaten } = fedOf(game), after = afterEating(eaten, food, now);
  return after ? (Object.keys(buffsNow(eaten, now)) as BuffId[]).filter(id => buffsNow(after, now)[id] === undefined) : [];
}
