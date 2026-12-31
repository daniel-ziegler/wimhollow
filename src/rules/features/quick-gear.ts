// Pages for trying things: one click in the bag puts a piece of gear on, also in a fight. Only for a world that runs in one page, a server never calls this.
import type { Adventure } from '../adventure';
import { changesWell, takesBoth, wearOf, type ItemId, type WearSlot, type Worn } from '../items';
import type { Player } from '../world';
import { growsFor, slotsOf } from './bag';
import { openTo } from '../slots';
import { NO_SLOT, wearAll, wornBy } from './gear';

/** What a weapon for both hands pushed out, and the last one for one hand. Both come back when there is room for them again. */
const before = new WeakMap<Player, { offhand: ItemId | null; weapon: ItemId | null }>();
/** fits: whether what comes off needs a free slot, as in the real game. The pages for fighting hand out more gear than a bag holds. */
function change(adventure: Adventure, player: Player, next: Worn, fits: boolean): boolean {
  const well = !fits || changesWell(adventure.bag(player), openTo(slotsOf(adventure, player), null), wornBy(adventure, player), next, growsFor(adventure, player));
  if (well) wearAll(adventure, player, next); else adventure.say(player, NO_SLOT);
  return well;
}
export const offAtOnce = (adventure: Adventure, player: Player, slot: WearSlot, fits = false) => change(adventure, player, { ...wornBy(adventure, player), [slot]: null }, fits);
export function wearAtOnce(adventure: Adventure, player: Player, item: ItemId, fits = false) {
  const slot = wearOf(item), worn = wornBy(adventure, player);
  if (!slot || !adventure.bag(player)[item]) return;
  const both = takesBoth(worn.weapon), had = both ? before.get(player) ?? { offhand: null, weapon: null } : { offhand: worn.offhand, weapon: worn.weapon }, next = { ...worn, [slot]: item };
  if (slot === 'weapon' && both && !takesBoth(item)) next.offhand = had.offhand;
  if (slot === 'offhand' && both) next.weapon = had.weapon;
  if (change(adventure, player, takesBoth(next.weapon) ? { ...next, offhand: null } : next, fits)) before.set(player, had);
}
