// Who still has to meet Ondalo, the trader at the end of the river, for the goals and Wim. Its gift, the moon piece, is what the story goes on with (market.ts), so nobody should walk past it.
import type { Adventure } from '../adventure';
import { CAVES, isEachOwn } from '../cave';
import type { WorldMap } from '../map';
import { onTraderBeach } from '../trader-beach';
import type { Player } from '../world';
import { hasRidden, isRiding } from './canoe';
import { hasWon } from './ending';
import { marketStage } from './market';

/** This close to Ondalo people are still with it, in tiles, also on land without a gate at its beach. */
const AROUND = 16;
/** Whether someone is still around Ondalo, who stands at `at`: anywhere on its beach, or close by. */
export const isAroundTrader = (map: WorldMap, at: { x: number; z: number }, { x, z }: { x: number; z: number }) => (map.beachGate === true && onTraderBeach(x, z, map)) || Math.hypot(at.x - x, at.z - z) < AROUND;

/** Set once somebody who had beaten the Wartlock was there, however they came: on foot, or by the waystone. */
const cameNote = (adventure: Adventure, player: Player) => `trader:came:${adventure.key(player)}`;
/** Whether the story has brought them to Ondalo: they rode down the river, or were with it in another way after they had beaten the Wartlock. Whoever gets there sooner, such as through an open gate, can trade but hears nothing of the story, because Becca wants the Wartlock and the canoe to come first. */
function hasCome(adventure: Adventure, player: Player): boolean {
  if (hasRidden(adventure, player) || adventure.recall(cameNote(adventure, player)) === true) return true;
  const [stands] = adventure.thingsOf('trader');
  if (!stands || isRiding(adventure, player) || !hasWon(adventure, player) || !isAroundTrader(adventure.land.map, stands, player)) return false;
  adventure.remember(cameNote(adventure, player), true);
  return true;
}
/** Whether the story is as far as the ruined market for them. Some had the moon piece from Ondalo before that, or walked in through a door that friends had opened. They keep what they have, and it goes on from there once they have come that far. Whoever got the piece in the right order before this was kept goes on as well: where a cave gives the canoe, the way with it comes first. */
export function isMarketDue(adventure: Adventure, player: Player): boolean {
  if (hasCome(adventure, player)) return true;
  const stage = marketStage(adventure, player);
  return stage !== null && hasWon(adventure, player) && (stage === 'seen' || !(isEachOwn(adventure) && CAVES.some(c => c.gives?.canoe)));
}
/** Whether they are to talk to Ondalo now: from when the story has brought them there until they have its gift. */
export function isForTrader(adventure: Adventure, player: Player): boolean {
  return adventure.thingsOf('trader').length > 0 && Boolean(adventure.land.map.market) && marketStage(adventure, player) === null && !isRiding(adventure, player) && hasCome(adventure, player);
}
