// Crafting any known recipe at a workbench, as many at once as the bag has enough for.
import type { Adventure } from '../adventure';
import { USE_REACH, USE_SLACK } from '../config';
import { isRecipeId, listItems, RECIPES, type Items, type RecipeId } from '../items';
import type { Player } from '../world';
import type { Feature } from './feature';

/** What the workbench tells the browser: to open its screen, or how a craft went. made is null when it didn't work. */
export type CraftingNews = { open: number } | { made: RecipeId | null; count: number };

/** How many of a recipe these items are enough for. */
export const enoughFor = (items: Readonly<Items>, recipe: RecipeId) =>
  Math.min(...listItems(RECIPES[recipe].needs).map(([item, wanted]) => Math.floor((items[item] ?? 0) / wanted)));
/** What it takes to make a recipe this many times. */
export const needsFor = (recipe: RecipeId, count: number): Items =>
  Object.fromEntries(listItems(RECIPES[recipe].needs).map(([item, wanted]) => [item, wanted * count]));

/** The first one stands near where everyone arrives, at the first of these that has room. */
const PLACES = [[-2, -5], [-3, -4], [0, -5], [-4, -5], [3, -2], [3, 1], [-3, 1], [0, 4]] as const;

const atWorkbench = (adventure: Adventure, player: Player) =>
  adventure.thingsOf('workbench').some(t => Math.hypot(t.x - player.x, t.z - player.z) <= USE_REACH + USE_SLACK);

function craft(adventure: Adventure, player: Player, recipe: RecipeId, count: number): boolean {
  if (!adventure.knows(recipe)) return false;
  if (!atWorkbench(adventure, player)) { adventure.say(player, 'Walk back to a workbench to craft.'); return false; }
  if (count > enoughFor(adventure.bag(player), recipe) || !adventure.take(player, needsFor(recipe, count))) return false;
  adventure.give(player, { [RECIPES[recipe].makes]: count });
  return true;
}

export const crafting: Feature = {
  open(adventure) {
    // Only the forest gets one. Empty land, as in the tests, stays empty.
    if (!adventure.land.map.wild || adventure.thingsOf('workbench').length) return;
    const { spawn } = adventure.land.map;
    for (const [x, z] of PLACES) {
      const spot = adventure.spotFor('workbench', spawn.x + x, spawn.z + z);
      if (!spot || [...adventure.things.values()].some(t => Math.hypot(t.x - spot.x, t.z - spot.z) < 1.3)) continue;
      adventure.clearGround(spot.x, spot.z);
      adventure.add('workbench', spot.x, spot.z);
      return;
    }
  },
  use: { workbench: (adventure, player, bench) => adventure.news('crafting', { open: bench.id }, player) },
  ask(adventure, player, { make, count }) {
    if (!isRecipeId(make) || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1) return;
    adventure.news('crafting', { made: craft(adventure, player, make, count) ? make : null, count }, player);
  },
};
