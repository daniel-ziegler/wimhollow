// The two small sections above the slots of the inventory: the seed bag, and what belongs to the story and is always with you, such as the Needle. Tobias asked for both on 31 December 2026.
// Each shows the three that you need most right now, and a click on its icon shows all of them.
import { listItems, type ItemId, type Items } from '../../rules/items';
import { kept } from './pane';

/** So many show at once, and so many last used ones are remembered. */
const SHOWS = 3, REMEMBERS = 24;
/** Where nothing else decides, what people use all the time comes first. */
const USUAL: readonly ItemId[] = ['needle', 'recipe_book', 'spirit_whistle'];
export type Section = 'seeds' | 'story';

/** What you used, got or planted last, the newest first, on this browser. */
let touched = kept.read<ItemId[]>('last-touched') ?? [];
/** Looks at what changed in the bag. before: null when you have just arrived, which says nothing. */
export function noteTouched(before: Readonly<Items> | null, now: Readonly<Items>) {
  if (!before) return;
  const changed = [...new Set([...listItems(before), ...listItems(now)].map(([item]) => item))].filter(item => (before[item] ?? 0) !== (now[item] ?? 0));
  if (changed.length) kept.write('last-touched', touched = [...changed, ...touched.filter(item => !changed.includes(item))].slice(0, REMEMBERS));
}
/** The three that matter most: what your goals ask for, with the one you follow first, then what you used last, then what you have most of. They stay in the order that the whole section has. */
export function topThree(all: readonly ItemId[], asked: readonly ItemId[], have: (item: ItemId) => number): ItemId[] {
  const place = (list: readonly ItemId[], item: ItemId) => { const at = list.indexOf(item); return at < 0 ? Infinity : at; };
  const by = (list: readonly ItemId[], a: ItemId, b: ItemId) => { const x = place(list, a), y = place(list, b); return x === y ? 0 : x - y; };
  const best = new Set([...all].sort((a, b) => by(asked, a, b) || by(touched, a, b) || by(USUAL, a, b) || have(b) - have(a)).slice(0, SHOWS));
  return all.filter(item => best.has(item));
}
/** An old key with a leaf, for what belongs to the story. */
export const STORY_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7.6" cy="8" r="4.4"/><path d="m10.8 11.2 8.7 8.7M16.2 16.6l2.3-2.3M18.6 19l1.9-1.9"/><path d="M7.6 6.4v3.2M6 8h3.2" stroke-width="1.7"/></svg>';
