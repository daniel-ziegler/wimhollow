// A fire, a chopping table and full pockets for pages made to try cooking: SHOW=cooking with WORLD=gear.
import type { Adventure } from '../adventure';
import { INGREDIENTS } from '../dishes';
import type { Player } from '../world';

export function tryCooking(adventure: Adventure, player: Player) {
  const x = Math.round(player.x), z = Math.round(player.z);
  for (let dx = -4; dx <= 4; dx += 2) for (let dz = -4; dz <= 4; dz += 2) adventure.clearGround(x + dx, z + dz);
  adventure.add('cooking_fire', x + 0.2, z - 1.6);
  adventure.add('chopping_table', x - 2.2, z + 0.1);
  adventure.give(player, Object.fromEntries(INGREDIENTS.map(id => [id, 30])));
}
/** The fire by itself, to look at each step that it could grow through: SHOW=station. ui/features/cooking.ts has the buttons. */
export function tryStation(adventure: Adventure, player: Player, step: number) {
  const x = Math.round(player.x), z = Math.round(player.z) - 3;
  for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) adventure.clearGround(x + dx, z + dz);
  for (const thing of [...adventure.things.values()]) if (thing.kind.startsWith('wild_') && Math.hypot(thing.x - x, thing.z - z) < 4.5) adventure.remove(thing);
  adventure.moveTo(player, x - 0.75, z + 2.55);
  adventure.add('cooking_fire', x, z, { step });
  adventure.give(player, Object.fromEntries(INGREDIENTS.map(id => [id, 30])));
}
/** Changes the fire on such a page to this step. */
export function stationStep(adventure: Adventure, step: unknown) {
  if (step === 1 || step === 2 || step === 3 || step === 4) for (const fire of adventure.thingsOf('cooking_fire')) adventure.change(fire, { step });
}
