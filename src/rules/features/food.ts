// Eating, in worlds with gear. What each food does is in rules/food.ts. One food works at a time: another kind takes its place, and the same one has to wait until it is over.
import type { Adventure } from '../adventure';
import { BUFFS, KITCHEN } from '../buffs';
import { isDishId } from '../dishes';
import { FOODS, isFood, type Food, type FoodId } from '../food';
import type { Player } from '../world';
import { heal, isDown } from './combat';
import { refuses, serve } from './buffs';
import type { Feature } from './feature';
import { ate } from './healing';

/** Someone ate something, or it still works for them. left: for how long, in milliseconds, and 0 when it ends early. now: they eat it right now. */
export interface FoodNews { who: number; food: FoodId; left: number; now?: true }
interface Meal { food: FoodId; next: number; ends: number; /** Multiplies what it heals. */ much?: number }
const all = new WeakMap<Adventure, Map<string, Meal>>();
const meals = (adventure: Adventure) => all.get(adventure) ?? all.set(adventure, new Map()).get(adventure)!;

function eat(adventure: Adventure, player: Player, food: FoodId) {
  const mine = meals(adventure), key = adventure.key(player), { now } = adventure, { each, lasts }: Food = FOODS[food];
  const dish = KITCHEN.on && isDishId(food) ? food : null, why = dish && refuses(adventure, player, dish);
  if (why) { adventure.say(player, why); return; }
  // With a buff, the same dish can follow itself once little of it is left.
  if (isDown(adventure, player) || (!dish || !BUFFS[dish]) && mine.get(key)?.food === food || !adventure.take(player, { [food]: 1 })) return;
  const much = dish ? serve(adventure, player, dish).heals : undefined;
  mine.set(key, { food, next: now + each, ends: now + lasts, ...(much && { much }) });
  adventure.news('food', { who: player.id, food, left: lasts, now: true } satisfies FoodNews);
}

export const food: Feature = {
  gear: true,
  joined(adventure, player) {
    const meal = meals(adventure).get(adventure.key(player));
    if (meal) adventure.news('food', { who: player.id, food: meal.food, left: meal.ends - adventure.now } satisfies FoodNews, player);
  },
  step(adventure) {
    const mine = meals(adventure), { now } = adventure;
    if (!mine.size) return;
    const here = new Map([...adventure.players.values()].map(p => [adventure.key(p), p]));
    for (const [key, meal] of mine) {
      const player = here.get(key), { heals, each }: Food = FOODS[meal.food];
      if (player && isDown(adventure, player)) { mine.delete(key); adventure.news('food', { who: player.id, food: meal.food, left: 0 } satisfies FoodNews, player); continue; }
      for (; meal.next <= now && meal.next <= meal.ends; meal.next += each) if (player) ate(adventure, player, heal(adventure, player, heals * (meal.much ?? 1)));
      if (now >= meal.ends) mine.delete(key);
    }
  },
  /** { eat } with the id of a food in their bag. */
  ask(adventure, player, { eat: item }) { if (isFood(item)) eat(adventure, player, item); },
};
