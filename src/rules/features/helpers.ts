// Whether somebody in a group takes the blows, and somebody heals. Camps and the first harder bosses go easier on a group without them.
import type { Adventure } from '../adventure';
import { isMending, shieldSlot } from '../items';
import type { Player } from '../world';
import { wornBy } from './gear';

/** 0 to 2: one for a shield that somebody here carries in hand, and one for a weapon that heals friends. What lies in a bag doesn't count. Ask only between fights, so that changing gear in the middle of one changes nothing. */
export function helpersIn(adventure: Adventure, people: Iterable<Player>): number {
  let shield = 0, heals = 0;
  for (const p of people) { const worn = wornBy(adventure, p); if (shieldSlot(worn)) shield = 1; if (isMending(worn.weapon)) heals = 1; }
  return shield + heals;
}
