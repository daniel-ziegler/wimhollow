// Pictures of the items for bags and menus. A file in items/ is found by its name: `<item id>.webp`, and `<item id>-line.webp`
// for the white outline that an unmade recipe shows.
import { isWire } from './wire';
import { threadLevel } from '../../rules/golden-thread';
import { ITEMS, type ItemId } from '../../rules/items';
import { isDelicious, isExquisite, isShining } from '../../rules/dishes';
import { isPatch, layers } from './kinds';

const FILES = import.meta.glob('./items/*.webp', { eager: true, import: 'default' });
/** A better dish has the picture of the plain one, and a shine over it. */
const file = (name: string) => FILES[`./items/${name.replace(/^(shining|delicious|exquisite)_/, '').replace(/^golden_thread_\d+/, 'golden_thread')}.webp`] as string | undefined;

/** Whether pictures show what kind of thing an item is. Only in worlds with gear. */
let kinds = false;
export const showKinds = (on: boolean) => { kinds = on; };
const NOTHING = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'/%3E";

/** What an item looks like right now, for one that changes, such as a pail with water: another file, and what lies over its picture on the bar and in the bag. A feature says so here. */
export const NOW_LOOKS: { [I in ItemId]?: () => { file: string; over: string } } = {};
/** What lies over an item's picture where people keep it. */
export const overlay = (item: ItemId): string => (isShining(item) || isDelicious(item) || isExquisite(item) ? `<i class="dish-shine ${isExquisite(item) ? 'finest' : isDelicious(item) ? 'best' : ''}" aria-hidden="true"></i>` : threadLevel(item) ? `<i class="thread-level" aria-hidden="true">Lv ${threadLevel(item)}</i>` : NOW_LOOKS[item]?.().over ?? '');
/** Changes when any of them looks different. */
export const looksNow = (): string => Object.values(NOW_LOOKS).map(look => { const { file, over } = look(); return file + over; }).join();

/** The picture of an item as HTML. An item that has none yet shows its name. plain: without its kind, where that is said already. */
export function picture(item: ItemId, outline = false, plain = false): string {
  const src = (outline && file(`${item}-line`)) || (!outline && file(NOW_LOOKS[item]?.().file ?? item)) || file(item);
  // Until someone draws its outline, a pale picture says that nobody can make it yet. The outlines are white, and looks.css turns them dark on light tiles.
  const pale = outline && src && !file(`${item}-line`) ? ' pale' : outline && src ? ' line' : '';
  // Still one <img>, so that every list can size it as before: the picture and what is behind it are its background.
  const back = src && (isWire(item) || kinds && !plain) ? layers(item, src, outline) : null;
  if (back) return `<img class="${isPatch(item) ? 'patch' : 'marked'}${pale}" src="${NOTHING}" style="background:${back}" alt="" draggable="false">`;
  return src ? `<img ${pale && `class="${pale.trim()}" `}src="${src}" alt="" draggable="false">` : `<span class="no-picture">${ITEMS[item].name}</span>`;
}
const COPIES = import.meta.glob('./items/cloth/*.webp', { eager: true, import: 'default' });
/** Its picture on the patchwork: what people wear has a sewn copy there, in items/cloth/. Patches are cloth everywhere, because they are for nothing else. */
export const clothUrl = (item: ItemId): string | undefined => (COPIES[`./items/cloth/${item}.webp`] as string | undefined) ?? file(item);
/** Where it is, for a drawing of your own. Undefined if there is none yet. */
export const pictureUrl = (item: ItemId): string | undefined => file(item);
/** The lantern that is only lent, which is no item. */
export const LANTERN = file('lent-lantern')!;
export const SATCHEL = file('satchel')!;
