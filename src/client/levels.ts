// Your XP and level, and which shrines you have used, as the rules last told this browser.
// view/features/levels.ts draws the shrines, ui/features/levels.ts has the bar and the words, and the small map shows their signs.
import { MOST_LEVEL, xpFor, xpUpTo, type LevelNews } from '../rules/features/levels';
import type { Thing } from '../rules/things';
import type { Game } from './game';

interface Told { xp: number; used: ReadonlySet<string> }
const all = new WeakMap<Game, Told>(), NOTHING: Told = { xp: 0, used: new Set() };
export const hearLevels = (game: Game, { xp, used }: LevelNews) => { all.set(game, { xp, used: new Set(used) }); };
const told = (game: Game) => all.get(game) ?? NOTHING;

export const hasUsed = (game: Game, shrine: Thing) => told(game).used.has(String(shrine.state.name));
export interface Standing {
  level: number;
  /** The XP toward the next level, how much that takes, and how many levels are waiting for a shrine. */
  have: number; needs: number; ready: number;
  /** You have used every shrine there is. XP goes on collecting for later ones. */
  top: boolean;
}
export function standingOf(game: Game): Standing {
  const { xp, used } = told(game), level = Math.min(MOST_LEVEL, 1 + used.size);
  let ready = 0, left = 0;
  for (const thing of game.land.things.values()) if (thing.kind === 'shrine' && !hasUsed(game, thing)) left++;
  const most = Math.min(MOST_LEVEL, level + left);
  while (level + ready < most && xp >= xpUpTo(level + ready + 1)) ready++;
  return { level, have: xp - xpUpTo(level), needs: xpFor(level), ready, top: level === most };
}
