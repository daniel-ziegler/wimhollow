// How a rare thing stands out wherever it lies: in the bag, in a chest, in the hotbar, on its card and in the line that says you found it. On trial with the page of gear-top.ts, in three looks to choose from (/?test=gear-on-top).
// Its color and its stone are those of the four steps in find-rank.ts, so a new find has them by itself. The stone has another shape for each step, so nobody needs the color to tell them apart.
import type { ItemId } from '../../rules/items';
import { TEST } from '../address';
import { findTry, rankOf, RANK_WORDS } from './find-rank';
import { gearTop } from './gear-top-on';
import { chooseCarried, chooseMenus, menuButtons } from './menus-on';
import { chooseLook, hasLook, lookButtons, showLook } from './looks';
import { kept } from './pane';
import './rare-look.css';

const LOOKS = [['tile', 'Colored tile'], ['frame', 'Colored frame'], ['stone', 'Stone behind it'], ['star', 'Star, as today']] as const;
type Look = (typeof LOOKS)[number][0];
const KEY = 'rare-look', stored = kept.read<string>(KEY);
let chosen: Look = LOOKS.find(([id]) => id === stored)?.[0] ?? 'tile';
/** What is on: the new looks have one way of their own, a light tile, which goes with the marks of the tile. */
const way = (): Look => (hasLook() ? 'tile' : chosen);
const marks = () => { showLook(); if (gearTop.on && way() !== 'star') document.documentElement.dataset.rareLook = way(); else delete document.documentElement.dataset.rareLook; };
/** The step of a rare thing while one of the looks is on. Null for everything else. */
export const rareNow = (item: ItemId) => (gearTop.on && way() !== 'star' ? rankOf(item) : null);
/** For the pocket or slot that holds it. */
export const rareMark = (item: ItemId | null): string => { const rank = item && rareNow(item); return rank ? ` data-rare="${rank}"` : ''; };
export const rareWords = (item: ItemId): string | null => { const rank = rareNow(item); return rank && RANK_WORDS[rank]; };

/** The switch at the top of the page for trying it, which goes away with the choice. redraw: draws the bag, the chest and the hotbar again. */
export function rareSwitch(redraw: () => void, ask: (carry: object) => void = () => {}) {
  marks();
  if (TEST !== 'gear-on-top') return { changed: marks };
  const element = document.createElement('div');
  element.id = 'rare-switch'; element.setAttribute('role', 'group'); element.setAttribute('aria-label', 'How rare things look');
  const draw = () => { marks(); element.hidden = !gearTop.on; element.innerHTML = `${lookButtons()}${menuButtons()}<b class="for-rare">Rare things</b>${LOOKS.map(([id, name]) => `<button type="button" data-look="${id}" aria-pressed="${id === chosen}">${name}</button>`).join('')}<button type="button" class="finds" data-finds>Show finds</button>`; };
  element.addEventListener('pointerdown', e => e.stopPropagation());
  element.addEventListener('click', e => {
    const { look, finds, menuLook, menus, load, rows } = (e.target as Element).closest('button')?.dataset ?? {};
    if (menuLook !== undefined) { chooseLook(menuLook); draw(); redraw(); }
    else if (menus) { chooseMenus(menus); draw(); redraw(); }
    else if (load !== undefined || rows !== undefined) { const carry = chooseCarried(load, rows); if (carry) ask(carry); draw(); redraw(); }
    else if (finds !== undefined) findTry.showAll();
    // On a phone there is only room for the one that is on, and a tap goes to the next.
    else if (look) { const at = LOOKS.findIndex(([id]) => id === look); chosen = look === chosen && innerWidth <= 760 ? LOOKS[(at + 1) % LOOKS.length]![0] : look as Look; kept.write(KEY, chosen); draw(); redraw(); }
  });
  document.body.append(element); draw();
  return { changed: draw };
}
