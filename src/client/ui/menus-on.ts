// How the menus are organized.
// The inventory is only the rows above the hotbar (I), and there is no window for it. All other menus are the tabs of one window, behind one button at the right of the hotbar (P), which begins with the Patchwork. Each tab has a key of its own too.
import { crateLook } from './crate-look';
import { gearTop } from './gear-top-on';

// The goals ask for this too, and their tests have no browser.
const narrow = globalThis.matchMedia?.('(max-width: 660px)');
export const menus = {
  /** Dishes are in the recipe book, outfits are with what you carry, and the professions have a menu of their own. */ get joined() { return gearTop.on; },
  /** The filters at the left of Recipes and Cooking, which Tobias took out. */ aside: false,
  /** Only the rows above the hotbar, without a window for the inventory. The hotbar is one bar of nine: what you wear in four round places, and five for anything else. */ get small() { return gearTop.on; },
  /** A phone has no room beside the hotbar, so the button is a tab on its edge there. */ get onEdge() { return narrow?.matches ?? false; },
};
/** On a phone there is only room for the one that is on, and a tap goes to the next. */
const next = <T extends string | number>(all: readonly (readonly [T, string])[], now: T, id: T): T => (id === now && innerWidth <= 760 ? all[(all.findIndex(([other]) => other === now) + 1) % all.length]![0] : id);
/** What you carry while trying it. rows: how many Deeper Backpacks, each with nine more slots. The numbers count all, the hotbar too. */
const LOADS = [['few', 'A few things'], ['hours', 'After a few hours']] as const, ROWS = [[0, '23'], [1, '32'], [2, '41'], [3, '50']] as const;
const carries: { load: 'few' | 'hours'; rows: 0 | 1 | 2 | 3 } = { load: 'few', rows: 0 };
/** What to ask the rules for, once somebody pressed one of those. */
export function chooseCarried(load: string | undefined, rows: string | undefined): object | null {
  if (load !== undefined) return { load: carries.load = next(LOADS, carries.load, load as 'few' | 'hours') };
  if (rows !== undefined) return { rows: carries.rows = next(ROWS, carries.rows, Number(rows) as 0 | 1 | 2 | 3) };
  return null;
}
/** The three looks of an open chest, until one is picked. */
const CHESTS = [['wood', '1'], ['lid', '2'], ['band', '3']] as const;
export function chooseCrate(look: string | undefined) { if (look === undefined) return false; crateLook.is = next(CHESTS, crateLook.is, look as 'wood' | 'lid' | 'band'); return true; }
const choices = <T extends string | number>(name: string, all: readonly (readonly [T, string])[], now: T, data: string, is = '') => `<b>${name}</b><span class="${is}">${all.map(([id, text]) => `<button type="button" data-${data}="${id}" aria-pressed="${id === now}">${text}</button>`).join('')}</span>`;
export const menuButtons = () => `<div class="menus">${choices('What you carry', LOADS, carries.load, 'load')}${choices('Slots', ROWS, carries.rows, 'rows', 'in-row')}${choices('Chest', CHESTS, crateLook.is, 'crate', 'in-row')}</div>`;
