// Whether somebody in a group takes the blows, and somebody heals. Camps and the first harder bosses go easier on a group without them.
import type { Adventure } from '../adventure';
import { STEP_MS } from '../config';
import { isMending, shieldSlot } from '../items';
import type { Player } from '../world';
import { wornBy } from './gear';

/** Once somebody has carried a shield or a weapon that heals friends for so long in a fight, in milliseconds, it counts as if it had been there from the start. So putting it away before the fight gains nothing, and taking it out for a moment costs nothing. */
const LATE = 15_000;
const among = (adventure: Adventure, people: Iterable<Player>): { shield: boolean; heals: boolean } => {
  let shield = false, heals = false;
  for (const p of people) { const worn = wornBy(adventure, p); shield ||= !!shieldSlot(worn); heals ||= isMending(worn.weapon); }
  return { shield, heals };
};
/** Counts from 0 to 2: one for a shield that somebody here carries in hand, and one for a weapon that heals friends. What lies in a bag doesn't count. */
export class Helpers {
  private shield = 0; private heals = 0; private count = 0;
  /** Between fights, and when somebody comes or goes: whoever is there now. */
  settle(adventure: Adventure, people: Iterable<Player>): number {
    const { shield, heals } = among(adventure, people);
    this.shield = this.heals = 0;
    return this.count = Number(shield) + Number(heals);
  }
  /** In each step of a fight. Changing gear in the middle of it never makes it easier, and makes it harder only after `LATE`. */
  during(adventure: Adventure, people: Iterable<Player>): number {
    if (this.count > 1) return this.count;
    const { shield, heals } = among(adventure, people);
    if (shield) this.shield += STEP_MS; if (heals) this.heals += STEP_MS;
    return this.count = Math.max(this.count, Number(this.shield >= LATE) + Number(this.heals >= LATE));
  }
}
