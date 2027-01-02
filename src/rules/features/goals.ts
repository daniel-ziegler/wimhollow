// The goals, which stay on the screen. Without gear they come once you have talked to Wim or read the ruin's tablet.
// The browser sees for itself whether the puzzles are solved and whether you have a weapon. See client/ui/features/goals.ts.
import type { Adventure, Note } from '../adventure';
import type { Player } from '../world';
import { campNews, type CampNews } from './camp-hunt';
import { isForRiver, isRiding } from './canoe';
import { hasWon } from './ending';
import { farmStep, type FarmStep } from './farm-steps';
import type { Feature } from './feature';
import { hasOnlyTufts, ownStep, waitsFor, type GuideStep, type Waits } from './guide-steps';
import { goalsNote, hasGoals } from './has-goals';
import { isForTrader } from './meet-trader';
import { lateNews, type LateNews } from './late';
import { AT_TABLET, fromRuin, ruinOf } from './ruin';
import { preyFor, type Prey } from './prey';
import { rareNews, type RareNews } from './rare-hunt';
import { hasStorm } from './tower';

export type GoalsNews = { /** Whether they have read the tablet. */ read: boolean; /** Whether they have beaten the Wartlock. */ won: boolean; /** Whether they have beaten the Tollstorm. */ storm?: true; /** Whether they have a friend's tufts and only have to beat an imp themselves. */ alone?: true; /** What waits behind the storm doors, once they are open. */ late?: LateNews; /** The rare enemy to hunt now, for whoever is close to the last level. */ rare?: RareNews; /** The enemy camp to clear next, from level 5 on. */ camp?: CampNews; /** The closest enemies to beat, while XP is missing for the first level. */ prey?: Prey; /** Whether they got a canoe from an old cave and haven't ridden it down the river, or are on their way down for the first time. */ river?: true | 'rides'; /** Whether they are at the end of the river, or were there, and haven't had their first talk with Ondalo. */ trader?: true; /** What they are learning on the first trail, until all of it is done. */ guide?: GuideStep; /** Whom they wait for at the Seamantis. */ waits?: Waits; /** Somebody has put a workbench down, even if it is packed up again. */ bench: boolean; /** The side goals that they dismissed, by their names in client/goals.ts. */ dismissed?: string[]; /** What to try next in farming and cooking, once the first trail is behind them. */ farm?: FarmStep | 'done'; };

/** Until the rules have said anything. */
export const NOTHING_TOLD: GoalsNews = { read: false, won: false, bench: false };

/** From how far away the tablet can be read, in tiles, with some room for a message that comes late. */
const NEAR = 16;
/** Notes that they have read the tablet, so that the goals are theirs. */
export const giveGoals = (adventure: Adventure, player: Player) => adventure.remember(goalsNote(adventure, player), true);
/** Set once a workbench stood in the world. */
const BENCH = 'goals-bench';
/** The side goals that somebody dismissed for good. Only names that the browser knows, so all the rules look at is how long they are and how many. */
const dismissedNote = (adventure: Adventure, player: Player) => `goals-dismissed:${adventure.key(player)}`, LONGEST = 120, MOST = 150;
const dismissedBy = (adventure: Adventure, player: Player): string[] => { const all = adventure.recall(dismissedNote(adventure, player)); return Array.isArray(all) ? all.filter(name => typeof name === 'string') : []; };
/** What each of them heard last. */
const heard = new WeakMap<Player, string>();

export const goals: Feature = {
  joined(_, player) { heard.delete(player); },
  // Looks at what is saved, so that it also hears when that is cleared.
  step(adventure) {
    if (!adventure.recall(BENCH) && adventure.thingsOf('workbench').length) adventure.remember(BENCH, true);
    const bench = adventure.recall(BENCH) === true;
    for (const player of adventure.players.values()) {
      const step = ownStep(adventure, player), waits = waitsFor(adventure, player), farm = farmStep(adventure, player), storm = hasStorm(adventure, player), trader = isForTrader(adventure, player), dismissed = dismissedBy(adventure, player), late = storm ? lateNews(adventure, player) : null, rare = storm ? rareNews(adventure, player) : null, camp = campNews(adventure, player), prey = step && step !== 'done' ? null : preyFor(adventure, player);
      const news: GoalsNews = { read: hasGoals(adventure, player), won: hasWon(adventure, player), ...(storm && { storm }), ...(late && { late }), ...(rare && { rare }), ...(camp && { camp }), ...(prey && { prey }), bench, ...(step && step !== 'done' && { guide: step }), ...(hasOnlyTufts(adventure, player) && { alone: true as const }), ...(waits && { waits }), ...(farm && { farm }), ...(isForRiver(adventure, player) && { river: isRiding(adventure, player) ? 'rides' as const : true as const }), ...(trader && { trader }), ...(dismissed.length && { dismissed }) }, text = JSON.stringify(news);
      if (heard.get(player) === text) continue;
      heard.set(player, text);
      adventure.news('goals', news as unknown as Note, player);
    }
  },
  /** { read: true }: they opened the tablet. { dismiss: name }: they don't want this side goal any more. { restore: name }: they do after all. */
  ask(adventure, player, { read, dismiss, restore }) {
    const name = dismiss ?? restore;
    if (typeof name === 'string' && name && name.length <= LONGEST) {
      const before = dismissedBy(adventure, player), others = before.filter(one => one !== name);
      if (before.includes(name) !== (dismiss !== undefined)) adventure.remember(dismissedNote(adventure, player), dismiss !== undefined ? [...others, name].slice(-MOST) : others);
      return;
    }
    const ruin = ruinOf(adventure.things.values()), at = ruin && fromRuin(ruin, AT_TABLET.x, AT_TABLET.z);
    if (read !== true || !at || Math.hypot(player.x - at.x, player.z - at.z) > NEAR || hasGoals(adventure, player)) return;
    giveGoals(adventure, player);
  },
};
