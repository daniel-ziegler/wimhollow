// What the teacher of patches has for you, as the rules last told this browser (rules/features/patch-teacher.ts). It stays null in a world where patches come another way.
import type { TeacherNews } from '../rules/features/patch-teacher';
import type { ImpKind } from '../rules/features/kinds';
import { isRecipeId, type ItemId, type RecipeId } from '../rules/items';
import { LEVEL_PATCHES, OPENS, TAUGHT, teacherOf, type Opens } from '../rules/patch-ways';
import { teachesTrick } from '../rules/patch-tricks';
import { WITH_NEEDLE, WITH_PENDANT } from '../rules/teaches';
import type { Game } from './game';

const all = new WeakMap<Game, TeacherNews>();
export const hearTeacher = (game: Game, news: TeacherNews) => { all.set(game, news); };
export const teacherNews = (game: Game): TeacherNews | null => all.get(game) ?? null;
/** What she can teach you now. What you know already is gone from it. */
export const taughtNow = (game: Game): RecipeId[] => (all.get(game)?.open ?? []).flatMap(o => [...TAUGHT[o]]).filter(id => !game.recipes.has(id));
/** The parts of her list that wait until you have been to an area. */
export const laterParts = (game: Game): Exclude<Opens, 'first'>[] => OPENS.filter((o): o is Exclude<Opens, 'first'> => o !== 'first' && !all.get(game)?.open.includes(o));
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
  if (Object.values(TAUGHT).flat().some(p => p === id)) return teacherOf(id) ? 'A strong enemy teaches it. The spirit who teaches patches knows which.' : 'The spirit who teaches patches sews it for you, far in the south.';
  return 'One of the first puzzles teaches it once you have a needle.';
}
/** She herself, or what stands in for her. */
export function teacherIn(game: Game): { x: number; z: number } | null { for (const { x, z } of game.land.ofKind('patch_board')) return { x, z }; return null; }
