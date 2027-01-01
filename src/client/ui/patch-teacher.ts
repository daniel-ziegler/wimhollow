// The list of the teacher of patches, in the window of Burlwick's shop (features/weapon-maps.ts), because it works the same way: what you can have on the left, one of it with all that it does on the right.
import { plainOf } from '../../rules/features/kinds';
import { holds, itemInfo, RECIPES, type Items, type RecipeId } from '../../rules/items';
import { isLesson, LESSONS, teacherOf, type Lesson } from '../../rules/patch-ways';
import type { Game } from '../game';
import { lessonNow, lessonsDone, lessonsLater, taughtNow } from '../patch-teacher';
import { hasPractice, KINDS } from './patch-practice';
import { picture } from './pictures';
import { kindLine, tipBody } from './tip';
import { withWords } from './words';

export const TEACHER = { title: 'Patches', sub: 'Learn a kind of patch, then bring what one is made of and have it sewn.' } as const;
const canSew = (game: Game, id: RecipeId) => !teacherOf(id) && holds(game.bag, RECIPES[id].needs);
/** What you can have sewn now comes first, then the rest in its order, and the tricks of enemies last. */
export function patchesInOrder(game: Game): RecipeId[] { const rank = (id: RecipeId) => (teacherOf(id) ? 2 : canSew(game, id) ? 0 : 1); return taughtNow(game).sort((a, b) => rank(a) - rank(b)); }
const veteran = (id: RecipeId) => { const kind = teacherOf(id); return kind ? `Veteran ${plainOf(kind).one}` : ''; };
function pocket(game: Game, id: RecipeId, on: boolean): string {
  const foe = veteran(id), ready = canSew(game, id);
  return `<button type="button" class="${foe ? 'own' : 'sold'}" data-map="" data-patch="${id}" aria-pressed="${on}"><i class="art">${picture(id, false, true)}</i><span><strong>${itemInfo(id).name}</strong><em class="${foe || ready ? '' : 'short'}">${foe ? `Beat a ${foe}` : ready ? 'Ready to sew' : 'Materials missing'}</em></span></button>`;
}
export type Shown = RecipeId | Lesson;
/** What is open when you come: a new kind before everything else. */
export const firstShown = (game: Game): Shown | null => lessonNow(game) ?? patchesInOrder(game)[0] ?? null;
export const isShown = (game: Game, id: Shown): boolean => (isLesson(id) ? id === lessonNow(game) || lessonsDone(game).includes(id) : taughtNow(game).includes(id));
const lessonPocket = (id: Lesson, on: boolean, says: string) => `<button type="button" class="lesson" data-map="" data-patch="${id}" aria-pressed="${on}"><span><strong>${KINDS[id].name}</strong><em>${says}</em></span></button>`;
export function patchList(game: Game, now: Shown | null): string[] {
  const next = lessonNow(game), before = (id: Lesson) => LESSONS[LESSONS.indexOf(id) - 1]!;
  return [
    ...(next ? [lessonPocket(next, next === now, 'She can teach you this now')] : []),
    ...patchesInOrder(game).map(id => pocket(game, id, id === now)),
    ...lessonsLater(game).map(id => `<button type="button" class="far" disabled><span><strong>${KINDS[id].name}</strong><em>Win a fight with one of the ${KINDS[before(id)].name.toLowerCase()} first</em></span></button>`),
    ...lessonsDone(game).filter(hasPractice).map(id => lessonPocket(id, id === now, 'Practice again')),
  ];
}
export function lessonDetails(game: Game, id: Lesson, back: string): string {
  const isNew = id === lessonNow(game), does = hasPractice(id) ? (isNew ? 'Try it out' : 'Practice again') : 'Learn it';
  return `${back}<div class="tells"><header><div><h3>${KINDS[id].name}</h3></div></header>${isNew ? `<p class="says">“${KINDS[id].before}”</p>` : ''}<p class="is">${KINDS[id].is}</p></div><div class="foot">${hasPractice(id) ? '<p>You practice on an empty patchwork. Yours stays as it is.</p>' : ''}<button type="button" class="buy" data-lesson="${id}">${does}</button></div>`;
}
export function patchDetails(game: Game, id: RecipeId | null, back: string, rows: (needs: Items) => string): string {
  if (!id) return '<p class="none">You know every patch that there is to learn here for now.</p>';
  const foe = veteran(id), { needs } = RECIPES[id];
  const foot = foe ? `<p>Only an enemy can teach you this. Beat a ${foe} or a stronger one, and you know the recipe.</p>` : `<button type="button" class="buy" data-sew="${id}" ${canSew(game, id) ? '' : 'disabled'}>Have it sewn</button>`;
  return `${back}<div class="tells"><header>${picture(id, false, true)}<div><h3>${itemInfo(id).name}</h3><p>${kindLine(id)}</p></div></header><div class="tip-text">${withWords(tipBody(id, false))}</div><h4>${foe ? 'What the recipe needs' : 'What it’s made of'}</h4><ul>${rows(needs)}</ul></div><div class="foot">${foot}</div>`;
}
