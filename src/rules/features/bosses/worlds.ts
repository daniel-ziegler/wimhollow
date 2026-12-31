// Which fight the Tollstorm and the Wartlock have in a world. Tobias decided that this goes by how the world was set up, not by how many people are there.
import { useCompany } from '../kinds/dread';
import { CROWD } from '../toad';
import { FIERCE, useFierce } from './bellwether';

/** Whether the Wartlock goes by the world yet. Until this is true, it has the easier fight in every world, and the harder one only in the combat lab. The Tollstorm goes by it already, since PR 1365. */
export const BY_WORLD = { on: false };
/** solo: in a world of one's own. Those have the easier fights, and every other world the harder ones, which need two people and rather three.
 * A server can run several worlds in one process, and a page draws with the same numbers, so this comes first wherever something reaches the rules. */
export function bossesFor(solo: boolean) {
  CROWD.on = BY_WORLD.on && !solo;
  if (FIERCE.on === solo) useFierce(!solo);
  useCompany(!solo);
}
