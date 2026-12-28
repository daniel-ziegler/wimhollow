// The Cooking page of the bag: every dish that you know, with what goes in and how much of it you have, and the shapes of those that you still have to find.
// It comes with the recipe book, see giveBook in rules/features/cooking.ts. ui/features/cooking.ts hears from the server, and ui/features/bag.ts shows the page.
import { boostOf, cookLevel, COOKS } from '../../rules/cooks';
import { DISH_IDS, DISHES, EMPTY_BOOK, isPlatter, PLACES, type Book, type DishId, type Ingredient } from '../../rules/dishes';
import { isFood } from '../../rules/food';
import { holds, ITEMS, listItems, type ItemId, type Items } from '../../rules/items';
import { MADE } from '../../rules/station';
import { linesOfFood } from './item-effects';
import { asksInShort, clueRow, wantedDish } from './asks';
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
  const knows = knowsDish(id), wanted = wantedDish(id), rows = listItems(mixOf(id)).map(([item, wanted]) => { const have = bag[item] ?? 0, enough = have >= wanted; return `<li class="${enough ? 'enough' : ''}" data-tip="${item}">${picture(item)}<span>${ITEMS[item].name}</span><b>${have}/${wanted}</b><i>${enough ? tick : ''}</i></li>`; }).join('');
  return `<article class="makes ${knows ? '' : 'unknown'}" data-of="${id}"><button type="button" class="back" data-at="back" data-back aria-label="Back to all dishes">${cross}</button>
    <header>${picture(id)}<div><h3>${knows || wanted ? ITEMS[id].name : '? ? ?'}</h3><p>${knows ? `Made ${MADE[DISHES[id].how]}` : 'Not in your book yet'}</p></div></header>
    ${knows ? `<div class="tells"><div class="tip-text">${isFood(id) ? linesOfFood(id).map(line => `<p>${line}</p>`).join('') : ''}</div><ul>${rows}</ul></div>` : ''}
    ${wanted ? `<div class="ondalo"><p>Ondalo asks for it: “${wanted.says}”</p>${knows ? '' : clueRow(id)}</div>` : ''}
    <p class="where">${!knows ? whereToFind(id) : holds(bag, mixOf(id)) ? 'You have everything. Make it at a cooking station.' : 'Make it at a cooking station.'}</p></article>`;
}
export function cookingPage(bag: Readonly<Items>, shown: DishId | null, cross: string, tick: string): string {
  const ids = [...DISH_IDS].sort((a, b) => Number(knowsDish(b)) - Number(knowsDish(a)));
  const pocket = (id: DishId) => {
    const knows = knowsDish(id);
    return `<button type="button" class="pocket ${knows ? holds(bag, mixOf(id)) ? 'ready' : '' : 'unknown'} ${shown === id ? 'picked' : ''}" data-at="dish-${id}" data-dish="${id}" aria-pressed="${shown === id}">${picture(id)}<span>${knows || wantedDish(id) ? ITEMS[id].name : '?'}</span>${wantedDish(id) ? '<em>Wanted</em>' : ''}</button>`;
  };
  return `<section class="recipes dishes whole-names ${shown ? 'opened' : ''}"><div class="top"><h2>Cooking</h2>${cookSign(null)}</div><div class="pockets">${ids.map(pocket).join('')}</div>${shown ? details(shown, bag, cross, tick) : asksInShort(bag) || '<p class="makes none">Click a dish to see what goes in.</p>'}</section>`;
}
