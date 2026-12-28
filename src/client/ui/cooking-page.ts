// The Cooking page of the bag: every dish that you know, with what goes in and how much of it you have, and the shapes of those that you still have to find.
// It comes with the recipe book, see giveBook in rules/features/cooking.ts. ui/features/cooking.ts hears from the server, and ui/features/bag.ts shows the page.
import { boostOf, cookLevel, COOKS } from '../../rules/cooks';
import { DISH_IDS, DISHES, EMPTY_BOOK, INGREDIENTS, isIngredient, isPlatter, PLACES, type Book, type DishId, type Ingredient } from '../../rules/dishes';
import { BUFF_OF, isFood, type BuffId } from '../../rules/food';
import { HOME_IDS, HOMES } from '../../rules/planters';
import { holds, ITEMS, listItems, type ItemId, type Items } from '../../rules/items';
import { MADE } from '../../rules/station';
import './dish-sorts.css';
import { linesOfFood } from './item-effects';
import { picture } from './pictures';

/** has: whether you have the book. learned: what you have learned about cooking. rose: the level that you just reached, until a card said so. heard: called when any of this changes. */
export const cookbook = { book: EMPTY_BOOK as Book, has: false, learned: 0, rose: 0, heard: (): void => {}, /** Opens the bag at this page. */ show: (): void => {} };
export const knowsDish = (id: DishId) => cookbook.book.made.includes(id) || cookbook.book.pages.includes(id);

export const mixOf = (id: DishId): Items => { const all: { [I in Ingredient]?: number } = {}; for (const one of DISHES[id].mix) all[one] = (all[one] ?? 0) + 1; return all; };
/** Where to find out about a dish that nobody knows yet. */
export function whereToFind(id: DishId): string {
  const { page } = DISHES[id];
  if (DISHES[id].special) return 'A Starlit Fruit goes in. Try it with two different berries.';
  return isPlatter(id) ? 'Three of the same thing.' : page ? `Its page may turn up ${page === 'forest' || page === 'hollow' ? `while you explore ${PLACES[page]}` : `after you beat ${PLACES[page]}`}. Or guess the mix yourself.` : 'No page tells of this one. Try things out!';
}

// ---- finding a dish, in the book and in the bag ----
const EFFECTS: readonly (readonly [string, readonly (BuffId | 'heals')[]])[] = [
  ['Fighting', ['crits', 'rages', 'quick']], ['Staying alive', ['hearts', 'armor', 'saves', 'steady', 'mends', 'heals']], ['Dash and energy', ['dash', 'flow']], ['Finding and exploring', ['shows', 'leads', 'luck', 'glows', 'hides']],
];
const SORTS = { all: 'All', effect: 'Effect', region: 'Region', plant: 'Plant' } as const;
/** How the dishes are sorted now, everywhere, and for `plant` which one. */
const sorted: { by: keyof typeof SORTS; plant: Ingredient } = { by: 'effect', plant: 'dewberry' };
/** What a dish is mostly about: the plant that is in it twice or more, or all of them. */
const mainOf = (id: DishId): readonly Ingredient[] => { const { mix } = DISHES[id], twice = mix.filter((one, i) => mix.indexOf(one) !== i); return twice.length ? twice : mix; };
const effectOf = (plant: Ingredient): BuffId | 'heals' | null => (plant === 'starberry' ? 'heals' : plant === 'starlit_fruit' ? null : BUFF_OF[plant]);
/** The parts of the list, each with its dishes. A dish that is about several things is in each part that it fits. */
function parts(): readonly (readonly [title: string, dishes: readonly DishId[]])[] {
  const { by, plant } = sorted, about = (fits: (one: Ingredient) => boolean) => DISH_IDS.filter(id => mainOf(id).some(fits));
  if (by === 'effect') return [...EFFECTS.map(([title, ids]) => [title, about(one => { const effect = effectOf(one); return effect !== null && ids.includes(effect); })] as const), ['Starlit', DISH_IDS.filter(id => DISHES[id].special)] as const];
  if (by === 'region') return HOME_IDS.map(home => [HOMES[home].name, about(one => HOMES[home].loves.some(crop => crop === one))]);
  // What is in a dish that nobody knows yet stays a riddle.
  if (by === 'plant') return [['', DISH_IDS.filter(id => knowsDish(id) && DISHES[id].mix.includes(plant))]];
  return [['', DISH_IDS]];
}
export function sortBar(): string {
  const { by, plant } = sorted;
  return `<div class="sort-by" role="group" aria-label="Sort dishes">${Object.entries(SORTS).map(([id, title]) => `<button type="button" data-sort="${id}" data-at="sort-${id}" aria-pressed="${id === by}">${title}</button>`).join('')}</div>${by === 'plant' ? `<div class="sort-plants" role="group" aria-label="Choose a plant">${INGREDIENTS.map(id => `<button type="button" data-plant="${id}" data-at="plant-${id}" aria-pressed="${id === plant}" aria-label="${ITEMS[id].name}">${picture(id, false, true)}</button>`).join('')}</div>` : ''}`;
}
/** ids: in which order. button: how one of them is drawn. */
export function sortedDishes(ids: readonly DishId[], button: (id: DishId) => string): string {
  const { by, plant } = sorted, more = DISH_IDS.filter(id => !knowsDish(id) && DISHES[id].mix.includes(plant)).length;
  return parts().filter(([, of]) => of.length).map(([title, of]) => `${title ? `<h4 class="sort-title">${title}</h4>` : ''}${ids.filter(id => of.includes(id)).map(button).join('')}`).join('')
    + (by === 'plant' ? `<p class="sort-more">${more ? `${more} ${more === 1 ? 'dish' : 'dishes'} with ${ITEMS[plant].name} still to find.` : `You know every dish with ${ITEMS[plant].name}.`}</p>` : '');
}
/** Whether this click chose how to sort. Then whoever shows the dishes draws them again. */
export function sortClick(target: Element): boolean {
  const { sort, plant } = target.closest<HTMLElement>('[data-sort], [data-plant]')?.dataset ?? {};
  if (sort && Object.hasOwn(SORTS, sort)) { sorted.by = sort as keyof typeof SORTS; return true; }
  if (isIngredient(plant)) { sorted.plant = plant; return true; }
  return false;
}

