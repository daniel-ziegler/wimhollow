// How the menus are organized, on trial with the page of gear-top.ts (/?test=gear-on-top).
// The inventory is only the rows above the hotbar (I), and there is no window for it. All other menus are the tabs of one window, behind one button at the right of the hotbar (P), which begins with the Patchwork. Each tab has a key of its own too.
import { gearTop } from './gear-top-on';

const narrow = matchMedia('(max-width: 660px)');
export const menus = {
  /** Dishes are in the recipe book, outfits are with what you carry, and the professions have a menu of their own. */ get joined() { return gearTop.on; },
  /** The filters at the left of Recipes and Cooking, which Tobias took out. */ aside: false,
  /** Only the rows above the hotbar, without a window for the inventory. The hotbar is one bar of nine: what you wear in four round places, and five for anything else. */ get small() { return gearTop.on; },
  /** What you wear lies on the same strap as the five slots, and not on a belt of its own. */ strap: false,
  /** A phone has no room beside the hotbar, so the button is a tab on its edge there. */ get onEdge() { return narrow.matches; },
};
/** On a phone there is only room for the one that is on, and a tap goes to the next. */
const next = <T extends string | number>(all: readonly (readonly [T, string])[], now: T, id: T): T => (id === now && innerWidth <= 760 ? all[(all.findIndex(([other]) => other === now) + 1) % all.length]![0] : id);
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
const GEAR = [['belt', 'On its own belt'], ['strap', 'On one strap']] as const;
export const chooseGear = (way: string) => { menus.strap = next(GEAR, menus.strap ? 'strap' : 'belt', way as 'belt' | 'strap') === 'strap'; };
export const menuButtons = () => `<div class="menus">${choices('Your gear', GEAR, menus.strap ? 'strap' : 'belt', 'gearway')}${choices('What you carry', LOADS, carries.load, 'load')}${choices('Slots above the hotbar', ROWS, carries.rows, 'rows', 'in-row')}</div>`;
