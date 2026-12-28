// What a friend's weapon with a Helping Hand gives for a few seconds: protection, strength or speed. Which weapon gives what, and how much, is in rules/helping.ts. helping.ts and bow.ts give it. combat.ts asks for protection, and helping.ts puts strength and speed on the main hand. It is never saved.
import type { Adventure } from '../adventure';
import { aidBy, type AidId } from '../helping';
import type { ItemId } from '../items';
import type { Player } from '../world';

interface Aid { much: number; until: number }
const all = new WeakMap<Player, Partial<Record<AidId, Aid>>>();
/** What part they have of it just now, 0 without. */
export const aidOf = (adventure: Adventure, player: Player, id: AidId): number => { const had = all.get(player)?.[id]; return had && had.until > adventure.now ? had.much : 0; };
/** item: the weapon it comes from. Two of the same don't add up: the stronger one counts. */
export function giveAid(adventure: Adventure, to: Player, item: ItemId, id: AidId, part = 1, longer = 1) {
  const by = aidBy(item, id), much = by.much * part, had = aidOf(adventure, to, id), ms = Math.round(by.lasts * longer);
  if (much < had) return;
  all.set(to, { ...all.get(to), [id]: { much, until: adventure.now + ms } });
  adventure.news('healing', { aid: to.id, kind: id, ms });
}
export const endAids = (player: Player) => { all.delete(player); };
