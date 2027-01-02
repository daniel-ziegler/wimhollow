// Taking back what was planted or placed: a plant gives its seed, and a workbench, an empty storage chest or a fire that nobody cooks at goes back in the bag.
// Where each may go is in plants.ts, crafting.ts and building-plan.ts.
import type { Adventure } from '../adventure';
import { USE_REACH, USE_SLACK } from '../config';
import { listItems, type ItemId, type Items } from '../items';
import { farToUse, type Thing } from '../things';
import type { Player } from '../world';
import { isDown } from './combat';
import { inCombat, NOT_BUILDING } from './in-combat';
import { packed } from './cooking';
import type { Feature } from './feature';
import { planterWord, takeBack } from './farming';
import { ROW_IDS } from '../planters';
import { HARVEST, READY } from './plants';
import { fitting } from './bag';
import { stored } from './storage';

/**
 * What people rotate before they put it down, and by how many eighths of a turn each time. A workbench and a chest are round to walk around, so it is only for looks, and their kinds keep it as `turn`, in quarter turns.
 * Rows of planters lie on the squares of the grid, so they only turn by 90 degrees (`rowSpot` in farming.ts). Single planters, plots and lamps look the same from each side, and the cooking station has one way to stand (station.ts).
 */
export const ROTATES: { readonly [I in ItemId]?: number } = { workbench: 1, storage_chest: 1, ...Object.fromEntries(ROW_IDS.map(item => [item, 2])) };

/** What people put up with these is building, so nobody does it while they fight. */
export const BUILDS: ReadonlySet<ItemId> = new Set<ItemId>(['workbench', 'cooking_fire', 'lantern', 'spirit_lamp', 'storage_chest', 'planter', 'garden_plot', 'rain_chain', ...ROW_IDS]);

/** The word for taking it back, or null for anything that stays. */
export const removeWord = (thing: Thing): string | null => { const { kind } = thing; return kind === 'planter' ? planterWord(thing) : kind === 'rain_chain' ? 'Take down' : kind === 'gem_plant' ? 'Dig up' : kind === 'workbench' || kind === 'lantern' || kind === 'spirit_lamp' || (kind === 'cooking_fire' && !thing.state.mix) || (kind === 'storage_chest' && !stored(thing)) || (kind === 'canoe' && thing.state.afloat && !thing.state.ridden) ? 'Pack up' : null; };

/** What someone gets for it. Fruit that hangs on a plant isn't lost. */
const givesBack = ({ kind, state }: Thing): Items =>
  kind === 'workbench' || kind === 'lantern' || kind === 'spirit_lamp' || kind === 'storage_chest' || kind === 'cooking_fire' || kind === 'rain_chain' ? { [kind]: 1 } : kind === 'canoe' ? { canoe: 1 } : { gem_seed: 1, ...(Number(state.stage) >= READY && { glow_gem: HARVEST.gems }) };

function pack(adventure: Adventure, player: Player, thing: Thing) {
  if (thing.kind !== 'canoe' && inCombat(adventure, player)) { adventure.say(player, `${NOT_BUILDING}.`); return; }
  const back = givesBack(thing);
  // With a full inventory it fell on the ground beside them, and they thought that it was gone. So it stays where it is. A plant only gives its seed back.
  const fits = fitting(adventure, player, back);
  if (!back.gem_seed && listItems(back).some(([item, count]) => fits[item] !== count)) { adventure.say(player, 'Your inventory is full. Make room first, then take this with you.'); return; }
  if (thing.kind === 'cooking_fire') packed(adventure, thing);
  adventure.remove(thing);
  adventure.give(player, back);
}

export const placing: Feature = {
  // E has nothing else to do at a lantern or lamp, so it takes one along, without holding Q.
  use: { lantern: (adventure, player, lantern) => pack(adventure, player, lantern), spirit_lamp: (adventure, player, lamp) => pack(adventure, player, lamp) },
  /** { remove } takes back the plant or workbench with that number. */
  ask(adventure: Adventure, player, { remove }) {
    const thing = typeof remove === 'number' ? adventure.things.get(remove) : undefined;
    if (!thing || removeWord(thing) === null || isDown(adventure, player) || farToUse(thing, player) > USE_REACH + USE_SLACK || !adventure.land.reaches(player, thing)) return;
    if (thing.kind === 'planter') { if (inCombat(adventure, player)) adventure.say(player, `${NOT_BUILDING}.`); else takeBack(adventure, player, thing); return; }
    pack(adventure, player, thing);
  },
};
