// Escape closes one thing after another, each in its own file, and only then opens the menu. People press it once more than they need, so right after it has closed something it doesn't open the menu.

/** How long after that, in milliseconds. */
const SPARES = 500;
/** When Escape was last pressed for something else than the menu, and before the press that is on its way now. By the browser's own clock, because the page's stands still behind the menu (pace.ts). */
let last = -Infinity, before = -Infinity;
// Before anything that closes with it. While it is held down, that is still the one press.
window.addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat) { before = last; last = e.timeStamp; } }, true);

/** For a press that nothing wanted: whether it may open the menu. */
export function opensMenu(): boolean {
  const free = last - before > SPARES;
  // A press that did nothing doesn't count, so whoever goes on pressing gets there.
  last = free ? -Infinity : before;
  return free;
}
