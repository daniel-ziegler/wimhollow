// The way into dev mode, and out of it, from inside the game: seven quick taps or clicks on the title of the menu.
// Nothing on the screen gives it away. It only hides and shows buttons, like ?dev: it is no lock, because the rules don't check it.
import { AS_ALPHA, query } from '../address';

const TAPS = 7, PAUSE_MS = 700;
const KEPT = 'dev-mode';

const kept = () => { try { return localStorage.getItem(KEPT) === 'on'; } catch { return false; } };

/** Whether this page starts in dev mode: ?dev in the address, or turned on in the game before. Pages made for trying only go by DEV=1. */
export const startsInDev = () => !AS_ALPHA && (query.has('dev') || (!__TRY__ && kept()));

/** Remembers it for the next time the page loads, on this device alone. */
function remember(on: boolean) {
  const address = new URL(location.href);
  address.searchParams.delete('dev');
  try { if (on) localStorage.setItem(KEPT, 'on'); else localStorage.removeItem(KEPT); } catch { /* private browsing: the address keeps it */ }
  if (on && !kept()) address.searchParams.set('dev', '');
  history.replaceState(history.state, '', address);
}

/** Calls `turned` after dev mode was turned on or off this way. The page then has to load again, because every screen looks at it only once. */
export function hiddenSwitch(element: HTMLElement, isOn: boolean, turned: (on: boolean) => void) {
  if (__TRY__ || AS_ALPHA) return;
  let taps = 0, last = -Infinity;
  element.addEventListener('click', e => {
    taps = e.timeStamp - last < PAUSE_MS ? taps + 1 : 1;
    last = e.timeStamp;
    if (taps !== TAPS) return;
    remember(!isOn);
    turned(!isOn);
  });
}
