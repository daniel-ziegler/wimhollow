// Chests that teach a recipe: the first one and the one in the Hollow, with its key.
import type { Adventure } from '../adventure';
import { isRecipeId } from '../items';
import type { Thing } from '../things';
import type { Feature } from './feature';

/** Opens it for good, whatever locked it, and teaches everyone its recipe. */
export function openChest(adventure: Adventure, chest: Thing) {
  if (!chest.state.open) adventure.change(chest, { open: true, lock: '' });
  if (isRecipeId(chest.state.recipe)) adventure.learn(chest.state.recipe);
}

export const chest: Feature = {
  use: { chest: (adventure, _player, thing) => openChest(adventure, thing) },
};
