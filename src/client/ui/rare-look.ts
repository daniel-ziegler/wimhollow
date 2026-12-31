// How a rare thing stands out wherever it lies: in the bag, in a chest, in the hotbar, on its card and in the line that says you found it: a light tile in its color, with its stone.
// Its color and its stone are those of the four steps in find-rank.ts, so a new find has them by itself. The stone has another shape for each step, so nobody needs the color to tell them apart.
import type { ItemId } from '../../rules/items';
import { TEST } from '../address';
import { RARITY_WORDS } from '../../rules/rare';
import { gearTop } from './gear-top-on';
import { chooseCarried, chooseCrate, menuButtons } from './menus-on';
import { showLook } from './looks';
import { rareLook, rareNow } from './rare-now';
import './rare-look.css';

const marks = () => { showLook(); rareLook.on = gearTop.on; if (rareLook.on) document.documentElement.dataset.rareLook = 'tile'; else delete document.documentElement.dataset.rareLook; };
marks();
/** For the pocket or slot that holds it. */
export const rareMark = (item: ItemId | null): string => { const rank = item && rareNow(item); return rank ? ` data-rare="${rank}"` : ''; };
export const rareWords = (item: ItemId): string | null => { const rank = rareNow(item); return rank && RARITY_WORDS[rank]; };

/** On the page for trying the menus (/?test=gear-on-top): what you carry and how many slots you have, at the top. redraw: draws the bag, the chest and the hotbar again. */
export function rareSwitch(redraw: () => void, ask: (carry: object) => void = () => {}) {
  marks();
  if (TEST !== 'gear-on-top') return { changed: marks };
  const element = document.createElement('div');
  element.id = 'rare-switch'; element.setAttribute('role', 'group'); element.setAttribute('aria-label', 'What you carry');
  const draw = () => { marks(); element.innerHTML = menuButtons(); };
  element.addEventListener('pointerdown', e => e.stopPropagation());
  element.addEventListener('click', e => {
    const { load, rows, crate } = (e.target as Element).closest('button')?.dataset ?? {}, carry = chooseCarried(load, rows);
    if (chooseCrate(crate)) { draw(); redraw(); return; }
    if (carry) { ask(carry); draw(); redraw(); }
  });
  document.body.append(element); draw();
  return { changed: draw };
}
