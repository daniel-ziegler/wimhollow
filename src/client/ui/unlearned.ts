// The recipes that someone hasn't learned yet, as dark shapes with a "?" on the Recipes page of the bag, like the dishes on its Cooking page. How they look is in features/cooking.css, for both pages.
// The workbench leaves them out: people go there to make something.
import { ITEMS, RECIPES, recipesOf, type ItemId, type RecipeId } from '../../rules/items';
import { isPatch } from '../../rules/patchwork';
import { hasWeaponMaps, isMapId, WEAPON_MAPS } from '../../rules/weapon-maps';
import type { WorldMap } from '../../rules/map';
import { AFTER, COMES_WITH, FROM_BOSSES, FROM_MANTIS, FROM_PARTS, INTRO_KEEPS, INTRO_TEACHES, manyOf, MOMENTS } from '../../rules/teaches';
import type { Game } from '../game';
import { isOnOwn } from '../goals';
import { buildsNow } from '../builds';
import { isResting } from '../patch-teacher';
import { threadsUsed } from '../threads';
import { canSew } from '../sewing';
import { picture, pictureUrl } from './pictures';

const makesPatch = (id: RecipeId) => isPatch(RECIPES[id].makes);
/** What there is still to learn in a world with gear. Patches stay out until someone can sew, because until then nothing has told them what a patch is. */
export function unlearned(game: Game): RecipeId[] {
  // The first trail shows only what you have learned, because so much that is still to come would distract from it. Its end brings all of it (`finished` in features/bag.ts).
  if (isOnOwn(game)) return [];
  const sews = canSew(game) || [...game.recipes].some(makesPatch);
  return recipesOf(true, buildsNow.stall).filter(id => !game.recipes.has(id) && !(id === 'golden_thread' && threadsUsed()) && (sews || !makesPatch(id)) && !isResting(game, RECIPES[id].makes));
}

/** What the longer first trail teaches, and what comes along with that. */
const ON_TRAIL = new Set<RecipeId>([...INTRO_KEEPS, ...Object.values(INTRO_TEACHES).flatMap(t => t.recipe ?? []), ...Object.values(COMES_WITH).flat()]);
/** Where there is a cook, these wait for its riddle too. */
const BEDS: readonly RecipeId[] = ['garden_plot', 'planter_row', 'long_planter'];
/** Where to learn it, in the words of rules/features/teaching.ts. It never says what it is. */
function whereToLearn(id: RecipeId, intro: boolean, cook: boolean, map: WorldMap): string {
  if (intro && hasWeaponMaps(map) && isMapId(id) && WEAPON_MAPS[id].puzzle) return 'One certain puzzle teaches it. An old spirit on a tree stump sells the way there.';
  if (FROM_BOSSES.includes(id)) return 'One of the last bosses teaches it.';
  if (cook && id === 'cooking_fire') return 'Somebody in the Mushroom Hollow gives it to you.';
  if (cook && BEDS.includes(id)) return 'You learn it once you can cook and have harvested a plant for that.';
  if (id in MOMENTS) return MOMENTS[id as keyof typeof MOMENTS];
  if (intro && (FROM_MANTIS.recipes as readonly RecipeId[]).includes(id)) return 'You learn it with your first level at a shrine.';
  if (intro && id === 'cloth_heart') return 'You learn it once your first patch is sewn on.';
  if (intro && ON_TRAIL.has(id)) return 'You learn it along the first trail.';
  const parts = (Object.entries(FROM_PARTS) as [ItemId, readonly RecipeId[]][]).filter(([, teaches]) => teaches.includes(id)).map(([part]) => [part, manyOf(part)] as const);
  if (parts.length === 1 && parts[0]![1] > 1) return `You learn it when you have ${parts[0]![1]} × ${ITEMS[parts[0]![0]].name}.`;
  if (AFTER[id] === 'pail') return `You learn it from your first ${ITEMS[parts[0]![0]].name}, once you have cooked a dish.`;
  const names = parts.map(([part]) => ITEMS[part].name);
  if (names.length) return `You learn it when you get your first ${names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : names[0]}.`;
  return makesPatch(id) ? 'Puzzles teach you new patches, and so does beating enemies.' : 'Puzzles teach you new recipes.';
}

/** Without a picture it stays empty, because the word in its place would be the name. */
const shape = (id: RecipeId) => (pictureUrl(RECIPES[id].makes) ? picture(RECIPES[id].makes, false, true) : '');
export const shapePocket = (id: RecipeId, shown: boolean) => `<button type="button" class="pocket unknown ${shown ? 'picked' : ''}" data-at="recipe-${id}" data-recipe="${id}" aria-label="A recipe you haven’t learned yet" aria-pressed="${shown}">${shape(id)}<span>?</span></button>`;
export const shapeDetails = (id: RecipeId, intro: boolean, cook: boolean, map: WorldMap, cross: string, way: string | null = null) => `<article class="makes unknown" data-of="${id}"><button type="button" class="back" data-at="back" data-back aria-label="Back to all recipes">${cross}</button>
    <header>${shape(id)}<div><h3>? ? ?</h3><p>Not learned yet</p></div></header><p class="where">${way ?? whereToLearn(id, intro, cook, map)}</p></article>`;
