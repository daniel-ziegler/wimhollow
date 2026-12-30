// How the bag's pages are organized, on trial with the page of gear-top.ts (/?test=gear-on-top). Both choices go away once Tobias has decided.
// joined: four menus. Dishes are in the recipe book, outfits are with what you wear, and the professions have a menu of their own. Without it: the tabs of before.
// aside: the filters at the left of Recipes and Cooking. Without them there is a search and ways to sort.
import { gearTop } from './gear-top-on';
import { kept } from './pane';

const JOINED = 'menus-joined', ASIDE = 'menus-aside';
let joins = kept.read<boolean>(JOINED) ?? true, asides = kept.read<boolean>(ASIDE) ?? false;
export const menus = { get joined() { return gearTop.on && joins; }, get aside() { return gearTop.on && asides; } };
export function chooseMenus(what: string) {
  if (what === 'joined' || what === 'apart') { joins = what === 'joined'; kept.write(JOINED, joins); }
  else { asides = what === 'aside'; kept.write(ASIDE, asides); }
}
const row = (title: string, all: readonly (readonly [string, string, boolean])[]) => `<b>${title}</b><span>${all.map(([id, name, on]) => `<button type="button" data-menus="${id}" aria-pressed="${on}">${name}</button>`).join('')}</span>`;
export const menuButtons = () => `<div class="menus">${row('Menus', [['joined', 'Four menus', joins], ['apart', 'As before', !joins]])}${row('Recipes', [['sorted', 'Search and sort', !asides], ['aside', 'Filters at the left', asides]])}</div>`;
