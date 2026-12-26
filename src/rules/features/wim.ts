// Wim, the light blue spirit that floats beside the ruin. Talk to it, and it says the first step that you haven't done yet.
// Nothing about it is saved. client/view/features/wim.ts draws it, and client/ui/features/wim.ts shows what it says.
import type { Adventure, Note } from '../adventure';
import { holds, itemInfo, listItems, RECIPES, type ItemId, type RecipeId } from '../items';
import type { Thing } from '../things';
import type { Player } from '../world';
import { hasWon } from './ending';
import type { Feature } from './feature';
import { fromRuin, ruinOf, type Spot } from './ruin';

/** What Wim says. `needs`: what you still have to find for it, with how you get each. */
export interface WimSays { text: string; needs: readonly { item: ItemId; have: number; of: number; how: string }[] }

/** Where it floats, measured from the ruin's middle. Nobody bumps into it. */
const BESIDE_RUIN = { x: 3.4, z: 3.5 } as const;
/** From how far away it can be talked to, in tiles, with some room for a message that comes late. */
const NEAR = 8;
/** Where Wim is, if this land has a ruin. */
export function wimIn(things: Iterable<Thing>): Spot | null {
  const ruin = ruinOf(things);
  return ruin ? fromRuin(ruin, BESIDE_RUIN.x, BESIDE_RUIN.z) : null;
}

/** How you get what the recipes need. */
const HOW: { readonly [I in ItemId]?: string } = {
  branch: 'Pick them up in the forest', stone: 'Pick them up in the forest',
  glow_gem: 'Plant gem seeds and pick what grows', thistle_tuft: 'Fight enemies until one drops it', glowcap: 'Pick one in the Mushroom Hollow',
};

const says = (text: string, needs: WimSays['needs'] = []): WimSays => ({ text, needs });
/** To gather for a recipe, or to make it once you have everything. */
function make(adventure: Adventure, player: Player, recipe: RecipeId): WimSays {
  const bag = adventure.bag(player), { needs, makes } = RECIPES[recipe], { name } = itemInfo(makes);
  if (holds(bag, needs)) return says(`You have all you need! Go to a workbench and craft the ${name}.`);
  return says(`Gather this for the ${name}:`, listItems(needs).filter(([item, of]) => (bag[item] ?? 0) < of).map(([item, of]) => ({ item, have: bag[item] ?? 0, of, how: HOW[item] ?? '' })));
}

/** The first step that this person hasn't done. The group shares its puzzles, recipes and workbenches, and the rest is their own. How to solve a puzzle is never said here. */
export function nextStep(adventure: Adventure, player: Player): WimSays {
  const bag = adventure.bag(player), armed = listItems(bag).some(([item]) => itemInfo(item).wear === 'weapon');
  if (hasWon(adventure, player)) return says('You did it all! The forest is safe. Stay and play as long as you like.');
  if (!adventure.knows('builders_wand')) {
    const gardens = adventure.thingsOf('garden'), solved = gardens.filter(g => g.state.solved === true).length;
    if (!solved) return says('Solve the fence puzzles. The dirt path leads to the first one.');
    if (solved < gardens.length) return says(`Solve the fence puzzles. You have ${solved} of ${gardens.length}! The next one is further into the forest.`);
    return says('The fence puzzles are solved! Open the chest behind the last one.');
  }
  if (!armed && !bag.builders_wand) {
    if (!adventure.thingsOf('workbench').length) return bag.workbench ? says('Put your workbench down somewhere nice.') : make(adventure, player, 'workbench');
    return make(adventure, player, 'builders_wand');
  }
  if (!armed && !adventure.knows('thorn_sword'))
    return bag.chest_key ? says('Your key opens the chest in the Mushroom Hollow. Follow the stone path there.') : says('Follow the stone path to the Mushroom Hollow. Solve the puzzle of stacked stones there.');
  if (!armed) return make(adventure, player, 'thorn_sword');
  return says('You have a weapon! Follow the stone path to the Mushroom Hollow and defeat the crusty one.');
}

export const wim: Feature = {
  /** { talk: true }: they talk to it. */
  ask(adventure, player, { talk }) {
    const at = wimIn(adventure.things.values());
    if (talk !== true || !at || Math.hypot(player.x - at.x, player.z - at.z) > NEAR) return;
    adventure.news('wim', nextStep(adventure, player) as unknown as Note, player);
  },
};
