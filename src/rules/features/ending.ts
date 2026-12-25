// The ending: whoever helped to beat the Wartlock for the first time gets a screen that says so. The world goes on for everyone meanwhile.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { keepSafe } from './combat';
import type { Feature } from './feature';

/** Nothing hurts someone while they look at it, nor for this long after, in milliseconds. */
const SAFE = 2000;
export type EndingNews = { t: 'won'; /** They won before, and left without closing it. */ late: boolean };

/** Who has won and not gone on yet. */
const reading = new WeakMap<Adventure, Set<Player>>();
const readers = (adventure: Adventure) => {
  let all = reading.get(adventure);
  if (!all) reading.set(adventure, all = new Set());
  return all;
};
/** 'won' until they have closed the screen, and then 'seen'. */
const note = (adventure: Adventure, player: Player) => `ending:${adventure.key(player)}`;
function bring(adventure: Adventure, player: Player, late: boolean) {
  readers(adventure).add(player);
  adventure.news('ending', { t: 'won', late } satisfies EndingNews, player);
}

/** Someone beat the Wartlock. Only the first time brings the screen, unless `again`. */
export function finish(adventure: Adventure, player: Player, again = false) {
  if (adventure.recall(note(adventure, player)) === 'seen' && !again) return;
  adventure.remember(note(adventure, player), 'won');
  bring(adventure, player, again);
}
/** Whether they have ever beaten it. The spark is from a time before the ending. */
export const hasWon = (adventure: Adventure, player: Player) => Boolean(adventure.recall(note(adventure, player))) || (adventure.bag(player).spark ?? 0) > 0;
/** For trying it out: their next win counts as the first. */
export const forgetEnding = (adventure: Adventure, player: Player) => { adventure.remember(note(adventure, player), null); };

export const ending: Feature = {
  joined(adventure, player) { if (adventure.recall(note(adventure, player)) === 'won') bring(adventure, player, true); },
  left(adventure, player) { readers(adventure).delete(player); },
  step(adventure) { for (const player of readers(adventure)) keepSafe(adventure, player, SAFE); },
  ask(adventure, player, { seen }) { if (seen === true && readers(adventure).delete(player)) adventure.remember(note(adventure, player), 'seen'); },
};
