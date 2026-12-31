// The Items page with gear at the top and one card with a button, on trial: /?test=gear-on-top, or in dev mode by its button. bag.ts draws the list and does what the button says.
import { ITEMS, type ItemId } from '../../rules/items';
import { changePage, gearTop } from './gear-top-on';
import { picture } from './pictures';
import { rareMark } from './rare-look';
import { bodyNow, kindHtml, nowText } from './tip';
import { withWords } from './words';
import { menus } from './menus-on';
import './gear-top.css';

export { changePage, gearTop };
export const changeButton = () => (gearTop.offered && !(menus.joined && gearTop.on) ? `<button type="button" class="tidy change" data-at="change" data-change>${gearTop.on ? 'Page before' : 'New page'}</button>` : '');

/** What the card's button does. key: the key that does it too. then: what else comes of it. */
export interface CardDeed { text: string; key?: string; then?: string; /** It can't be done now, and `then` says why. */ off?: true; run(): void }
export const cardOf = (item: ItemId, deed: CardDeed | null) => { const { html, short, line } = bodyNow(item, false, nowText(item)), said = withWords(html, false, null, !line); return `<header><i${rareMark(item)}>${picture(item)}</i><div><h2>${ITEMS[item].name}</h2><p>${kindHtml(item)}</p></div></header>
  <div class="says tip-text">${short ? said.replace(/<p class="words">[\s\S]*?<\/p>$/, '') : said}${line}</div>
  ${deed ? `<footer><button type="button" class="do" data-at="deed" data-deed ${deed.off ? 'disabled' : ''}>${deed.key ? `<kbd>${deed.key}</kbd>` : ''}${deed.text}</button>${deed.then ? `<p>${deed.then}</p>` : ''}</footer>` : ''}`; };
