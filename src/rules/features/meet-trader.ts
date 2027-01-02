// Who still has to meet Ondalo, the trader at the end of the river, for the goals and Wim. Its gift, the moon piece, is what the story goes on with (market.ts), so nobody should walk past it.
import type { Adventure } from '../adventure';
import { CAVES, gotNote, isEachOwn } from '../cave';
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

/** Set once they were with it and had a canoe, however they came: on foot, or by the waystone. Older saves have it for some who had only beaten the Wartlock. */
const cameNote = (adventure: Adventure, player: Player) => `trader:came:${adventure.key(player)}`;
/** Set once they carried a canoe of any kind, because it leaves the bag as it goes on the river. */
const hadNote = (adventure: Adventure, player: Player) => `canoe:had:${adventure.key(player)}`;
const isFromCave = (adventure: Adventure) => isEachOwn(adventure) && CAVES.some(c => c.gives?.canoe);
function hasHadCanoe(adventure: Adventure, player: Player): boolean {
  if (hasRidden(adventure, player) || adventure.recall(hadNote(adventure, player)) === true || CAVES.some(c => c.gives?.canoe && adventure.recall(gotNote(adventure, player, c.board)) === true)) return true;
  if (!adventure.bag(player).canoe) return false;
  adventure.remember(hadNote(adventure, player), true);
  return true;
}
/** Whether Ondalo talks to them at all: only once they have got a canoe, because Becca wants nobody to talk to it or trade with it sooner, however they got there. Older land has no cave that gives one, and there whoever had its gift after the Wartlock goes on. */
export const isTraderOpen = (adventure: Adventure, player: Player): boolean => hasHadCanoe(adventure, player) || (!isFromCave(adventure) && marketStage(adventure, player) !== null && hasWon(adventure, player));
/** Whether the story has brought them to Ondalo: they rode down the river, or came to it in another way with a canoe of theirs. */
function hasCome(adventure: Adventure, player: Player): boolean {
  if (hasRidden(adventure, player)) return true;
  if (!hasHadCanoe(adventure, player)) return false;
  if (adventure.recall(cameNote(adventure, player)) === true) return true;
  const [stands] = adventure.thingsOf('trader');
  if (!stands || isRiding(adventure, player) || !isAroundTrader(adventure.land.map, stands, player)) return false;
  adventure.remember(cameNote(adventure, player), true);
  return true;
}
/** Whether the story is as far as the ruined market for them. Some had the moon piece from Ondalo before that, or walked in through a door that friends had opened. They keep what they have, and it goes on from there once they have come that far. */
export function isMarketDue(adventure: Adventure, player: Player): boolean {
  if (hasCome(adventure, player)) return true;
  const stage = marketStage(adventure, player);
  return stage !== null && hasWon(adventure, player) && (!isFromCave(adventure) || (stage === 'seen' && hasHadCanoe(adventure, player)));
}
/** Whether they are to talk to Ondalo now: from when the story has brought them there until they have its gift. */
export function isForTrader(adventure: Adventure, player: Player): boolean {
  return adventure.thingsOf('trader').length > 0 && Boolean(adventure.land.map.market) && marketStage(adventure, player) === null && !isRiding(adventure, player) && hasCome(adventure, player);
}
