// How a rare thing stands out wherever it lies: in the bag, in a chest, in the hotbar, on its card and in the line that says you found it. On trial with the page of gear-top.ts, in three looks to choose from (/?test=gear-on-top).
// Its color and its stone are those of the four steps in find-rank.ts, so a new find has them by itself. The stone has another shape for each step, so nobody needs the color to tell them apart.
import type { ItemId } from '../../rules/items';
import { TEST } from '../address';
import { findTry, rankOf, RANK_WORDS } from './find-rank';
import { gearTop } from './gear-top-on';
import { kept } from './pane';
import './rare-look.css';

const LOOKS = [['tile', 'Colored tile'], ['frame', 'Colored frame'], ['stone', 'Stone behind it'], ['star', 'Star, as today']] as const;
type Look = (typeof LOOKS)[number][0];
const KEY = 'rare-look', stored = kept.read<string>(KEY);
/** Tobias has seen all four: the frame is the best of them for now, and the whole interface gets a new look anyway. So nobody is asked until there is something new to choose from. */
const ASKS: boolean = false;
let chosen: Look = (ASKS && LOOKS.find(([id]) => id === stored)?.[0]) || 'frame';
const marks = () => { if (gearTop.on && chosen !== 'star') document.documentElement.dataset.rareLook = chosen; else delete document.documentElement.dataset.rareLook; };
/** The step of a rare thing while one of the looks is on. Null for everything else. */
export const rareNow = (item: ItemId) => (gearTop.on && chosen !== 'star' ? rankOf(item) : null);
/** For the pocket or slot that holds it. */
export const rareMark = (item: ItemId | null): string => { const rank = item && rareNow(item); return rank ? ` data-rare="${rank}"` : ''; };
export const rareWords = (item: ItemId): string | null => { const rank = rareNow(item); return rank && RANK_WORDS[rank]; };

/** The switch at the top of the page for trying it, which goes away with the choice. redraw: draws the bag, the chest and the hotbar again. */
export function rareSwitch(redraw: () => void) {
  marks();
  if (!ASKS || TEST !== 'gear-on-top') return { changed: marks };
  const element = document.createElement('div');
  element.id = 'rare-switch'; element.setAttribute('role', 'group'); element.setAttribute('aria-label', 'How rare things look');
  const draw = () => { marks(); element.hidden = !gearTop.on; element.innerHTML = `<b>Rare things</b>${LOOKS.map(([id, name]) => `<button type="button" data-look="${id}" aria-pressed="${id === chosen}">${name}</button>`).join('')}<button type="button" class="finds" data-finds>Show finds</button>`; };
  element.addEventListener('pointerdown', e => e.stopPropagation());
  element.addEventListener('click', e => {
    const { look, finds } = (e.target as Element).closest('button')?.dataset ?? {};
    if (finds !== undefined) findTry.showAll();
    // On a phone there is only room for the one that is on, and a tap goes to the next.
    else if (look) { const at = LOOKS.findIndex(([id]) => id === look); chosen = look === chosen && innerWidth <= 760 ? LOOKS[(at + 1) % LOOKS.length]![0] : look as Look; kept.write(KEY, chosen); draw(); redraw(); }
  });
  document.body.append(element); draw();
  return { changed: draw };
}
