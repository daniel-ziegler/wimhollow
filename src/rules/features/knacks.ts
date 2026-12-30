// Picking a knack at each big jump of a profession, and swapping it later. What each does is where that work is done, such as chopping, farming and food. It also tells people their farming and gathering levels. The list is in rules/professions.ts.
import type { Adventure } from '../adventure';
import { isKnack, KNACKS, levelAt, SWAP, type KnackId } from '../professions';
import type { Player } from '../world';
import type { Feature } from './feature';
import { keepPicked, pickedBy, pointsOf, tellLearned } from './skills';

/** To each person: all that they have picked. */
export interface KnackNews { picked: KnackId[] }
const tell = (adventure: Adventure, player: Player) => adventure.news('knacks', { picked: pickedBy(adventure, player) }, player);

export const knacks: Feature = {
  gear: true,
  joined(adventure, player) { tell(adventure, player); tellLearned(adventure, player, 'farming'); tellLearned(adventure, player, 'gathering'); },
  /** { pick } with the id of a knack. The first at each level is free, and a swap costs something. */
  ask(adventure, player, { pick }) {
    if (!isKnack(pick)) return;
    const { craft, at } = KNACKS[pick], had = pickedBy(adventure, player), other = had.find(id => KNACKS[id].craft === craft && KNACKS[id].at === at);
    if (other === pick || levelAt(pointsOf(adventure, player, craft)) < at || (other && !adventure.take(player, SWAP))) return;
    keepPicked(adventure, player, [...had.filter(id => id !== other), pick]);
    tell(adventure, player);
  },
};
