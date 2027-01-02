// Your XP and level, and which shrines you have used, as the rules last told this browser.
// view/features/levels.ts draws the shrines, ui/features/levels.ts has the bar and the words, and the small map shows their signs.
import { levelThere } from '../rules/hard-places';
import { isSpent } from '../rules/shrine-turns';
import { MOST_LEVEL, xpFor, xpUpTo, type LevelNews } from '../rules/features/levels';
import type { Thing } from '../rules/things';
import { isExplored } from './explored';
import type { Game } from './game';

interface Told { xp: number; used: ReadonlySet<string> }
const all = new WeakMap<Game, Told>(), NOTHING: Told = { xp: 0, used: new Set() };
export const hearLevels = (game: Game, { xp, used }: LevelNews) => { all.set(game, { xp, used: new Set(used) }); };
const told = (game: Game) => all.get(game) ?? NOTHING;

/** Whether you have leveled up there and have to go to the others first. */
export const hasUsed = (game: Game, shrine: Thing) => isSpent(told(game).used, [...game.land.ofKind('shrine')].map(s => String(s.state.name)), String(shrine.state.name));
/** How far someone is from a shrine, and more where it stands among enemies too strong for their level: as if each level past the next one were this many tiles. */
const TOO_HARD = 150;
function farTo(game: Game, shrine: Thing): number {
  const { land, position } = game, there = levelThere(land, shrine.x, shrine.z) ?? 1;
  return Math.hypot(shrine.x - position.x, shrine.z - position.z) + TOO_HARD * Math.max(0, there - standingOf(game).level - 1);
}
/** While you can level up: the shrine that the goal, both maps and the words below your XP lead to. It is the closest one that you haven't used, also where you have never been: a newcomer looked for one for 21 minutes while only the goal knew it. One across the bridge to the mountain only when there is none on this side, and only if you have seen it. */
export function shrineFor(game: Game): Thing | 'unseen' | null {
  if (!standingOf(game).ready) return null;
  const here = nextShrine(game);
  if (here) return here;
  let best: Thing | 'unseen' = 'unseen', least = Infinity;
  for (const thing of game.land.things.values()) {
    if (thing.kind !== 'shrine' || hasUsed(game, thing) || !isExplored(game, thing)) continue;
    const far = farTo(game, thing);
    if (far < least) { best = thing; least = far; }
  }
  return best;
}
/** While you can level up: the closest shrine on this side of the bridge that you haven't used, seen or not. */
export const openShrine = (game: Game): Thing | null => (standingOf(game).ready ? nextShrine(game) : null);
/** The same one, also before you have the XP for it. */
export function nextShrine(game: Game): Thing | null {
  const { land, position } = game, side = land.beyond(position.x, position.z);
  let best: Thing | null = null, least = Infinity;
  for (const thing of land.things.values()) {
    if (thing.kind !== 'shrine' || hasUsed(game, thing) || land.beyond(thing.x, thing.z) !== side) continue;
    const far = farTo(game, thing);
    if (far < least) { best = thing; least = far; }
  }
  return best;
}
export interface Standing {
  level: number;
  /** The XP toward the next level, how much that takes, and how many levels are waiting for a shrine. */
  have: number; needs: number; ready: number;
  /** You have the highest level, or there are no shrines here. XP goes on collecting. */
  top: boolean;
}
/** On the page for trying fights there are no shrines, so there you begin at level 4 and go up by yourself, to see the XP move. */
export const PRETEND = { on: false };
export function standingOf(game: Game): Standing {
  if (PRETEND.on) {
    let level = 4; const xp = xpUpTo(4) + 70 + told(game).xp;
    while (level < MOST_LEVEL && xp >= xpUpTo(level + 1)) level++;
    return { level, have: xp - xpUpTo(level), needs: xpFor(level), ready: 0, top: false };
  }
  const { xp, used } = told(game), level = Math.min(MOST_LEVEL, 1 + used.size);
  let ready = 0, most = level;
  for (const _ of game.land.ofKind('shrine')) { most = MOST_LEVEL; break; }
  while (level + ready < most && xp >= xpUpTo(level + ready + 1)) ready++;
  return { level, have: xp - xpUpTo(level), needs: xpFor(level), ready, top: level === most };
}
