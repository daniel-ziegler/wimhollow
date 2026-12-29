// What the Recipes page of the bag and the workbench share: the search, and what a recipe needs that people craft too. A click on that opens its own recipe, with a way back, and the workbench crafts it without leaving the first one.
import { enoughFor } from '../../rules/features/crafting';
import { givesFor, isRecipeId, ITEMS, listItems, RECIPES, type ItemId, type Items, type RecipeId } from '../../rules/items';
import { NO_FILL } from './no-fill';
import { picture } from './pictures';
import { inOrder } from './recipe-order';
import './recipe-needs.css';

const line = (paths: string, width: number) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const LENS = line('<circle cx="21" cy="21" r="13"/><path d="m31 31 11 11"/>', 5), ON = line('<path d="m18 10 14 14-14 14"/>', 7), BACK = line('<path d="M30 10 16 24l14 14"/>', 7);
const plain = (text: string) => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

export const searchField = (name: string, value: string, label: string) => `<label class="search">${LENS}<input type="search" name="${name}" data-at="${name}" value="${plain(value)}" placeholder="Search" aria-label="${label}" ${NO_FILL} spellcheck="false" maxlength="30"></label>`;

const says = (item: ItemId, text: string) => ITEMS[item].name.toLowerCase().includes(text.trim().toLowerCase());
/** The recipes that someone searches for: first those with that name, then those that are made with something of that name. */
export function matching(recipes: Iterable<RecipeId>, text: string, draw: (id: RecipeId) => string): string {
  const all = inOrder(recipes), named = all.filter(id => says(RECIPES[id].makes, text)), parts = (id: RecipeId) => listItems(RECIPES[id].needs).map(([item]) => item).filter(item => says(item, text));
  const using = all.filter(id => !named.includes(id) && parts(id).length), names = [...new Set(using.flatMap(parts))].map(item => ITEMS[item].name);
  if (!named.length && !using.length) return '<p class="nothing">None of your recipes has that name.</p>';
  return `${named.map(draw).join('')}${using.length ? `<h3>Made with ${names.length > 2 ? 'that' : names.join(' or ')}</h3>${using.map(draw).join('')}` : ''}`;
}

/** The recipe for something that another recipe needs, if this person knows it. */
export const recipeOf = (item: ItemId, known: ReadonlySet<RecipeId>): RecipeId | null => (isRecipeId(item) && known.has(item) && RECIPES[item].makes === item ? item : null);
/** One line of what a recipe needs, for something with a recipe of its own. crafts: whether people can craft it right there. */
export function madeRow(id: RecipeId, wanted: number, bag: Readonly<Items>, tick: string, crafts: boolean): string {
  const item = RECIPES[id].makes, name = ITEMS[item].name, mine = bag[item] ?? 0, enough = mine >= wanted, times = Math.ceil((wanted - mine) / givesFor(id));
  const n = crafts && !enough ? Math.min(times, enoughFor(bag, id)) : 0, takes = enough ? '' : listItems(RECIPES[id].needs).map(([part, each]) => `${each * (n || times)} ${ITEMS[part].name}`).join(', ');
  return `<li class="made-too ${enough ? 'enough' : ''}" data-tip="${item}"><button type="button" class="jump" data-at="jump-${id}" data-jump="${id}" aria-label="${name}: open its recipe">${picture(item)}<span><u>${name}${ON}</u>${takes ? `<small>From ${takes}</small>` : ''}</span></button><b>${mine}/${wanted}</b>${n ? `<button type="button" class="quick" data-quick="${id}" data-times="${n}" aria-label="Craft ${n} ${name} from ${takes}">Craft${n > 1 ? ` ${n}` : ''}</button>` : `<i>${enough ? tick : ''}</i>`}</li>`;
}
/** Back to the recipe that someone came from. */
export const wayBack = (from: RecipeId | undefined): string => (from ? `<button type="button" class="whence" data-at="whence" data-whence>${BACK}Back to ${ITEMS[RECIPES[from].makes].name}</button>` : '');
