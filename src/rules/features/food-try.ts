// Food on the page for fights (/?test=feel, the group Food): eat anything at once, with a bar full of it, to feel in a real fight what each buff does. Only for a world that runs in one page.
import type { Adventure } from '../adventure';
import { FOODS, isFood, type FoodId } from '../food';
import type { Items } from '../items';
import type { Player } from '../world';
import { emptyBar, fillBar } from './bag';
import { drainPlayer, healthOf } from './combat';
import { eatNothing, food } from './food';

export type FoodAsk = { eats: FoodId } | { /** Nothing that they ate works any more. */ over: true } | { /** The bar is full of these. */ packs: true } | { /** Half of their health is gone, to see it come back. */ hurt: true };

/** One for each slot: healing, fighting, taking hits and moving, raw and cooked. */
const PACK: readonly FoodId[] = ['starberry', 'heartbeet', 'cloudberry', 'star_salad', 'heartbeet_soup', 'squash_roast', 'stubborn_stew', 'nutshell_pie', 'cloudberry_crumble'];
const EACH = 9;

export function askFood(adventure: Adventure, player: Player, ask: FoodAsk) {
  const bag = adventure.bag(player), least = (id: FoodId, n: number) => { const lacks = n - (adventure.bag(player)[id] ?? 0); if (lacks > 0) adventure.give(player, { [id]: lacks }); };
  if ('eats' in ask && isFood(ask.eats)) { least(ask.eats, 1); food.ask!(adventure, player, { eat: ask.eats }); }
  if ('hurt' in ask) { const { health } = healthOf(adventure, player); if (health > 1) drainPlayer(adventure, player, Math.floor(health / 2)); }
  if ('over' in ask) eatNothing(adventure, player);
  if ('packs' in ask) {
    adventure.take(player, Object.fromEntries(Object.keys(FOODS).filter(id => bag[id as FoodId]).map(id => [id, bag[id as FoodId]])) as Items);
    emptyBar(adventure, player);
    for (const id of PACK) least(id, EACH);
    fillBar(adventure, player, Object.fromEntries(PACK.map(id => [id, EACH])));
  }
}
