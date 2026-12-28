// The search above the patches. It finds names, elements and every word that a tooltip says about them, such as "burn" or "dash".
import { ITEMS, type ItemId } from '../../../rules/items';
import { isPatch } from '../../../rules/patchwork';
import { NO_FILL } from '../no-fill';
import { kindLine, patchLines, tipBody } from '../tip';

const LENS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.8"/><path d="m15.5 15.5 5.5 5.5" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';
export const FIND = `<label class="search finds">${LENS}<input type="search" name="patch-filter" placeholder="Search" aria-label="Search your patches" title="Names, elements and what they do, such as burn or dash" ${NO_FILL} spellcheck="false" maxlength="30"></label>`;

/** Only the words, without tags and drawings. The end of a line parts two words. */
const plain = (html: string) => html.replace(/<svg.*?<\/svg>/gs, ' ').replace(/<\/(p|div|li|h2|h3|dt|dd|small|b)>/g, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').toLowerCase();
const wordsOf = (search: string) => search.toLowerCase().split(/\s+/).filter(Boolean);
/** Those with every word of the search, and first the ones that have it in their name. All of them without a search. */
export function found<T extends { item: ItemId }>(all: readonly T[], search: string): T[] {
  const words = wordsOf(search), named = ({ item }: T) => words.every(w => ITEMS[item].name.toLowerCase().includes(w));
  if (!words.length) return [...all];
  const some = all.filter(one => { const { item } = one, text = `${ITEMS[item].name.toLowerCase()} ${plain(isPatch(item) ? `${kindLine(item)} ${patchLines(item)}` : tipBody(item))}`; return words.every(w => text.includes(w)); });
  return [...some.filter(named), ...some.filter(one => !named(one))];
}
