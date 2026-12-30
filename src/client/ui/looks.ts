// Looks for the menus and the bars, on trial with the page of gear-top.ts (/?test=gear-on-top). Tobias and Becca picked the Satchel, and today's stays for comparison. Wim's light and Night cloth are still in the css, for whoever wants them back.
import { gearTop } from './gear-top-on';
import { kept } from './pane';
import './looks.css';
import './looks-more.css';

const LOOKS = [['linen-paint', 'Satchel, painted'], ['linen', 'Satchel, the first'], ['', 'Today']] as const;
const KEY = 'menu-look', stored = kept.read<string>(KEY);
let chosen: string = LOOKS.find(([id]) => id === stored)?.[0] ?? 'linen-paint';
/** Marks the page with the look, or with none while the pages of before are on. */
export const showLook = () => { if (gearTop.on && chosen) document.documentElement.dataset.look = chosen; else delete document.documentElement.dataset.look; };
export const hasLook = () => gearTop.on && chosen !== '';
export function chooseLook(id: string) {
  // On a phone there is only room for the one that is on, and a tap goes to the next.
  const at = LOOKS.findIndex(([other]) => other === id);
  chosen = id === chosen && innerWidth <= 760 ? LOOKS[(at + 1) % LOOKS.length]![0] : id;
  kept.write(KEY, chosen);
}
export const lookButtons = () => `<div class="looks"><b>Look</b>${LOOKS.map(([id, name]) => `<button type="button" data-menu-look="${id}" aria-pressed="${id === chosen}">${name}</button>`).join('')}</div>`;
