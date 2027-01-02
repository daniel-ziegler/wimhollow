// How far people are with the old spirit on its stump. The quest itself is in stump-spirit.ts.
import type { Adventure } from '../adventure';
import { far } from '../numbers';
import { hasSpirit } from '../stump-spirit';
import type { Player } from '../world';

/** sent: the cook gave them a bowl of soup for it. done: they have brought it, and it trades with them. Saved, so never rename them. */
export type SpiritStage = 'sent' | 'done';
const noteOf = (adventure: Adventure, player: Player) => `stump-spirit:${adventure.key(player)}`;
export function spiritStage(adventure: Adventure, player: Player): SpiritStage | null { const at = adventure.recall(noteOf(adventure, player)); return at === 'sent' || at === 'done' ? at : null; }
export const setSpiritStage = (adventure: Adventure, player: Player, stage: SpiritStage) => { adventure.remember(noteOf(adventure, player), stage); };
/** Gives them the cook's soup for it, once. Whoever solves the riddle has it at once, however soon they run off, because Becca found somebody standing before the spirit without any. It is no item, so a full bag can't lose it. */
export function giveSoup(adventure: Adventure, player: Player) {
  if (!hasSpirit(adventure.land.map) || spiritStage(adventure, player) !== null) return;
  setSpiritStage(adventure, player, 'sent');
  adventure.news('stumpSpirit', { stage: 'sent', told: false, now: true }, player);
}

/** From how far away people can talk to it and buy from it, from the middle of its stump, in tiles, with some room for a message that comes late. */
export const SPIRIT_NEAR = 8;
export const isAtSpirit = (adventure: Adventure, player: Player) => adventure.thingsOf('stump_spirit').some(at => far(at, player) <= SPIRIT_NEAR);
/** Whether they are there and it trades with them. */
export const besideSpirit = (adventure: Adventure, player: Player) => spiritStage(adventure, player) === 'done' && isAtSpirit(adventure, player);
