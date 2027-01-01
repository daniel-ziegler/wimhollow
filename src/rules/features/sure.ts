// How many trees and rocks somebody has had without each of the small finds that tools take (rules/sure.ts). It is saved, so nobody begins again after a break.
import type { Adventure, Note } from '../adventure';
import { BY_MATERIAL } from '../builds';
import type { Wood } from '../chopping';
import type { ItemId } from '../items';
import type { Ore } from '../mining';
import { CERTAIN, CERTAIN_IDS, type CertainId } from '../sure';
import type { Player } from '../world';

/** Saved with a world, so never rename it. */
const noteOf = (adventure: Adventure, player: Player) => `sure:${adventure.key(player)}`;
type Tries = { [I in CertainId]?: number };
const triesOf = (adventure: Adventure, player: Player) => (adventure.recall(noteOf(adventure, player)) as Tries | undefined) ?? {};
const keep = (adventure: Adventure, player: Player, tries: Tries) => adventure.remember(noteOf(adventure, player), tries as Note);

/** Luck brought it, so counting begins again. */
export function hadLuck(adventure: Adventure, player: Player, item: ItemId) {
  const id = CERTAIN_IDS.find(id => id === item), tries = triesOf(adventure, player);
  if (id && tries[id]) keep(adventure, player, { ...tries, [id]: 0 });
}
/** One more is gathered: what it has for certain, or null. room: false when something else came out of it already. Then it waits for the next one. counts: less than 1 for what hides less, such as small boulders. */
export function comesDue(adventure: Adventure, player: Player, of: Wood | Ore, room = true, counts = 1): CertainId | null {
  const id = CERTAIN_IDS.find(id => (CERTAIN[id].of as readonly string[]).includes(of));
  // The trial of builds counts for itself (features/builds.ts).
  if (!id || BY_MATERIAL.has(adventure)) return null;
  const tries = triesOf(adventure, player), now = (tries[id] ?? 0) + counts, due = room && now >= CERTAIN[id].after - 0.001;
  keep(adventure, player, { ...tries, [id]: due ? 0 : now });
  return due ? id : null;
}
