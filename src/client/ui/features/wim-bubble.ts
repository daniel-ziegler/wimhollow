// The bubble that Wim speaks in, wherever it is.
import type { WimSays } from '../../../rules/features/wim';
import { itemInfo } from '../../../rules/items';
import type { Clear } from '../../keep-clear';
import { RIGHT, UP } from '../../view/ruin/picture';
import { picture } from '../pictures';
import type { App } from './screen';
import './wim.css';

/** Room between the bubble and the edge of the screen, in points. */
const EDGE = 10;

/** What it says, and what you still need for it: a picture and a count of each, and only for the first one how to get it. */
export function fillBubble(bubble: HTMLElement, { text, needs }: WimSays) {
  bubble.innerHTML = '<p></p>';
  bubble.firstElementChild!.textContent = text;
  if (needs.length) {
    const list = document.createElement('ul');
    list.innerHTML = needs.map(({ item, have, of }) => `<li title="${itemInfo(item).name}">${picture(item)}<i>${have}/${of}</i></li>`).join('');
    const { item, how } = needs[0]!, first = document.createElement('p');
    first.className = 'how'; first.textContent = `${itemInfo(item).name}: ${how.charAt(0).toLowerCase()}${how.slice(1)}`;
    bubble.append(list, first);
  }
}

/** How far the bubble leans away from you, so that it doesn't hide you: a share of half its width. */
const LEANS = 0.5;

/** Room between the bubble and what it keeps clear of, and how far its tip stays from its corners, in points. */
const GAP = 4, CORNER = 22;

/** Puts what Wim says over it. On a small screen it moves in from the edges, and its tip stays over Wim. It never covers `clear`: it moves to the side of that, or above it where there is no room. */
export function overWim(app: App, bubble: HTMLElement, over: { x: number; y: number; z: number }, clear: Clear | null = null) {
  const { x, y } = app.onScreen(over), half = bubble.offsetWidth / 2;
  app.pin(bubble, over);
  const me = app.game.position, lean = (app.onScreen({ x: me.x, y: over.y, z: me.z }).x > x ? -1 : 1) * half * LEANS;
  let aside = Math.max(EDGE + half - x, Math.min(innerWidth - EDGE - half - x, lean));
  const tall = bubble.offsetHeight; let down = Math.max(0, EDGE + tall - y);
  if (clear) {
    const corner = (side: number, up: number) => app.onScreen(clear.at.clone().addScaledVector(RIGHT, side * clear.half).addScaledVector(UP, up));
    const from = corner(-1, clear.high), to = corner(1, clear.low), left = from.x - GAP, right = to.x + GAP, top = from.y - GAP, bottom = to.y + GAP;
    if (x + aside + half > left && x + aside - half < right && y + down > top && y + down - tall < bottom) {
      const most = Math.max(0, half - CORNER), room = [left - half - x, right + half - x].filter(a => Math.abs(a) <= most && x + a - half >= EDGE && x + a + half <= innerWidth - EDGE).sort((a, b) => Math.abs(a - aside) - Math.abs(b - aside))[0];
      if (room !== undefined) aside = room; else down = top - tall >= EDGE ? top - y : bottom + tall - y;
    }
  }
  bubble.style.marginTop = `${down.toFixed(1)}px`;
  bubble.style.marginLeft = `${aside.toFixed(1)}px`; bubble.style.setProperty('--tip', `${(-aside).toFixed(1)}px`);
}
