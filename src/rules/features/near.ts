// What the patches of someone give to everyone near them (`near` in patchwork.ts). Only on trial so far, see patch-ladders.ts: without that no patch has it, and this costs nothing.
import type { Adventure } from '../adventure';
import { far } from '../numbers';
import { LADDER, NEAR } from '../patch-ladders';
import type { Near } from '../patchwork';
import type { Player } from '../world';
import { buildOf } from './build';
import { isDown } from './combat';
import { BRIGHTER } from './glow';

/** The most that anybody near them gives, themselves too. Two people with the same patch don't add up. */
export function givenNear(adventure: Adventure, player: Player, what: keyof Near): number {
  let most = 0;
  if (LADDER.on && adventure.gear) for (const by of adventure.players.values()) if (far(by, player) <= NEAR.tiles && !isDown(adventure, by)) most = Math.max(most, buildOf(adventure, by).near[what] ?? 0);
  return most;
}
BRIGHTER.push((adventure, player) => givenNear(adventure, player, 'stronger'));
