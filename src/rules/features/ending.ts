// What beating the Wartlock brings besides its drop: an outfit to choose for whoever has none, and the path to the mountain. The world goes on for everyone meanwhile.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { keepSafe } from './combat';
import type { Feature } from './feature';
import { isAtTop } from './levels';
import { isMistCleared } from './mist';
import { forgetOutfits, giveAll, hasAll, isChoosingOutfit, offerOutfit } from './outfits';

/** Nothing hurts someone while they choose, nor for this long after, in milliseconds. */
const SAFE = 2000;
/** Milliseconds after the first win until someone hears of the light that, on land without the ruined market, clears the mist on the mountain (`mist.ts`), and of the path there, so that they have read what they got. */
const PATH_AFTER = 7000;
/** Goes to `ending` for the land and to `map` for the small map: whether the path to the mountain is there. */
export type PathNews = { t: 'path'; open: boolean };
/** They have an outfit to choose. `late` is when they won before, and left without choosing. `all`: they are at the highest level, and every outfit is theirs. */
export type EndingNews = { t: 'won'; late: boolean; all?: true };

interface After { choosing: Set<Player>; /** When to tell them of the path. */ path: Map<Player, number>; /** Whom to look at again for the highest level, and when. */ looks: number; top: WeakSet<Player> }
const afters = new WeakMap<Adventure, After>();
const afterOf = (adventure: Adventure) => {
  let after = afters.get(adventure);
  if (!after) afters.set(adventure, after = { choosing: new Set(), path: new Map(), looks: 0, top: new WeakSet() });
  return after;
};
/** Set once they have won. Older saves have 'won' or 'seen' there. */
const note = (adventure: Adventure, player: Player) => `ending:${adventure.key(player)}`;
/** Lets them choose an outfit, if they still have to. */
function bring(adventure: Adventure, player: Player, late: boolean) {
  if (!isChoosingOutfit(adventure, player)) return;
  afterOf(adventure).choosing.add(player);
  adventure.news('ending', { t: 'won', late, ...(hasAll(adventure, player) && { all: true as const }) } satisfies EndingNews, player);
}

/** Someone beat the Wartlock. Outfits are there for everyone who has none, also if they won before there were any. */
export function finish(adventure: Adventure, player: Player) {
  if (!adventure.recall(note(adventure, player))) {
    adventure.remember(note(adventure, player), 'seen');
    if (adventure.land.map.mountain) afterOf(adventure).path.set(player, adventure.now + PATH_AFTER);
  }
  openPath(adventure);
  offerOutfit(adventure, player);
  bring(adventure, player, false);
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
  left(adventure, player) { const { choosing, path } = afterOf(adventure); choosing.delete(player); path.delete(player); },
  step(adventure) {
    const after = afterOf(adventure), { choosing, path, top } = after;
    if (adventure.gear && adventure.now >= after.looks) {
      after.looks = adventure.now + 1000;
      for (const player of adventure.players.values()) if (!top.has(player) && isAtTop(adventure, player)) { top.add(player); if (giveAll(adventure, player)) bring(adventure, player, false); }
    }
    for (const player of choosing) {
      keepSafe(adventure, player, SAFE);
      if (!isChoosingOutfit(adventure, player)) choosing.delete(player);
    }
    for (const [player, at] of path) if (adventure.now >= at && !choosing.has(player)) {
      path.delete(player);
      if (!adventure.land.map.market && !isMistCleared(adventure)) adventure.news('mist', { got: 'light' }, player);
    }
  },
};
