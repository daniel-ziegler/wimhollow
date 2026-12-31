// Which fight the Tollstorm and the Seamantis have in a world. Tobias decided that this goes by how the world was set up, not by how many people are there.
import { FIERCE, useFierce } from './bellwether';
import { LARGE } from './seamantis';

/** solo: in a world of one's own. Those have the easier fights, and every other world the harder ones. The Tollstorm's needs two people and rather three, and the Seamantis's is still made for a first boss.
 * A server can run several worlds in one process, and a page draws with the same numbers, so this comes first wherever something reaches the rules. */
export function bossesFor(solo: boolean) {
  if (FIERCE.on === solo) useFierce(!solo);
  LARGE.on = LARGE.chases = LARGE.darts = !solo;
}
