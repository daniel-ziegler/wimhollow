// What someone has for the first time ever: a small orange dot and a soft orange glow, in the inventory, on the bar while the inventory is open, and among the patches.
// It goes for good as soon as the mouse is on it, or a finger touches it. bag.ts says what is new.
import type { ItemId } from '../../rules/items';
import './new-items.css';

export const newItems = new Set<ItemId>();
/** For the button of an item, as HTML. */
export const newMark = (item: ItemId | null): string => (item && newItems.has(item) ? ` data-new="${item}"` : '');

let mouseAt = '';
const looks = (e: PointerEvent) => {
  const item = e.target instanceof Element && e.target.closest<HTMLElement>('[data-new]')?.dataset.new;
  if (!item) return;
  newItems.delete(item as ItemId);
  // Taken off right here instead of drawing all again, so that a click that has just begun still lands.
  for (const on of document.querySelectorAll(`[data-new="${item}"]`)) { on.removeAttribute('data-new'); on.classList.add('was-new'); }
};
// What opens under a resting mouse isn't looked at yet.
document.addEventListener('pointerover', e => { const at = `${e.clientX} ${e.clientY}`, moved = at !== mouseAt; mouseAt = at; if (moved && e.pointerType === 'mouse') looks(e); });
document.addEventListener('pointerdown', looks, true);
