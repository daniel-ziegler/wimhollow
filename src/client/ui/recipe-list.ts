// Recipes under a small heading for each kind of thing, for the bag and the workbench in worlds with gear.
import { RECIPES, type RecipeId } from '../../rules/items';
import { KIND_NAMES, kindOf, type Kind } from './kinds';
import './recipe-list.css';

/** first: a few that go above the rest, under a heading of their own. */
export function byKind(recipes: readonly RecipeId[], draw: (id: RecipeId) => string, first: { name: string; recipes: readonly RecipeId[] } | null = null): string {
  const part = (name: string, some: readonly RecipeId[]) => (some.length ? `<h3>${name}</h3>${some.map(draw).join('')}` : '');
  return (first ? part(first.name, first.recipes) : '') + (Object.keys(KIND_NAMES) as Kind[]).map(kind => part(KIND_NAMES[kind], recipes.filter(id => kindOf(RECIPES[id].makes) === kind))).join('');
}