const percent = (part: number) => Math.round(part * 100);
/** Your cooking level with a bar that fills up toward the next one, and how often you make a boosted dish. step: at a station of this step, or null for what your level brings anywhere. */
export function cookSign(step: number | null): string {
  const { learned } = cookbook, level = cookLevel(learned), { name, from, boost } = COOKS[level - 1]!, next = COOKS[level], full = next ? (learned - from) / (next.from - from) : 1;
  const says = step !== null ? `${percent(boostOf(step, learned))} in 100 dishes boosted` : boost ? `${percent(boost)} more in 100 dishes boosted` : 'Every new dish teaches you a lot';
  return `<div class="skill"><b aria-label="Cooking level ${level}">${level}</b><span>${name}</span><i role="img" aria-label="${next ? `${learned} of ${next.from} to the next level` : 'The highest level'}"><u style="width:${percent(full)}%"></u></i><small>${says}</small></div>`;
}
/** How long the card of a finished dish stays, in milliseconds, and longer when it tells something new. It has no buttons and lets every click through: the dish is in the bag already. */
export const CARD_MS = { plain: 3200, new: 5500 } as const;
/** Where the finished dish is. The server has put it there by the time this is asked, and lays it on the ground if the bag is full. */
export const whereDish = (bag: Readonly<Items>, item: ItemId) => `<p class="soft kept">${bag[item] ? `In your bag: ${bag[item]}` : 'Your bag is full, so it lies beside you.'}</p>`;
/** Says once that you reached a new level, or nothing. */
export function roseText(): string {
  const { rose } = cookbook;
  cookbook.rose = 0;
  return rose ? `You’re a ${COOKS[rose - 1]!.name.toLowerCase()} now! Boosted dishes come out more often.` : '';
}

function details(id: DishId, bag: Readonly<Items>, cross: string, tick: string): string {
  const knows = knowsDish(id), rows = listItems(mixOf(id)).map(([item, wanted]) => { const have = bag[item] ?? 0, enough = have >= wanted; return `<li class="${enough ? 'enough' : ''}" data-tip="${item}">${picture(item)}<span>${ITEMS[item].name}</span><b>${have}/${wanted}</b><i>${enough ? tick : ''}</i></li>`; }).join('');
  return `<article class="makes ${knows ? '' : 'unknown'}" data-of="${id}"><button type="button" class="back" data-at="back" data-back aria-label="Back to all dishes">${cross}</button>
    <header>${picture(id)}<div><h3>${knows ? ITEMS[id].name : '? ? ?'}</h3><p>${knows ? `Made ${MADE[DISHES[id].how]}` : 'Not in your book yet'}</p></div></header>
    ${knows ? `<div class="tells"><div class="tip-text">${isFood(id) ? linesOfFood(id).map(line => `<p>${line}</p>`).join('') : ''}</div><ul>${rows}</ul></div>` : ''}
    <p class="where">${!knows ? whereToFind(id) : holds(bag, mixOf(id)) ? 'You have everything. Make it at a cooking station.' : 'Make it at a cooking station.'}</p></article>`;
}
export function cookingPage(bag: Readonly<Items>, shown: DishId | null, cross: string, tick: string): string {
  const ids = [...DISH_IDS].sort((a, b) => Number(knowsDish(b)) - Number(knowsDish(a)));
  const pocket = (id: DishId) => {
    const knows = knowsDish(id);
    return `<button type="button" class="pocket ${knows ? holds(bag, mixOf(id)) ? 'ready' : '' : 'unknown'} ${shown === id ? 'picked' : ''}" data-at="dish-${id}" data-dish="${id}" aria-pressed="${shown === id}">${picture(id)}<span>${knows ? ITEMS[id].name : '?'}</span></button>`;
  };
  return `<section class="recipes dishes whole-names ${shown ? 'opened' : ''}"><div class="top"><h2>Cooking</h2>${cookSign(null)}<div class="sorts">${sortBar()}</div></div><div class="pockets">${sortedDishes(ids, pocket)}</div>${shown ? details(shown, bag, cross, tick) : '<p class="makes none">Click a dish to see what goes in.</p>'}</section>`;
}
