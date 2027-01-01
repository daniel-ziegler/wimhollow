// What food does for you and for everyone around right now, as the rules last told this browser. The icons by your health, the lights in the world and eating itself look here.
import type { FoodNews } from '../rules/features/food';
import { afterEating, buffsNow, canEat, runningOne, type Buffs, type Eaten, type FoodId } from '../rules/food';
import { SPICE, spicesIn, type Season, type Seasoned, type SpiceId } from '../rules/spices';
import type { Game } from './game';

/** Times are by this page's clock. */
export interface Fed { eaten: Eaten[]; healing: { food: FoodId; until: number; lasts: number } | null }
const NOTHING: Fed = { eaten: [], healing: null }, all = new WeakMap<Game, Map<number, Fed>>();
const inGame = (game: Game) => all.get(game) ?? all.set(game, new Map()).get(game)!;
export const fedOf = (game: Game, who = game.you): Fed => inGame(game).get(who) ?? NOTHING;
export const buffsOf = (game: Game, who?: number): Buffs => buffsNow(fedOf(game, who).eaten, performance.now());

/** Whether a dish with this spice works for someone. */
const hasSpice = (game: Game, id: SpiceId) => fedOf(game).eaten.some(e => spicesIn(e.season).includes(id) && e.until > performance.now());

const seasoned = new WeakMap<Game, Seasoned>();
export const hearSeasoned = (game: Game, now: Seasoned) => { seasoned.set(game, now); };
/** The spices on the dish of this kind that you eat next. */
export const spiceOn = (game: Game, food: FoodId): Season | undefined => seasoned.get(game)?.[food]?.[0];

/** Whom the guiding light has just led to a place. The drawing says so, and the screen, which may send something, tells the rules. */
export const LED = new WeakSet<Game>();

export function hearFed(game: Game, { who, eaten, healing }: FoodNews) {
  const now = performance.now();
  inGame(game).set(who, { eaten: eaten.map(({ left, ...e }) => ({ ...e, until: now + left })), healing: healing && { food: healing.food, until: now + healing.left, lasts: healing.lasts } });
}
export const forgetFed = (game: Game) => { inGame(game).clear(); };
/** Honey doesn't slow them down, and an airy dish carries their dash further, on this side too. Call for each picture. */
export function keepSure(game: Game) {
  const { sure, leaps } = game.land, is = (buffsOf(game).steady ?? 0) >= 2;
  if (is !== sure.has(game.position)) { sure.clear(); if (is) sure.add(game.position); }
  if (hasSpice(game, 'cloudberry')) leaps.set(game.position, SPICE.airy); else leaps.clear();
}
export const wouldEat = (game: Game, food: FoodId): boolean => { const now = performance.now(), { eaten, healing } = fedOf(game); return canEat(eaten, healing && healing.until > now ? healing.food : null, food, now, spiceOn(game, food)); };
/** The same recipe that still works, as good as this or better, so you can't eat this until then. until: by this page's clock. */
export function stillWorks(game: Game, food: FoodId): { food: FoodId; until: number } | null {
  const now = performance.now(), { eaten, healing } = fedOf(game), one = runningOne(eaten, healing && healing.until > now ? healing.food : null, food, now);
  return one && { food: one, until: eaten.find(e => e.food === one && e.until > now)?.until ?? healing!.until };
}
/** Begins to eat something, for as long as whatever was just pressed is held. ui/features/food.ts puts it here, for the button in the bag. */
export const BITES = new WeakMap<Game, (food: FoodId) => void>();
/** The food in hand that you could eat now. On a phone the big round button eats it while no enemy is after you, as a click does with a mouse. ui/features/food.ts puts it here. */
export const AT_HAND = new WeakMap<Game, () => FoodId | null>();
/** Which foods would make room if you ate this. */
export function wouldLose(game: Game, food: FoodId): FoodId[] {
  const { eaten } = fedOf(game), after = afterEating(eaten, food, performance.now(), spiceOn(game, food));
  return after ? eaten.filter(e => e.until > performance.now() && !after.some(a => a.food === e.food)).map(e => e.food) : [];
}
