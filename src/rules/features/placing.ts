// Taking back what was planted or placed: a plant gives its seed, and a workbench, an empty storage chest or a fire that nobody cooks at goes back in the bag.
// Where each may go is in plants.ts, crafting.ts and building-plan.ts.
import type { Adventure } from '../adventure';
import { USE_REACH, USE_SLACK } from '../config';
import type { ItemId, Items } from '../items';
import { farToUse, type Thing } from '../things';
import type { Player } from '../world';
import { isDown } from './combat';
import { packed } from './cooking';
import type { Feature } from './feature';
import { planterWord, takeBack } from './farming';
import { HARVEST, READY } from './plants';
import { stored } from './storage';

/** What people rotate before they put it down, by 45 degrees each time. Their kinds have a `turn` in their state, in quarter turns. They are round to walk around, so it is only for looks. Lamps always face the camera, and planters and the cooking station lie along the grid. */
export const ROTATES: readonly ItemId[] = ['workbench', 'storage_chest'];

/** The word for taking it back, or null for anything that stays. */
export const removeWord = (thing: Thing): string | null => { const { kind } = thing; return kind === 'planter' ? planterWord(thing) : kind === 'rain_chain' ? 'Take down' : kind === 'gem_plant' ? 'Dig up' : kind === 'workbench' || kind === 'lantern' || kind === 'spirit_lamp' || (kind === 'cooking_fire' && !thing.state.mix) || (kind === 'storage_chest' && !stored(thing)) || (kind === 'canoe' && thing.state.afloat && !thing.state.ridden) ? 'Pack up' : null; };

/** What someone gets for it. Fruit that hangs on a plant isn't lost. */
const givesBack = ({ kind, state }: Thing): Items =>
  kind === 'workbench' || kind === 'lantern' || kind === 'spirit_lamp' || kind === 'storage_chest' || kind === 'cooking_fire' || kind === 'rain_chain' ? { [kind]: 1 } : kind === 'canoe' ? { canoe: 1 } : { gem_seed: 1, ...(Number(state.stage) >= READY && { glow_gem: HARVEST.gems }) };

function pack(adventure: Adventure, player: Player, thing: Thing) {
  if (thing.kind === 'cooking_fire') packed(adventure, thing);
  adventure.remove(thing);
  adventure.give(player, givesBack(thing));
}

export const placing: Feature = {
  // E has nothing else to do at a lantern or lamp, so it takes one along, without holding Q.
  use: { lantern: (adventure, player, lantern) => pack(adventure, player, lantern), spirit_lamp: (adventure, player, lamp) => pack(adventure, player, lamp) },
  /** { remove } takes back the plant or workbench with that number. */
  ask(adventure: Adventure, player, { remove }) {
    const thing = typeof remove === 'number' ? adventure.things.get(remove) : undefined;
    if (!thing || removeWord(thing) === null || isDown(adventure, player) || farToUse(thing, player) > USE_REACH + USE_SLACK || !adventure.land.reaches(player, thing)) return;
    if (thing.kind === 'planter') { takeBack(adventure, player, thing); return; }
    pack(adventure, player, thing);
  },
};
