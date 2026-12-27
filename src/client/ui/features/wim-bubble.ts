// The bubble that Wim speaks in, wherever it is.
import type { WimSays } from '../../../rules/features/wim';
import { itemInfo } from '../../../rules/items';
import { picture } from '../pictures';
import type { App } from './screen';
import './wim.css';

/** Room between the bubble and the edge of the screen, in points. */
const EDGE = 10;

/** What it says, and what you still need for it. */
export function fillBubble(bubble: HTMLElement, { text, needs }: WimSays) {
  bubble.innerHTML = '<p></p>';
  bubble.firstElementChild!.textContent = text;
  if (needs.length) {
    const list = document.createElement('ul');
    list.innerHTML = needs.map(({ item, have, of, how }) => `<li>${picture(item)}<span><b>${itemInfo(item).name} <i>${have}/${of}</i></b>${how}</span></li>`).join('');
    bubble.append(list);
  }
}

/** Puts what Wim says over it. On a small screen it moves in from the edges, and its tip stays over Wim. */
export function overWim(app: App, bubble: HTMLElement, over: { x: number; y: number; z: number }) {
  const { x, y } = app.onScreen(over), half = bubble.offsetWidth / 2;
  app.pin(bubble, over);
  const aside = Math.max(0, EDGE + half - x) - Math.max(0, x + half + EDGE - innerWidth);
  bubble.style.marginTop = `${Math.max(0, EDGE + bubble.offsetHeight - y).toFixed(1)}px`;
  bubble.style.marginLeft = `${aside.toFixed(1)}px`; bubble.style.setProperty('--tip', `${(-aside).toFixed(1)}px`);
}
