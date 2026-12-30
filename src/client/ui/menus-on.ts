// How the menus are organized, on trial with the page of gear-top.ts (/?test=gear-on-top).
// The inventory is only the rows above the hotbar (I), and there is no window for it. Where the other menus open is still open, so there are three arrangements to try. The choice goes away once Tobias has decided.
import { gearTop } from './gear-top-on';
import { kept } from './pane';

/** right: three buttons where the satchel was. tools: crafting and cooking beside the tools, the others at the right. bar: tabs on the hotbar itself. */
const WAYS = [['right', 'Buttons at the right'], ['tools', 'Crafting by your tools'], ['bar', 'Tabs on the hotbar']] as const;
export type Way = (typeof WAYS)[number][0];
const KEY = 'menus-way', stored = kept.read<string>(KEY);
const narrow = matchMedia('(max-width: 660px)');
let chosen: Way = WAYS.find(([id]) => id === stored)?.[0] ?? 'right';
export const menus = {
  /** Dishes are in the recipe book, outfits are with what you carry, and the professions have a menu of their own. */ get joined() { return gearTop.on; },
  /** The filters at the left of Recipes and Cooking, which Tobias took out. */ aside: false,
  /** Only the rows above the hotbar, without a window for the inventory. */ get small() { return gearTop.on; },
  /** A phone has no room beside the hotbar, so there it is always the tabs. */ get way(): Way { return narrow.matches ? 'bar' : chosen; },
};
export function chooseMenus(id: string) { chosen = WAYS.find(([way]) => way === id)?.[0] ?? chosen; kept.write(KEY, chosen); }
export const menuButtons = () => `<div class="menus"><b>Where menus open</b><span>${WAYS.map(([id, name]) => `<button type="button" data-menus="${id}" aria-pressed="${id === chosen}">${name}</button>`).join('')}</span></div>`;
