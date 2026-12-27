// A mouse wheel only turns up and down. Over a strip that scrolls sideways, it scrolls that strip. Holds for every such strip, also new ones.

/** How far one notch of a mouse wheel goes, as part of what the browser would scroll a page by. About two patches. */
const NOTCH = 1.8;
/** How much of the way that is left goes by in a millisecond. */
const EASE = 0.014;

const scrolls = (how: string) => how === 'auto' || how === 'scroll';
/** The strip under the pointer that scrolls only sideways. Null where something around it scrolls up and down, which the wheel then does as ever. */
export function stripAt(target: EventTarget | null): HTMLElement | null {
  let strip: HTMLElement | null = null;
  for (let on = target instanceof Element ? target : null; on; on = on.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(on);
    if (scrolls(overflowY) && on.scrollHeight > on.clientHeight + 1) return null;
    if (!strip && on instanceof HTMLElement && scrolls(overflowX) && on.scrollWidth > on.clientWidth + 1) strip = on;
  }
  return strip;
}

/** The strip on its way, and where to. */
let going: { strip: HTMLElement; at: number; to: number; then: number } | null = null;
function go(now: number) {
  if (!going) return;
  const { strip, to } = going, left = to - going.at;
  going.at = Math.abs(left) < 1 ? to : to - left * Math.exp(-EASE * Math.min(50, Math.max(0, now - going.then)));
  going.then = now;
  strip.scrollLeft = going.at;
  if (going.at === to || !strip.isConnected) going = null; else requestAnimationFrame(go);
}

addEventListener('pointerdown', () => { going = null; }, true);
addEventListener('wheel', e => {
  // Ctrl is the browser's zoom, and with Shift or on a trackpad the browser scrolls sideways itself.
  if (e.defaultPrevented || e.ctrlKey || e.shiftKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) { if (e.deltaX) going = null; return; }
  const strip = stripAt(e.target);
  if (!strip) return;
  e.preventDefault();
  const { wheelDeltaY } = e as WheelEvent & { wheelDeltaY?: number }, notch = e.deltaMode !== 0 || !!wheelDeltaY && wheelDeltaY % 120 === 0;
  const far = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? strip.clientWidth : 1), end = strip.scrollWidth - strip.clientWidth;
  // Fingers on a trackpad move it directly.
  if (!notch) { going = null; strip.scrollLeft += far; return; }
  const from = going?.strip === strip ? going : null, to = Math.max(0, Math.min(end, (from?.to ?? strip.scrollLeft) + far * NOTCH));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { strip.scrollLeft = to; return; }
  if (from) from.to = to; else { going = { strip, at: strip.scrollLeft, to, then: performance.now() }; requestAnimationFrame(go); }
}, { passive: false });
