// Pictures of the items for bags and menus. A file in items/ is found by its name: `<item id>.webp`, and `<item id>-line.webp`
// for the white outline that an unmade recipe shows.
import { ITEMS, type ItemId } from '../../rules/items';

const FILES = import.meta.glob('./items/*.webp', { eager: true, import: 'default' });
const file = (name: string) => FILES[`./items/${name}.webp`] as string | undefined;

/** The picture of an item as HTML. An item that has none yet shows its name. */
export function picture(item: ItemId, outline = false): string {
  const src = (outline && file(`${item}-line`)) || file(item);
  return src ? `<img src="${src}" alt="" draggable="false">` : `<span class="no-picture">${ITEMS[item].name}</span>`;
}
/** Where it is, for a drawing of your own. Undefined if there is none yet. */
export const pictureUrl = (item: ItemId): string | undefined => file(item);
export const SATCHEL = file('satchel')!;
