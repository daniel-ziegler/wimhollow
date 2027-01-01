// The goals, which stay on the screen. Without gear they come once you have talked to Wim or read the ruin's tablet.
// The browser sees for itself whether the puzzles are solved and whether you have a weapon. See client/ui/features/goals.ts.
import type { Adventure, Note } from '../adventure';
import type { Player } from '../world';
import { campNews, type CampNews } from './camp-hunt';
import { isForRiver } from './canoe';
import { hasWon } from './ending';
import { farmStep, type FarmStep } from './farm-steps';
import type { Feature } from './feature';
import { ownStep, waitsFor, type GuideStep, type Waits } from './guide-steps';
import { goalsNote, hasGoals } from './has-goals';
import { isForTrader } from './meet-trader';
import { lateNews, type LateNews } from './late';
import { AT_TABLET, fromRuin, ruinOf } from './ruin';
import { rareNews, type RareNews } from './rare-hunt';
import { hasStorm } from './tower';

export type GoalsNews = { /** Whether they have read the tablet. */ read: boolean; /** Whether they have beaten the Wartlock. */ won: boolean; /** Whether they have beaten the Tollstorm. */ storm?: true; /** What waits behind the storm doors, once they are open. */ late?: LateNews; /** The rare enemy to hunt now, for whoever is close to the last level. */ rare?: RareNews; /** The enemy camp to clear next, from level 5 on. */ camp?: CampNews; /** Whether they got a canoe from an old cave and haven't ridden it down the river. */ river?: true; /** Whether they are at the end of the river, or were there, and haven't had their first talk with Ondalo. */ trader?: true; /** What they are learning on the first trail, until all of it is done. */ guide?: GuideStep; /** Whom they wait for at the Seamantis. */ waits?: Waits; /** Somebody has put a workbench down, even if it is packed up again. */ bench: boolean; /** What to try next in farming and cooking, once the first trail is behind them. */ farm?: FarmStep | 'done'; };

/** Until the rules have said anything. */
export const NOTHING_TOLD: GoalsNews = { read: false, won: false, bench: false };

/** From how far away the tablet can be read, in tiles, with some room for a message that comes late. */
const NEAR = 16;
/** Notes that they have read the tablet, so that the goals are theirs. */
export const giveGoals = (adventure: Adventure, player: Player) => adventure.remember(goalsNote(adventure, player), true);
/** Set once a workbench stood in the world. */
const BENCH = 'goals-bench';
/** What each of them heard last. */
const heard = new WeakMap<Player, string>();

export const goals: Feature = {
  joined(_, player) { heard.delete(player); },
  // Looks at what is saved, so that it also hears when that is cleared.
  step(adventure) {
    if (!adventure.recall(BENCH) && adventure.thingsOf('workbench').length) adventure.remember(BENCH, true);
    const bench = adventure.recall(BENCH) === true;
    for (const player of adventure.players.values()) {
      const step = ownStep(adventure, player), waits = waitsFor(adventure, player), farm = farmStep(adventure, player), storm = hasStorm(adventure, player), trader = isForTrader(adventure, player), late = storm ? lateNews(adventure, player) : null, rare = storm ? rareNews(adventure, player) : null, camp = campNews(adventure, player);
      const news: GoalsNews = { read: hasGoals(adventure, player), won: hasWon(adventure, player), ...(storm && { storm }), ...(late && { late }), ...(rare && { rare }), ...(camp && { camp }), bench, ...(step && step !== 'done' && { guide: step }), ...(waits && { waits }), ...(farm && { farm }), ...(isForRiver(adventure, player) && { river: true as const }), ...(trader && { trader }) }, text = JSON.stringify(news);
      if (heard.get(player) === text) continue;
      heard.set(player, text);
      adventure.news('goals', news as unknown as Note, player);
    }
  },
  /** { read: true }: they opened the tablet. */
  ask(adventure, player, { read }) {
    const ruin = ruinOf(adventure.things.values()), at = ruin && fromRuin(ruin, AT_TABLET.x, AT_TABLET.z);
    if (read !== true || !at || Math.hypot(player.x - at.x, player.z - at.z) > NEAR || hasGoals(adventure, player)) return;
    giveGoals(adventure, player);
  },
};
