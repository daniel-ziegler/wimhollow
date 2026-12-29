// The recipes that someone hasn't learned yet, as dark shapes with a "?" on the Recipes page of the bag, like the dishes on its Cooking page. How they look is in features/cooking.css, for both pages.
// The workbench leaves them out: people go there to make something.
import { ITEMS, RECIPES, recipesOf, type ItemId, type RecipeId } from '../../rules/items';
import { isPatch } from '../../rules/patchwork';
import { COMES_WITH, FROM_PARTS, INTRO_KEEPS, INTRO_TEACHES } from '../../rules/teaches';
import { LEARNS } from '../../rules/features/guide-steps';
import type { Game } from '../game';
import { canSew } from '../sewing';
import { picture, pictureUrl } from './pictures';

const makesPatch = (id: RecipeId) => isPatch(RECIPES[id].makes);
/** What there is still to learn in a world with gear. Patches stay out until someone can sew, because until then nothing has told them what a patch is. */
export function unlearned(game: Game): RecipeId[] {
  const sews = canSew(game) || [...game.recipes].some(makesPatch);
  return recipesOf(true).filter(id => !game.recipes.has(id) && (sews || !makesPatch(id)));
}

/** What the longer first trail teaches, and what comes along with that. */
const ON_TRAIL = new Set<RecipeId>([...INTRO_KEEPS, ...Object.values(INTRO_TEACHES).flatMap(t => t.recipe ?? []), ...Object.values(COMES_WITH).flat()]);
/** What people get from the cook, where there is one: its fire, and all that comes with farming. */
const FROM_COOK: readonly RecipeId[] = ['cooking_fire', ...(LEARNS.done ?? [])];
/** Where to learn it, in the words of rules/features/teaching.ts. It never says what it is. */
function whereToLearn(id: RecipeId, intro: boolean, cook: boolean): string {
  if (cook && FROM_COOK.includes(id)) return 'Somebody in the Mushroom Hollow gives it to you.';
  if (intro && ON_TRAIL.has(id)) return 'You learn it along the first trail.';
  const parts = (Object.entries(FROM_PARTS) as [ItemId, readonly RecipeId[]][]).filter(([, teaches]) => teaches.includes(id)).map(([part]) => ITEMS[part].name);
  if (parts.length) return `You learn it when you get your first ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} or ${parts.at(-1)}` : parts[0]}.`;
  return makesPatch(id) ? 'Puzzles teach you new patches, and so does beating enemies.' : 'Puzzles teach you new recipes.';
}

/** Without a picture it stays empty, because the word in its place would be the name. */
const shape = (id: RecipeId) => (pictureUrl(RECIPES[id].makes) ? picture(RECIPES[id].makes, false, true) : '');
export const shapePocket = (id: RecipeId, shown: boolean) => `<button type="button" class="pocket unknown ${shown ? 'picked' : ''}" data-at="recipe-${id}" data-recipe="${id}" aria-label="A recipe you haven’t learned yet" aria-pressed="${shown}">${shape(id)}<span>?</span></button>`;
export const shapeDetails = (id: RecipeId, intro: boolean, cook: boolean, cross: string) => `<article class="makes unknown" data-of="${id}"><button type="button" class="back" data-at="back" data-back aria-label="Back to all recipes">${cross}</button>
    <header>${shape(id)}<div><h3>? ? ?</h3><p>Not learned yet</p></div></header><p class="where">${whereToLearn(id, intro, cook)}</p></article>`;
