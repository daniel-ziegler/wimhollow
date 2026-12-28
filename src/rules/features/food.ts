// Eating, in worlds with gear. What each food does is in rules/food.ts. One food works at a time: another kind takes its place, and the same one has to wait until it is over.
import type { Adventure } from '../adventure';
import { SEASONING, type Ingredient } from '../dishes';
import { FOODS, isFood, type Food, type FoodId } from '../food';
import type { Player } from '../world';
import { heal, isDown } from './combat';
import { seasoningOn } from './cooking';
import type { Feature } from './feature';
import { ate } from './healing';

/** Someone ate something, or it still works for them. left: for how long, in milliseconds, and 0 when it ends early. now: they eat it right now. */
export interface FoodNews { who: number; food: FoodId; left: number; now?: true; /** For how long in all, when it was seasoned with something. */ lasts?: number; season?: Ingredient }
interface Meal { food: FoodId; next: number; ends: number; lasts: number; season: Ingredient | null }
const all = new WeakMap<Adventure, Map<string, Meal>>();
const meals = (adventure: Adventure) => all.get(adventure) ?? all.set(adventure, new Map()).get(adventure)!;

function eat(adventure: Adventure, player: Player, food: FoodId) {
  const mine = meals(adventure), key = adventure.key(player), { now } = adventure, { each, lasts }: Food = FOODS[food];
  if (isDown(adventure, player) || mine.get(key)?.food === food || !adventure.take(player, { [food]: 1 })) return;
  const season = seasoningOn(adventure, player, food), long = lasts * (season === 'bellsquash' ? SEASONING.hearty : 1);
  mine.set(key, { food, next: now + each, ends: now + long, lasts: long, season });
  adventure.news('food', { who: player.id, food, left: long, now: true, lasts: long, ...(season && { season }) } satisfies FoodNews);
  if (season === 'dewberry') ate(adventure, player, heal(adventure, player, SEASONING.juicy));
}

export const food: Feature = {
  gear: true,
  joined(adventure, player) {
    const meal = meals(adventure).get(adventure.key(player));
    if (meal) adventure.news('food', { who: player.id, food: meal.food, left: meal.ends - adventure.now, lasts: meal.lasts, ...(meal.season && { season: meal.season }) } satisfies FoodNews, player);
  },
  step(adventure) {
    const mine = meals(adventure), { now } = adventure;
    if (!mine.size) return;
    const here = new Map([...adventure.players.values()].map(p => [adventure.key(p), p]));
    for (const [key, meal] of mine) {
      const player = here.get(key), { heals, each }: Food = FOODS[meal.food];
      if (player && isDown(adventure, player)) { mine.delete(key); adventure.news('food', { who: player.id, food: meal.food, left: 0 } satisfies FoodNews, player); continue; }
      for (; meal.next <= now && meal.next <= meal.ends; meal.next += each) if (player) ate(adventure, player, heal(adventure, player, heals + (meal.season === 'starberry' ? SEASONING.sweet : 0)));
      if (now >= meal.ends) mine.delete(key);
    }
  },
  /** { eat } with the id of a food in their bag. */
  ask(adventure, player, { eat: item }) { if (isFood(item)) eat(adventure, player, item); },
};
