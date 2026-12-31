// An open window switches off everything behind it (`inert`), so that neither a click nor the Tab key gets there. What can come up over a window has to be left out, or clicks fall through it into the window: a first dish once brought "New recipe!" over the station, and people cooked on without seeing it.
/** The card of new recipes, a present, picking a knack, tooltips, and the team's notes. */
const OVER: readonly string[] = ['unlocked', 'gift', 'knacks', 'tip', 'write-note', 'note', 'newer'];
export const overWindows = (element: Element) => OVER.includes(element.id);
/** Switches off everything in it except what `stays` and what comes up over windows. */
export function switchOff(hud: Element, off: boolean, stays: (element: Element) => boolean) {
  for (const other of hud.children) if (!overWindows(other) && 'inert' in other) (other as HTMLElement).inert = off && !stays(other);
}
