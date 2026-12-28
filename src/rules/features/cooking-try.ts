// A fire, a chopping table and full pockets for pages made to try cooking: SHOW=cooking with WORLD=gear.
import type { Adventure } from '../adventure';
import { DISH_IDS, EMPTY_BOOK, INGREDIENTS } from '../dishes';
import { listItems, type Items } from '../items';
import { beside, STATION, stepOf } from '../station';
import type { Player } from '../world';
import { alwaysBoost, writeBook } from './cooking';

export function tryCooking(adventure: Adventure, player: Player) {
  const x = Math.round(player.x), z = Math.round(player.z);
  for (let dx = -4; dx <= 4; dx += 2) for (let dz = -4; dz <= 4; dz += 2) adventure.clearGround(x + dx, z + dz);
  adventure.add('cooking_fire', x + 0.2, z - 1.6);
  adventure.add('chopping_table', x - 2.2, z + 0.1);
  adventure.give(player, Object.fromEntries(INGREDIENTS.map(id => [id, 30])));
}
/** The fire by itself with all that it takes to grow: SHOW=station. ui/features/cooking.ts has the buttons. */
export function tryStation(adventure: Adventure, player: Player, step: number) {
  const x = Math.round(player.x), z = Math.round(player.z) - 3;
  for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) adventure.clearGround(x + dx, z + dz);
  for (const thing of [...adventure.things.values()]) if (thing.kind.startsWith('wild_') && Math.hypot(thing.x - x, thing.z - z) < 4.5) adventure.remove(thing);
  const front = beside({ x, z }, -0.3, 1.5);
  adventure.moveTo(player, front.x, front.z);
  adventure.add('cooking_fire', x, z, { step });
  adventure.give(player, { deeper_backpack: 1 });
  stationSupplies(adventure, player);
  // Every page is in the book, so that nobody has to guess here.
  writeBook(adventure, { ...EMPTY_BOOK, pages: [...DISH_IDS] });
}
/** Fills the bag up with ingredients, and with what the next step costs. All at once wouldn't fit. */
export function stationSupplies(adventure: Adventure, player: Player) {
  const bag = adventure.bag(player), [fire] = adventure.thingsOf('cooking_fire'), next = fire && STATION[stepOf(fire)], wants: Items = { ...Object.fromEntries(INGREDIENTS.map(id => [id, 10])), ...next?.needs };
  adventure.give(player, Object.fromEntries(listItems(wants).map(([id, many]) => [id, Math.max(0, many - (bag[id] ?? 0))]).filter(([, many]) => many)));
}
/** Whether every dish comes out boosted there. */
export function stationLuck(adventure: Adventure, on: unknown) { alwaysBoost(adventure, on === true); }
/** Changes the fire on such a page to this step. */
export function stationStep(adventure: Adventure, step: unknown) {
  if (step === 1 || step === 2 || step === 3 || step === 4) for (const fire of adventure.thingsOf('cooking_fire')) adventure.change(fire, { step });
}
