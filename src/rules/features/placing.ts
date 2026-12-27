// Taking back what was planted or placed: a plant gives its seed, and a workbench goes back in the bag.
// Where a seed or workbench may go is in plants.ts and crafting.ts.
import type { Adventure } from '../adventure';
import { USE_REACH, USE_SLACK } from '../config';
import type { Items } from '../items';
import type { Thing } from '../things';
import { isDown } from './combat';
import type { Feature } from './feature';
import { planterWord, takeBack } from './farming';
import { HARVEST, READY } from './plants';

/** The word for taking it back, or null for anything that stays. */
export const removeWord = (thing: Thing): string | null => { const { kind } = thing; return kind === 'planter' ? planterWord(thing) : kind === 'gem_plant' ? 'Dig up' : kind === 'workbench' || (kind === 'canoe' && thing.state.afloat && !thing.state.ridden) ? 'Pack up' : null; };

/** What someone gets for it. Fruit that hangs on a plant isn't lost. */
const givesBack = ({ kind, state }: Thing): Items =>
  kind === 'workbench' ? { workbench: 1 } : kind === 'canoe' ? { canoe: 1 } : { gem_seed: 1, ...(Number(state.stage) >= READY && { glow_gem: HARVEST.gems }) };

export const placing: Feature = {
  /** { remove } takes back the plant or workbench with that number. */
  ask(adventure: Adventure, player, { remove }) {
    const thing = typeof remove === 'number' ? adventure.things.get(remove) : undefined;
    if (!thing || removeWord(thing) === null || isDown(adventure, player) || Math.hypot(thing.x - player.x, thing.z - player.z) > USE_REACH + USE_SLACK) return;
    if (thing.kind === 'planter') { takeBack(adventure, player, thing); return; }
    adventure.remove(thing);
    adventure.give(player, givesBack(thing));
  },
};
