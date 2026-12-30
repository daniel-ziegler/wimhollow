// The Items page with gear at the top and one card with a button, on trial: /?test=gear-on-top, or in dev mode by its button. bag.ts draws the list and does what the button says.
import { ITEMS, type ItemId } from '../../rules/items';
import { TEST } from '../address';
import { DEV } from './features/screen';
import { kept } from './pane';
import { picture } from './pictures';
import { kindLine, nowText, tipBody } from './tip';
import { withWords } from './words';
import './gear-top.css';

const LAB = TEST === 'gear-on-top', KEY = 'gear-on-top';
/** offered: whether there is a button to change between this page and the one before. */
export const gearTop = { offered: LAB || DEV, on: LAB || (DEV && kept.read<boolean>(KEY) === true) };
export function changePage() { gearTop.on = !gearTop.on; if (!LAB) kept.write(KEY, gearTop.on); }
export const changeButton = () => (gearTop.offered ? `<button type="button" class="tidy change" data-at="change" data-change>${gearTop.on ? 'Page before' : 'New page'}</button>` : '');

/** What the card's button does. key: the key that does it too. then: what else comes of it. */
export interface CardDeed { text: string; key?: string; then?: string; run(): void }
export const cardOf = (item: ItemId, deed: CardDeed | null) => `<header><i>${picture(item)}</i><div><h2>${ITEMS[item].name}</h2><p>${kindLine(item)}</p></div></header>
  <div class="says tip-text">${withWords(`${tipBody(item, false)}${nowText(item)}`)}</div>
  ${deed ? `<footer><button type="button" class="do" data-at="deed" data-deed>${deed.key ? `<kbd>${deed.key}</kbd>` : ''}${deed.text}</button>${deed.then ? `<p>${deed.then}</p>` : ''}</footer>` : ''}`;
