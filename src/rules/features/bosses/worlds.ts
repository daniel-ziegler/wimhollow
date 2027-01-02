// Which fight the Tollstorm, the Wartlock and the Seamantis have in a world. Tobias decided that this goes by how the world was set up, not by how many people are there. The Wartlock is the exception: whoever fights it alone has the easier fight in every world, because Becca found the harder one far too hard alone (`CROWD.from`). Within the harder ones, how hard their blows are goes by the group (`LACKS` in alike.ts).
import { CROWD } from '../toad';
import { FIERCE, useFierce } from './bellwether';
import { LARGE } from './seamantis';

/** solo: in a world of one's own. Those have the easier fights, and every other world the harder ones. The Tollstorm's and the Wartlock's need two people and rather three, and the Seamantis's is still made for a first boss.
 * A server can run several worlds in one process, and a page draws with the same numbers, so this comes first wherever something reaches the rules. */
export function bossesFor(solo: boolean) {
  CROWD.on = LARGE.on = LARGE.chases = LARGE.darts = !solo;
  if (FIERCE.on === solo) useFierce(!solo);
}
