// Which patch you work toward, as the rules last told this browser (rules/features/patch-picks.ts), and the goal it brings. It stays null in a world where patches come another way.
import { MOST_LEVEL } from '../rules/features/levels';
import type { PicksNews } from '../rules/features/patch-picks';
import { isRecipeId, ITEMS, type ItemId } from '../rules/items';
import { PICKS, type Pick } from '../rules/patch-ways';
import type { Game } from './game';
import type { Goal } from './goals';
import { hands } from './hands';
import { standingOf } from './levels';

const all = new WeakMap<Game, PicksNews>(), hears = new Set<() => void>();
export const onPicks = (hear: () => void) => { hears.add(hear); };
export function hearPicks(game: Game, news: PicksNews) { all.set(game, news); for (const hear of hears) hear(); }
export const picksNow = (game: Game): PicksNews | null => all.get(game) ?? null;
/** Patches that you have just taken here yourself, and so have seen: neither they nor their recipe need a card of their own. */
const taken = new Set<ItemId>();
export const takes = (patch: ItemId) => { taken.add(patch); };
export const shownByPick = (item: ItemId | undefined) => item !== undefined && taken.has(item);
const isLeft = (game: Game, patch: ItemId) => !all.get(game)?.took.includes(patch) && !game.bag[patch] && !(isRecipeId(patch) && game.recipes.has(patch));
/** What is left to pick, row by row: what you can have now, and dimmed what the next level adds. */
export function rowsNow(game: Game): { name: string; of: readonly Pick[] }[] {
  const { level } = standingOf(game), left = PICKS.flatMap(row => row.of).filter(p => isLeft(game, p.patch)), next = Math.min(...left.map(p => p.from).filter(from => from > level));
  return PICKS.map(({ name, of }) => ({ name, of: of.filter(p => left.includes(p) && (p.from <= level || p.from === next)) })).filter(row => row.of.length);
}
export const canPick = (game: Game) => { const { level } = standingOf(game); return rowsNow(game).some(row => row.of.some(p => p.from <= level)); };
/** How far your next level is. It goes by the level alone and not by the shrines this browser has heard of, which come a moment later. */
export function towardLevel(game: Game): { have: number; needs: number; ready: boolean; top: boolean } {
  const { level, have, needs, ready } = standingOf(game), top = level >= MOST_LEVEL;
  return { have, needs, ready: !top && (ready > 0 || have >= needs), top };
}
/** What is missing for the one you picked, in words. */
export function leftToDo(game: Game): string {
  const { have, needs, ready, top } = towardLevel(game);
  return top ? 'Solve a puzzle for it' : ready ? 'Level up at a shrine or solve a puzzle' : `${needs - have} XP to go, or solve a puzzle`;
}
export function pickGoals(game: Game): Goal[] {
  const news = all.get(game);
  if (!news || news.waits) return [];
  const { pick, earned } = news, { have, needs, ready, top } = towardLevel(game);
  if (pick) return [{ text: `${top ? 'Solve' : 'Level up or solve'} a puzzle for your ${ITEMS[pick].name}`, names: { [ITEMS[pick].name]: pick }, ...(!ready && !top && { count: `${have}/${needs}` }), done: false, id: `pick-${pick}`, aside: true, reached: () => all.get(game)?.took.includes(pick) === true, places: () => [] }];
  if (!canPick(game)) return [];
  const key = hands.touch ? '' : ' (P)';
  return [{ text: earned ? `You earned a patch: pick it in your Patchwork${key}` : `Pick the patch you want next in your Patchwork${key}`, names: { Patchwork: 'patchwork' }, done: false, id: 'pick', aside: true, reached: () => { const now = all.get(game); return !!now && (now.pick !== null || now.earned < earned); }, places: () => [] }];
}
