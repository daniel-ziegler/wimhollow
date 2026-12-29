// The last line of a recipe that takes a tool, which people keep: any axe, to split wood into branches.
import { bestAxe } from '../../rules/chopping';
import { RECIPES, type Items, type Recipe, type RecipeId } from '../../rules/items';
import { picture } from './pictures';

export function toolRow(id: RecipeId, bag: Readonly<Items>, tick: string): string {
  if (!(RECIPES[id] as Recipe).tool) return '';
  const axe = bestAxe(bag);
  return `<li class="${axe ? 'enough' : ''}">${picture(axe ?? 'axe_stone')}<span>Axe, not used up</span><b>${axe ? 1 : 0}/1</b><i>${axe ? tick : ''}</i></li>`;
}
