// Which fight the Tollstorm and the Wartlock have in a world. Tobias decided that this goes by how the world was set up, not by how many people are there.
import { CROWD } from '../toad';
import { FIERCE, useFierce } from './bellwether';

/** Whether it goes by the world yet. Until this is true, every world has the easier fights, and only the combat lab the harder ones. */
export const BY_WORLD = { on: false };
/** solo: in a world of one's own. Those have the easier fights, and every other world the harder ones, which need two people and rather three.
 * A server can run several worlds in one process, and a page draws with the same numbers, so this comes first wherever something reaches the rules. */
export function bossesFor(solo: boolean) {
  const hard = BY_WORLD.on && !solo;
  CROWD.on = hard;
  if (FIERCE.on !== hard) useFierce(hard);
}
