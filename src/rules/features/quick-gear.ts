// Pages for trying things: one click in the bag puts a piece of gear on, also in a fight. Only for a world that runs in one page, a server never calls this.
import type { Adventure } from '../adventure';
import { itemInfo, takesBoth, type ItemId, type WearSlot } from '../items';
import type { Player } from '../world';
import { wearAll, wornBy } from './gear';

/** What a weapon for both hands pushed out, and the last one for one hand. Both come back when there is room for them again. */
const before = new WeakMap<Player, { offhand: ItemId | null; weapon: ItemId | null }>();
export const offAtOnce = (adventure: Adventure, player: Player, slot: WearSlot) => wearAll(adventure, player, { ...wornBy(adventure, player), [slot]: null });
export function wearAtOnce(adventure: Adventure, player: Player, item: ItemId) {
  const slot = itemInfo(item).wear, worn = wornBy(adventure, player);
  if (!slot || !adventure.bag(player)[item]) return;
  const both = takesBoth(worn.weapon), had = both ? before.get(player) ?? { offhand: null, weapon: null } : { offhand: worn.offhand, weapon: worn.weapon }, next = { ...worn, [slot]: item };
  before.set(player, had);
  if (slot === 'weapon' && both && !takesBoth(item)) next.offhand = had.offhand;
  if (slot === 'offhand' && both) next.weapon = had.weapon;
  wearAll(adventure, player, next);
}
