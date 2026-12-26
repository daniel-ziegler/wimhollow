// The ending: whoever helped to beat the Wartlock chooses an outfit if they have none, and the first time a screen then says that they won. The world goes on for everyone meanwhile.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { keepSafe } from './combat';
import type { Feature } from './feature';
import { forgetOutfits, isChoosingOutfit, offerOutfit } from './outfits';

/** Nothing hurts someone while they choose or look at it, nor for this long after, in milliseconds. */
const SAFE = 2000;
export type EndingNews = { t: 'won'; /** They won before, and left without closing it. */ late: boolean; /** They choose an outfit first. */ outfit: boolean; /** The screen that says they won comes too. */ ending: boolean };

/** Who has won and not chosen or gone on yet. */
const reading = new WeakMap<Adventure, Set<Player>>();
const readers = (adventure: Adventure) => {
  let all = reading.get(adventure);
  if (!all) reading.set(adventure, all = new Set());
  return all;
};
/** 'won' until they have closed the screen, and then 'seen'. */
const note = (adventure: Adventure, player: Player) => `ending:${adventure.key(player)}`;
const isDue = (adventure: Adventure, player: Player) => adventure.recall(note(adventure, player)) === 'won';
/** Brings whatever still waits for them, if anything does. */
function bring(adventure: Adventure, player: Player, late: boolean) {
  const outfit = isChoosingOutfit(adventure, player), ending = isDue(adventure, player);
  if (!outfit && !ending) return;
  readers(adventure).add(player);
  adventure.news('ending', { t: 'won', late, outfit, ending } satisfies EndingNews, player);
}

/** Someone beat the Wartlock. Only the first time brings the screen, unless `again`. Outfits are there for everyone who has none, also if they won before there were any. */
export function finish(adventure: Adventure, player: Player, again = false) {
  if (adventure.recall(note(adventure, player)) !== 'seen' || again) adventure.remember(note(adventure, player), 'won');
  offerOutfit(adventure, player);
  bring(adventure, player, again);
}
/** Whether they have ever beaten it. The spark is from a time before the ending. */
export const hasWon = (adventure: Adventure, player: Player) => Boolean(adventure.recall(note(adventure, player))) || (adventure.bag(player).spark ?? 0) > 0;
/** For trying it out: their next win counts as the first, and they have no outfit. */
export const forgetEnding = (adventure: Adventure, player: Player) => { adventure.remember(note(adventure, player), null); forgetOutfits(adventure, player); };

export const ending: Feature = {
  joined(adventure, player) { bring(adventure, player, true); },
  left(adventure, player) { readers(adventure).delete(player); },
  step(adventure) {
    for (const player of readers(adventure)) {
      keepSafe(adventure, player, SAFE);
      if (!isDue(adventure, player) && !isChoosingOutfit(adventure, player)) readers(adventure).delete(player);
    }
  },
  ask(adventure, player, { seen }) { if (seen === true && isDue(adventure, player)) adventure.remember(note(adventure, player), 'seen'); },
};
