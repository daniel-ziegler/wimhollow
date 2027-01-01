// Makes a window that has a look of its own one that people can move by its top and size by its edges and corners, like those of pane.ts.
// Until somebody does, it stands where its own CSS puts it and is as large as that says. This browser remembers the rest. On a phone nothing changes.
import './sizable.css';
import { clampTo as clamp, EDGES, HOLD, kept, little, room, TOP, windowed } from './pane';

/** `sized` is whether somebody changed its size. One that was only moved goes on being as large as what is in it. */
interface Put { x: number; y: number; w: number; h: number; sized: boolean; zoom?: number }
interface Options {
  /** What it is remembered as. */
  name: string;
  /** The smallest size at which nothing in it is cut off, in rem, so that it goes along with the size of the interface. */
  least: { w: number; h: number };
  /** The largest at which it still looks well, in rem, for one that has only so much to show. */
  most?: { w: number; h: number };
  /** For a strip of buttons with nothing more to show in a larger window: all of it grows instead. */
  grows?: boolean;
  /** It lies over the whole screen, the bar at the bottom too. */
  over?: boolean;
  /** How much of it stands above its top edge, in rem, such as tabs. */
  above?: number;
}
const MIN_ZOOM = 0.7, MAX_ZOOM = 1.8;
const PLACE = ['position', 'left', 'top', 'right', 'bottom', 'translate', 'width', 'height', 'max-width', 'max-height', 'margin', 'zoom'];

