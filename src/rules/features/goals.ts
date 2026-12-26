// The three goals on the ruin's tablet, which stay on the screen of whoever has read it.
// The browser sees for itself whether the puzzles are solved and whether you have a weapon. See client/ui/features/goals.ts.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { hasWon } from './ending';
import type { Feature } from './feature';
import { guideStep, type GuideStep } from './guide-steps';
import { AT_TABLET, fromRuin, ruinOf } from './ruin';

export type GoalsNews = { /** Whether they have read the tablet. */ read: boolean; /** Whether they have beaten the Wartlock. */ won: boolean; /** What the group is learning on the first trail, until all of it is done. */ guide?: GuideStep };

/** From how far away the tablet can be read, in tiles, with some room for a message that comes late. */
const NEAR = 16;
const note = (adventure: Adventure, player: Player) => `goals:${adventure.key(player)}`;
/** Notes that they have read the tablet, so that the goals are theirs. */
export const giveGoals = (adventure: Adventure, player: Player) => adventure.remember(note(adventure, player), true);
/** What each of them heard last. */
const heard = new WeakMap<Player, string>();

export const goals: Feature = {
  joined(_, player) { heard.delete(player); },
  // Looks at what is saved, so that it also hears when that is cleared.
  step(adventure) {
    const step = guideStep(adventure);
    for (const player of adventure.players.values()) {
      const news: GoalsNews = { read: adventure.recall(note(adventure, player)) === true, won: hasWon(adventure, player), ...(step && step !== 'done' && { guide: step }) }, text = `${news.read} ${news.won} ${step}`;
      if (heard.get(player) === text) continue;
      heard.set(player, text);
      adventure.news('goals', news, player);
    }
  },
  /** { read: true }: they opened the tablet. */
  ask(adventure, player, { read }) {
    const ruin = ruinOf(adventure.things.values()), at = ruin && fromRuin(ruin, AT_TABLET.x, AT_TABLET.z);
    if (read !== true || !at || Math.hypot(player.x - at.x, player.z - at.z) > NEAR || adventure.recall(note(adventure, player)) === true) return;
    giveGoals(adventure, player);
  },
};
