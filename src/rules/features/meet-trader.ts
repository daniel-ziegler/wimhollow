// Who still has to meet Ondalo, the trader at the end of the river, for the goals and Wim. Its gift, the moon piece, is what the story goes on with (market.ts), so nobody should walk past it.
import type { Adventure } from '../adventure';
import type { WorldMap } from '../map';
import { onTraderBeach } from '../trader-beach';
import type { Player } from '../world';
import { hasRidden, isRiding } from './canoe';
import { hasWon } from './ending';
import { marketStage } from './market';

/** This close to Ondalo people are still with it, in tiles, also on land without a gate at its beach. */
const AROUND = 16;
/** Whether someone is still around Ondalo, who stands at `at`: anywhere on its beach, or close by. */
export const isAroundTrader = (map: Pick<WorldMap, 'beachGate'>, at: { x: number; z: number }, { x, z }: { x: number; z: number }) => (map.beachGate === true && onTraderBeach(x, z)) || Math.hypot(at.x - x, at.z - z) < AROUND;

/** Set once somebody who had beaten the Wartlock was there, however they came: on foot, or by the waystone. */
const cameNote = (adventure: Adventure, player: Player) => `trader:came:${adventure.key(player)}`;
/** Whether they are to talk to Ondalo now: once they rode down the river or came to the beach in another way, until they have its gift. Whoever looks in before the story leads there has the goal only while they are there. */
export function isForTrader(adventure: Adventure, player: Player): boolean {
  const [stands] = adventure.thingsOf('trader');
  if (!stands || !adventure.land.map.market || marketStage(adventure, player) !== null || isRiding(adventure, player)) return false;
  if (hasRidden(adventure, player) || adventure.recall(cameNote(adventure, player)) === true) return true;
  if (!isAroundTrader(adventure.land.map, stands, player)) return false;
  if (hasWon(adventure, player)) adventure.remember(cameNote(adventure, player), true);
  return true;
}