export function sizable(element: HTMLElement, { name, least, most = { w: Infinity, h: Infinity }, grows, over, above = 0 }: Options) {
  const remNow = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
  const space = () => { const all = over ? { x: 8, y: 8, w: innerWidth - 16, h: innerHeight - 16 } : room(), up = above * remNow(); return { ...all, y: all.y + up, h: all.h - up }; };
  const key = () => `window-${name}${little() ? '-small' : ''}`, edges = EDGES.map(() => Object.assign(document.createElement('i'), { className: 'edge' }));
  edges.forEach((e, i) => { e.dataset.edge = EDGES[i]!; });
  element.classList.add('own-pane', 'sizable');
  // Some windows draw everything in them again, and these with it.
  const back = () => { if (edges[0]!.parentNode !== element) element.append(...edges); };
  back(); new MutationObserver(back).observe(element, { childList: true });

  let held: { id: number; edge: string; x: number; y: number; from: Put } | null = null, moving: Put | null = null;
  const measured = (): Put => { const { x, y, width: w, height: h } = element.getBoundingClientRect(), was = kept.read<Put>(key()); return { x, y, w, h, sized: was?.sized ?? false, ...grows && { zoom: was?.zoom ?? 1 } }; };

  function place() {
    const { style, classList } = element, on = windowed(), put = on ? moving ?? kept.read<Put>(key()) : null;
    classList.toggle('windowed', on); classList.toggle('sized', !!put?.sized && !grows);
    if (!put) { for (const what of PLACE) style.removeProperty(what); return; }
    if (element.hidden || !element.isConnected) return;
    const all = space(), rem = remNow(), px = (n: number) => `${Math.round(n)}px`, own = put.sized && !grows;
    for (const [what, value] of [['position', 'fixed'], ['right', 'auto'], ['bottom', 'auto'], ['translate', 'none'], ['margin', '0']] as const) style.setProperty(what, value);
    if (own) {
      style.maxWidth = 'none';
      style.width = px(clamp(put.w, Math.min(least.w * rem, all.w), Math.min(most.w * rem, all.w))); style.height = px(clamp(put.h, Math.min(least.h * rem, all.h), Math.min(most.h * rem, all.h)));
    } else for (const what of ['width', 'height', 'max-width']) style.removeProperty(what);
    const zoom = grows ? put.zoom ?? 1 : 1;
    if (grows) style.setProperty('zoom', String(zoom));
    // As much as there is room for below its top, and never so little that it can't be used. A strip of buttons always shows as a whole.
    const y = clamp(put.y, all.y, Math.max(all.y, all.y + all.h - (grows ? element.getBoundingClientRect().height : Math.max(TOP, own ? 0 : Math.min(least.h * rem, all.h)))));
    if (grows) style.removeProperty('max-height'); else style.maxHeight = own ? 'none' : px(all.y + all.h - y);
    const wide = element.getBoundingClientRect().width, hold = Math.min(HOLD, wide);
    // Its place is counted in its own pixels, which grow along.
    style.left = `${clamp(put.x, all.x + hold - wide, all.x + all.w - hold) / zoom}px`; style.top = `${y / zoom}px`;
  }

  element.addEventListener('pointerdown', e => {
    if (e.button !== 0 || held || !windowed()) return;
    const on = e.target as Element, edge = on.closest<HTMLElement>('[data-edge]')?.dataset.edge;
    if (edge === undefined && (on.closest('button, input, textarea, select, a, summary, label') || !(on === element || e.clientY - element.getBoundingClientRect().top < TOP))) return;
    held = { id: e.pointerId, edge: edge ?? '', x: e.clientX, y: e.clientY, from: measured() };
  });
  addEventListener('pointermove', e => {
    if (held?.id !== e.pointerId) return;
    const { edge, x, y, from } = held, dx = e.clientX - x, dy = e.clientY - y;
    // A click that shakes a little isn't a drag.
    if (!moving) { if (Math.hypot(dx, dy) < 4) return; document.body.classList.add('dragging', 'grabs'); document.body.classList.toggle('sizing', edge !== ''); }
    const all = space(), to = { ...from };
    if (!edge) { to.x += dx; to.y += dy; } else if (grows) {
      const by = Math.max(edge.includes('e') ? (from.w + dx) / from.w : edge.includes('w') ? (from.w - dx) / from.w : 0, edge.includes('s') ? (from.h + dy) / from.h : edge.includes('n') ? (from.h - dy) / from.h : 0);
      const wide = edge.includes('w') ? from.x + from.w - all.x : all.x + all.w - from.x, tall = edge.includes('n') ? from.y + from.h - all.y : all.y + all.h - from.y;
      const top = Math.max(MIN_ZOOM / from.zoom!, Math.min(MAX_ZOOM / from.zoom!, wide / from.w, tall / from.h)), times = clamp(by, MIN_ZOOM / from.zoom!, top);
      to.zoom = from.zoom! * times; to.sized = true;
      if (edge.includes('w')) to.x = from.x + from.w * (1 - times);
      if (edge.includes('n')) to.y = from.y + from.h * (1 - times);
    } else {
      const rem = remNow(), w = Math.min(least.w * rem, all.w), h = Math.min(least.h * rem, all.h), size = (n: number, low: number, high: number, free: number) => clamp(n, low, Math.max(low, Math.min(high * rem, free)));
      to.sized = true;
      if (edge.includes('e')) to.w = size(from.w + dx, w, most.w, all.x + all.w - from.x);
      if (edge.includes('s')) to.h = size(from.h + dy, h, most.h, all.y + all.h - from.y);
      if (edge.includes('w')) { to.w = size(from.w - dx, w, most.w, from.x + from.w - all.x); to.x = from.x + from.w - to.w; }
      if (edge.includes('n')) { to.h = size(from.h - dy, h, most.h, from.y + from.h - all.y); to.y = from.y + from.h - to.h; }
    }
    moving = to; place();
  });
  for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, e => {
    if (held?.id !== e.pointerId) return;
    held = null;
    if (!moving) return;
    // A drag that ends outside the window isn't a click there, which would close it.
    const swallow = (click: Event) => { click.stopPropagation(); click.preventDefault(); };
    addEventListener('click', swallow, true); setTimeout(() => removeEventListener('click', swallow, true));
    kept.write(key(), moving); moving = null; document.body.classList.remove('dragging', 'grabs', 'sizing');
  });
  // Also when it opens, because it had no size until then.
  new ResizeObserver(place).observe(element);
  addEventListener('resize', place);
  place();
}
