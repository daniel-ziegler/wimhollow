// What an open storage chest shows in its window beside your bag. bag.ts opens it there and moves things between the two, with the same pockets, dragging and tooltips.
import { matching } from '../../../rules/features/storage';
import { isLoose, isSeed, ITEMS, listItems, stackOf, stacksOf, takesSpace, type ItemId, type Items } from '../../../rules/items';
import type { Bar } from '../../../rules/slots';
import type { Thing } from '../../../rules/things';
import { crateLook } from '../crate-look';
import { picture } from '../pictures';
import { rareMark } from '../rare-look';
import type { Lying } from '../places';
import './chest-window.css';
import './crate.css';
import './wim.css';

/** For the storage screen, which hears from the rules: bag.ts fills these in. */
export const chestWindow: { /** The chest that is open. */ on: number | null; toggle(id: number): void; says(text: string): void; /** Something short about what a button just did. */ notes(text: string): void; close(): void } = { on: null, toggle() {}, says() {}, notes() {}, close() {} };

/** Wim, small: a pale flame of light with two wings, and no face. */
const WIM = '<svg class="wim" viewBox="0 0 48 48" aria-hidden="true" stroke="#5f9fd8" stroke-width="2" stroke-linejoin="round"><path d="M18 28C10 28 4 23 3 15c8 0 14 4 16 10ZM30 28c8 0 14-5 15-13-8 0-14 4-16 10Z" fill="#a6d6ff"/><path d="M25 3c1 8 10 13 10 25 0 9-5 16-11 16S13 37 13 28c0-7 5-10 7-15 2 2 3 4 3 6 3-4 4-10 2-16Z" fill="#d8f0ff"/><path d="M24 24c1 4 4 6 4 11 0 4-2 6-4 6s-4-2-4-6c0-5 3-7 4-11Z" fill="#fff" stroke="none"/></svg>';

export interface Shelf { item: ItemId; count: number; nth: number }
/** One for each stack, as large as those in the inventory of whoever looks: a chest only counts, so each sees their own stacks whole. */
export const shelvesOf = (inside: Items, order: (a: ItemId, b: ItemId) => number, mine?: Readonly<Items>): Shelf[] => listItems(inside).sort(([a], [b]) => order(a, b)).flatMap(([item, has]) => {
  const all = stacksOf(item, has, mine), size = stackOf(item, mine);
  return Array.from({ length: all }, (_, nth) => ({ item, nth, count: takesSpace(item) ? (nth < all - 1 ? size : has - (all - 1) * size) : has }));
});


/** What a button just did, for a moment. */
const noted = (note: string | null) => (note ? `<p class="crate-note" role="status">${note}</p>` : '');
const slotsOf = (cells: readonly (Lying | null)[]) => cells.map((c, i) => (c ? `<button type="button" class="pocket" data-at="stored-${i}" data-cell="${i}" data-stored="${c.item}"${rareMark(c.item)} data-nth="${c.nth}" data-tip="${c.item}" aria-label="${ITEMS[c.item].name}, ${c.count}">${picture(c.item)}${isLoose(c.item) || c.count > 1 ? `<b class="count">${c.count}</b>` : ''}<span>${ITEMS[c.item].name}</span></button>` : `<div class="pocket none" data-cell="${i}"></div>`)).join('');
const wimSays = (says: string | null) => (says ? `<div class="wim-line" role="status">${WIM}<p>${says.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p></div>` : '');
/** What "Put matching in" leaves with you although the chest has some of it, in words. null: nothing. */
export function staying(chest: Thing, bag: Readonly<Items>, bar: Bar): string | null {
  const goes = matching(chest, bag, bar), stay = listItems(matching(chest, bag, [], true)).filter(([item]) => !goes[item]), seeds = stay.some(([item]) => isSeed(item)), used = stay.some(([item]) => !isSeed(item));
  return seeds && used ? 'Seeds and what you use from the hotbar stay with you' : seeds ? 'Seeds stay with you' : used ? 'What you use from the hotbar stays with you' : null;
}
const deeds = (chest: Thing, bag: Readonly<Items>, bar: Bar, cells: readonly (Lying | null)[]) => `<button type="button" data-at="match" data-match ${listItems(matching(chest, bag, bar)).length || staying(chest, bag, bar) ? '' : 'disabled'} title="Puts everything in that this chest already has some of">Put matching in</button><button type="button" data-at="all" data-all ${cells.some(Boolean) ? '' : 'disabled'}>Take all</button><button type="button" data-at="tidy-chest" data-tidy="chest" title="Sorts the chest by kind">Sort</button>`;

/** The chest: its pockets, where each thing stays in its own, what Wim says, and the buttons. */
export const chestPage = (chest: Thing, bag: Readonly<Items>, bar: Bar, cells: readonly (Lying | null)[], says: string | null, note: string | null): string => `<section class="stored whole-names">
    <div class="pockets">${slotsOf(cells)}</div>
    ${wimSays(says) || noted(note)}
    <footer>${deeds(chest, bag, bar, cells)}</footer></section>`;
/** The same above the small inventory: nine slots in a row, in a box of its own. */
export const crateOf = (chest: Thing, bag: Readonly<Items>, bar: Bar, cells: readonly (Lying | null)[], says: string | null, note: string | null, shut: string): string => `<section class="crate" data-crate="${crateLook.is}"><u></u><i></i><i></i><i></i><i></i>
    <header>${picture('storage_chest', false, true)}<h2><span>Storage </span>chest</h2>${deeds(chest, bag, bar, cells)}${shut}</header>
    <div class="pockets">${slotsOf(cells)}</div>${wimSays(says) || noted(note)}</section>`;
