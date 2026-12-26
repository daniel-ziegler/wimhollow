// The ending: whoever helped to beat the Wartlock chooses an outfit if they have none, and the first time a screen then says that they won. The world goes on for everyone meanwhile.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { keepSafe } from './combat';
import type { Feature } from './feature';
import { forgetOutfits, isChoosingOutfit, offerOutfit } from './outfits';

/** Nothing hurts someone while they choose or look at it, nor for this long after, in milliseconds. */
const SAFE = 2000;
/** Goes to `ending` for the land and to `map` for the small map: whether the path to the mountain is there. */
export type PathNews = { t: 'path'; open: boolean };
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
  openPath(adventure);
  offerOutfit(adventure, player);
  bring(adventure, player, again);
}
/** Saved for the whole world once anyone has beaten it. */
const PATH = 'mountain-path';
function showPath(adventure: Adventure, player?: Player) {
  const news: PathNews = { t: 'path', open: isPathOpen(adventure) };
  adventure.news('ending', news, player); adventure.news('map', news, player);
}
/** Whether the way to the mountain is there. */
export const isPathOpen = (adventure: Adventure) => adventure.recall(PATH) === 'open';
function openPath(adventure: Adventure) {
  if (!adventure.land.map.mountain || isPathOpen(adventure)) return;
  adventure.remember(PATH, 'open');
  showPath(adventure);
}
/** Whether they have ever beaten it. The spark is from a time before the ending. */
export const hasWon = (adventure: Adventure, player: Player) => Boolean(adventure.recall(note(adventure, player))) || (adventure.bag(player).spark ?? 0) > 0;
/** For trying it out: their next win counts as the first, and they have no outfit. */
export const forgetEnding = (adventure: Adventure, player: Player) => { adventure.remember(note(adventure, player), null); forgetOutfits(adventure, player); };

export const ending: Feature = {
  joined(adventure, player) {
    // Some won before there was a path.
    if (hasWon(adventure, player)) openPath(adventure);
    showPath(adventure, player);
    bring(adventure, player, true);
  },
  left(adventure, player) { readers(adventure).delete(player); },
  step(adventure) {
    for (const player of readers(adventure)) {
      keepSafe(adventure, player, SAFE);
      if (!isDue(adventure, player) && !isChoosingOutfit(adventure, player)) readers(adventure).delete(player);
    }
  },
  ask(adventure, player, { seen }) {
    if (seen !== true || !isDue(adventure, player)) return;
    adventure.remember(note(adventure, player), 'seen');
    if (adventure.land.map.mountain) adventure.say(player, 'A path has appeared by the waterfall. It leads to a mountain.');
  },
};
