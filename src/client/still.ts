// Loads the page again for an update with as little to see as possible. The new page is fetched first, while people
// play on. Then the last picture of the world stays on the screen (public/still.js) until the new page draws it.

import { OWN, showsLab } from '../rules/lab';

const KEPT = { picture: 'still', zoom: 'still-zoom', back: 'walk-back-in', from: 'updated-from' } as const;
const WIDEST = 1600; // points. Bigger pictures may not fit in what a browser keeps

/** Test pages can come from another build than the game (rules/lab.ts), so they ask for that one's page and version. */
const given = new URLSearchParams(location.search), WHICH = showsLab(given) ? '?test' : given.has('test') ? `?test&${OWN}` : '';
/** Where the version stands that this page would have after loading again. */
export const VERSION = `/version.json${WHICH}`;
/** Fetches the page of this build and its script, so that they load at once afterwards. False if they aren't all there yet, as can happen right after an update. */
export async function fetchPage(build: string): Promise<boolean> {
  try {
    const page = await fetch(`/${WHICH}`, { cache: 'no-cache' }), src = /<script type="module"[^>]* src="([^"]+)"/.exec(await page.text())?.[1];
    if (!page.ok || !src) return false;
    const script = await fetch(src);
    return script.ok && (await script.text()).includes(build);
  } catch { return false; }
}

/** Loads the page again and walks back in. Call it right after drawing, because the canvas is empty later. */
export function reloadBehindPicture(canvas: HTMLCanvasElement, zoom: number) {
  // Out of sight nothing is drawn, so there is no picture then.
  if (!document.hidden) try {
    const small = document.createElement('canvas'), share = Math.min(1, WIDEST / Math.max(canvas.width, canvas.height));
    small.width = Math.round(canvas.width * share); small.height = Math.round(canvas.height * share);
    small.getContext('2d')!.drawImage(canvas, 0, 0, small.width, small.height);
    sessionStorage.setItem(KEPT.zoom, String(zoom));
    sessionStorage.setItem(KEPT.picture, small.toDataURL('image/jpeg', 0.8));
  } catch { /* too big to keep: load without it */ }
  sessionStorage.setItem(KEPT.back, 'yes');
  location.reload();
}

/** Loads the page again and walks back in, when there is no picture to keep. */
export function reloadAndReturn() { sessionStorage.setItem(KEPT.back, 'yes'); location.reload(); }

/** Call before changing to a newer version, so that the new page can say that the game was updated. */
export function leaveForUpdate() { sessionStorage.setItem(KEPT.from, __BUILD__); }
/** Whether the page just loaded itself again and is a newer version now, once. */
export function wasUpdated(): boolean {
  let from: string | null = null;
  try { from = sessionStorage.getItem(KEPT.from); sessionStorage.removeItem(KEPT.from); } catch { /* a browser that keeps nothing */ }
  return from !== null && from !== __BUILD__;
}

/** How far the view was zoomed before the page loaded itself again, once. */
export function zoomBefore(): number | null {
  let zoom = 0;
  try { zoom = Number(sessionStorage.getItem(KEPT.zoom)); sessionStorage.removeItem(KEPT.zoom); } catch { /* a browser that keeps nothing */ }
  return zoom > 0 ? zoom : null;
}

/** Takes the picture away: the world is back, or the page has something to say. */
export function liftPicture() {
  const still = document.getElementById('still');
  if (!still || still.style.opacity === '0') return;
  still.style.opacity = '0';
  setTimeout(() => still.remove(), 300);
}
