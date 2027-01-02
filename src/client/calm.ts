// While the world loads behind the first screen, people already type and press there. The work waits a moment for them, so that the page answers at once.

/** This long after a key, a press or the mouse reaching a button nothing else is begun, and all of these waits together take no longer than this, in milliseconds. */
const REST_MS = 220, MOST_MS = 12_000;
let touched = -Infinity, waited = 0;
/** Workers use files that wait here too, and have no page. Some tests stand in for only a part of one. */
const PAGE = typeof document !== 'undefined' && typeof window !== 'undefined' && typeof window.addEventListener === 'function';
/** Whether a first screen with something to press or type lies over the loading screen. */
export const isAsked = () => PAGE && (document.body.classList.contains('at-front') || document.getElementById('door')?.hidden === false);
if (PAGE) for (const type of ['keydown', 'pointerdown', 'input', 'pointerover'] as const) window.addEventListener(type, e => { if (type !== 'pointerover' || (e.target as Element | null)?.closest?.('button, label, input, a')) touched = performance.now(); }, { capture: true, passive: true });

/** How long one piece of work behind the loading screen may take, in milliseconds. */
export const pieceMs = () => (isAsked() ? 24 : 100);
/** The same for what works picture by picture there, and otherwise takes up to `most` of each. */
export const shareMs = (most: number) => (isAsked() ? 24 : most);
/** Waits until nobody presses or types. */
export async function calm() {
  while (isAsked() && waited < MOST_MS && performance.now() - touched < REST_MS) { const from = performance.now(); await new Promise(go => setTimeout(go, 30)); waited += performance.now() - from; }
}
