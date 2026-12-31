// Which fight the Tollstorm has in a world. Tobias decided that this goes by how the world was set up, not by how many people are there.
import { FIERCE, useFierce } from './bellwether';

/** solo: in a world of one's own. Those have the easier fight, and every other world the harder one, which needs two people and rather three.
 * A server can run several worlds in one process, and a page draws with the same numbers, so this comes first wherever something reaches the rules. */
export function bossesFor(solo: boolean) { if (FIERCE.on === solo) useFierce(!solo); }
