// What an open storage chest shows in its window beside your bag. bag.ts opens it there and moves things between the two, with the same pockets, dragging and tooltips.
import { contents, matching } from '../../../rules/features/storage';
import { isLoose, ITEMS, listItems, stackOf, stacksOf, type ItemId, type Items } from '../../../rules/items';
import type { Bar } from '../../../rules/slots';
import type { Thing } from '../../../rules/things';
import { isSeed } from '../../../rules/items';
import { picture } from '../pictures';
import type { Lying } from '../places';
import './chest-window.css';
import './wim.css';

/** For the storage screen, which hears from the rules: bag.ts fills these in. */
export const chestWindow: { /** The chest that is open. */ on: number | null; toggle(id: number): void; says(text: string): void; close(): void } = { on: null, toggle() {}, says() {}, close() {} };

/** Empty pockets are shown up to this many, and then always a few more, because a chest never gets full. */
const POCKETS = 15, ROW = 5;
/** Wim, small: a pale flame of light with two wings, and no face. */
const WIM = '<svg class="wim" viewBox="0 0 48 48" aria-hidden="true" stroke="#5f9fd8" stroke-width="2" stroke-linejoin="round"><path d="M18 28C10 28 4 23 3 15c8 0 14 4 16 10ZM30 28c8 0 14-5 15-13-8 0-14 4-16 10Z" fill="#a6d6ff"/><path d="M25 3c1 8 10 13 10 25 0 9-5 16-11 16S13 37 13 28c0-7 5-10 7-15 2 2 3 4 3 6 3-4 4-10 2-16Z" fill="#d8f0ff"/><path d="M24 24c1 4 4 6 4 11 0 4-2 6-4 6s-4-2-4-6c0-5 3-7 4-11Z" fill="#fff" stroke="none"/></svg>';

export interface Shelf { item: ItemId; count: number; nth: number }
/** One for each stack, as in the bag. */
export const shelvesOf = (inside: Items, order: (a: ItemId, b: ItemId) => number): Shelf[] => listItems(inside).sort(([a], [b]) => order(a, b)).flatMap(([item, has]) => {
  const all = stacksOf(item, has), size = stackOf(item);
  return Array.from({ length: all }, (_, nth) => ({ item, nth, count: isLoose(item) && !isSeed(item) ? (nth < all - 1 ? size : has - (all - 1) * size) : has }));
});

/** What Wim says, and the buttons. */
const foot = (says: string | null, fits: Items, has: boolean, more = '') => `${says ? `<div class="wim-line" role="status">${WIM}<p>${says.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p></div>` : ''}
    <footer><button type="button" data-at="match" data-match ${listItems(fits).length ? '' : 'disabled'} title="Puts everything in that this chest already has some of">Put matching in</button><button type="button" data-at="all" data-all ${has ? '' : 'disabled'}>Take all</button>${more}</footer>`;
export function chestPage(chest: Thing, bag: Readonly<Items>, bar: Bar, order: (a: ItemId, b: ItemId) => number, picked: { item: ItemId; nth?: number } | null, says: string | null): string {
  const shelves = shelvesOf(contents(chest), order), pockets = Math.max(POCKETS, Math.ceil((shelves.length + 1) / ROW) * ROW), fits = matching(chest, bag, bar);
  return `<section class="stored whole-names">
    <div class="pockets">${shelves.map(({ item, count, nth }) => `<button type="button" class="pocket ${picked?.item === item && picked.nth === nth ? 'picked' : ''}" data-at="stored-${item}${nth || ''}" data-stored="${item}" data-nth="${nth}" data-tip="${item}" aria-label="${ITEMS[item].name}, ${count}">${picture(item)}<b class="count">${count}</b><span>${ITEMS[item].name}</span></button>`).join('')}${'<div class="pocket none"></div>'.repeat(pockets - shelves.length)}</div>
    ${foot(says, fits, shelves.length > 0)}</section>`;
}
/** The chest where everything stays in its pocket (neat.ts). */
export const neatChest = (chest: Thing, bag: Readonly<Items>, bar: Bar, cells: readonly (Lying | null)[], says: string | null): string => `<section class="stored whole-names">
    <div class="pockets">${cells.map((c, i) => (c ? `<button type="button" class="pocket" data-at="stored-${i}" data-cell="${i}" data-stored="${c.item}" data-nth="${c.nth}" data-tip="${c.item}" aria-label="${ITEMS[c.item].name}, ${c.count}">${picture(c.item)}${isLoose(c.item) || c.count > 1 ? `<b class="count">${c.count}</b>` : ''}<span>${ITEMS[c.item].name}</span></button>` : `<div class="pocket none" data-cell="${i}"></div>`)).join('')}</div>
    ${foot(says, matching(chest, bag, bar), cells.some(Boolean), '<button type="button" data-at="tidy-chest" data-tidy="chest" title="Sorts the chest by kind">Sort</button>')}</section>`;
