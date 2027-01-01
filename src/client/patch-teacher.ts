// What the teacher of patches has for you, as the rules last told this browser (rules/features/patch-teacher.ts). It stays null in a world where patches come another way.
import type { TeacherNews } from '../rules/features/patch-teacher';
import type { ImpKind } from '../rules/features/kinds';
import { isRecipeId, type ItemId, type RecipeId } from '../rules/items';
import { LESSONS, LEVEL_PATCHES, RESTING, TAUGHT, taughtTo, teacherOf, type Lesson } from '../rules/patch-ways';
import { teachesTrick } from '../rules/patch-tricks';
import { WITH_NEEDLE, WITH_PENDANT } from '../rules/teaches';
import type { Game } from './game';
import { menderIn } from './mender';

const all = new WeakMap<Game, TeacherNews>();
export const hearTeacher = (game: Game, news: TeacherNews) => { all.set(game, news); };
export const teacherNews = (game: Game): TeacherNews | null => all.get(game) ?? null;
/** What she can sew for you now, or an enemy teach you. What you know already is gone from it. */
export const taughtNow = (game: Game): RecipeId[] => taughtTo(all.get(game)?.kinds ?? 0).filter(id => !game.recipes.has(id));
/** The kind that she can teach you next, or null while you haven't used the last one yet. */
export const lessonNow = (game: Game): Lesson | null => { const news = all.get(game); return news && (!news.kinds || news.used) ? LESSONS[news.kinds] ?? null : null; };
/** The kinds that wait. */
export const lessonsLater = (game: Game): readonly Lesson[] => LESSONS.slice((all.get(game)?.kinds ?? 0) + (lessonNow(game) ? 1 : 0));
export const lessonsDone = (game: Game): readonly Lesson[] => LESSONS.slice(0, all.get(game)?.kinds ?? 0);
/** Whether it isn't part of the game for now, where every patch has one way to get it. */
export const isResting = (game: Game, patch: ItemId): boolean => all.has(game) && RESTING.has(patch);
/** The patch that this enemy teaches you if you beat it now, or null. */
export function trickNow(game: Game, kind: ImpKind, rank: number): ItemId | null {
  const patch = teachesTrick(kind, rank);
  return patch && isRecipeId(patch) && all.get(game)?.met && taughtNow(game).includes(patch) ? patch : null;
}
/** Where a patch comes from, for the recipes that are still to learn, or null where patches come another way. It never says what it is. */
export function wayTo(game: Game, id: RecipeId): string | null {
  if (!all.has(game)) return null;
  if (WITH_NEEDLE.includes(id)) return 'You learn it with your needle.';
  if ((WITH_PENDANT as readonly RecipeId[]).includes(id)) return 'You learn it with your first pendant.';
  const level = Object.entries(LEVEL_PATCHES).find(([, patches]) => patches.some(p => p === id))?.[0];
  if (level) return `You learn it at level ${level}.`;
  if (Object.values(TAUGHT).flat().some(p => p === id)) return teacherOf(id) ? 'A strong enemy teaches it. The spirit in the far south knows which.' : 'The spirit in the far south sews it for you, once she has taught you this kind.';
  return 'One of the first puzzles teaches it once you have a needle.';
}
/** She herself, or what stands in for her. */
export const teacherIn = (game: Game): { x: number; z: number } | null => boardIn(game) ?? menderIn(game);
/** What stands in for her, on test pages. Her own talk is in ui/features/mender.ts. */
export function boardIn(game: Game): { x: number; z: number } | null { for (const { x, z } of game.land.ofKind('patch_board')) return { x, z }; return null; }
