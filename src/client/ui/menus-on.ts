// How the menus are organized, on trial with the page of gear-top.ts (/?test=gear-on-top).
// The inventory is only the rows above the hotbar (I), and there is no window for it. Where the other menus open is still open, so there are three arrangements to try. The choice goes away once Tobias has decided.
import { gearTop } from './gear-top-on';
import { kept } from './pane';

/** right: three buttons where the satchel was. tools: crafting and cooking beside the tools, the others at the right. bar: tabs on the hotbar itself. */
const WAYS = [['one', 'Gear in the hotbar'], ['right', 'Buttons at the right'], ['tools', 'Crafting by your tools'], ['bar', 'Tabs on the hotbar']] as const;
export type Way = Exclude<(typeof WAYS)[number][0], 'one'>;
type Choice = (typeof WAYS)[number][0];
const KEY = 'menus-way', stored = kept.read<string>(KEY);
const narrow = matchMedia('(max-width: 660px)');
let chosen: Choice = WAYS.find(([id]) => id === stored)?.[0] ?? 'one';
export const menus = {
  /** Dishes are in the recipe book, outfits are with what you carry, and the professions have a menu of their own. */ get joined() { return gearTop.on; },
  /** The filters at the left of Recipes and Cooking, which Tobias took out. */ aside: false,
  /** Only the rows above the hotbar, without a window for the inventory. */ get small() { return gearTop.on; },
  /** A phone has no room beside the hotbar, so there it is always the tabs. */ get way(): Way { return narrow.matches ? 'bar' : chosen === 'one' ? 'right' : chosen; },
  /** One bar of nine: what you wear in four shaded slots, and five for anything else. The menus open at the right. */ get one() { return gearTop.on && chosen === 'one'; },
};
/** On a phone there is only room for the one that is on, and a tap goes to the next. */
const next = <T extends string | number>(all: readonly (readonly [T, string])[], now: T, id: T): T => (id === now && innerWidth <= 760 ? all[(all.findIndex(([other]) => other === now) + 1) % all.length]![0] : id);
export function chooseMenus(id: string) { chosen = next(WAYS, chosen, WAYS.find(([way]) => way === id)?.[0] ?? chosen); kept.write(KEY, chosen); }
/** What you carry while trying it. rows: how many Deeper Backpacks, each with a row of nine. */
const LOADS = [['few', 'A few things'], ['hours', 'After a few hours']] as const, ROWS = [[0, '18'], [1, '27'], [2, '36'], [3, '45']] as const;
const carries: { load: 'few' | 'hours'; rows: 0 | 1 | 2 | 3 } = { load: 'few', rows: 1 };
/** What to ask the rules for, once somebody pressed one of those. */
export function chooseCarried(load: string | undefined, rows: string | undefined): object | null {
  if (load !== undefined) return { load: carries.load = next(LOADS, carries.load, load as 'few' | 'hours') };
  if (rows !== undefined) return { rows: carries.rows = next(ROWS, carries.rows, Number(rows) as 0 | 1 | 2 | 3) };
  return null;
}
const choices = <T extends string | number>(name: string, all: readonly (readonly [T, string])[], now: T, data: string, is = '') => `<b>${name}</b><span class="${is}">${all.map(([id, text]) => `<button type="button" data-${data}="${id}" aria-pressed="${id === now}">${text}</button>`).join('')}</span>`;
export const menuButtons = () => `<div class="menus">${choices('Where menus open', WAYS, chosen, 'menus')}${choices('What you carry', LOADS, carries.load, 'load')}${choices('Slots above the hotbar', ROWS, carries.rows, 'rows', 'in-row')}</div>`;
