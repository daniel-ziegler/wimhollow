// Windows over the world, for the bag, the patchwork and the workbench: drag one by its top, and by an edge or a corner to change its size.
// This browser remembers where each was. Windows with a look of their own, such as the shops, get the same from sizable.ts. On a phone there is no room for windows, so each fills the screen there.
import './pane.css';

/** `moved` is a window that was only moved: it keeps the usual size of its page, with the middle of its top where it was put. */
interface Box { x: number; y: number; w: number; h: number; moved?: boolean }
/** How much of a window's top stays on the screen, wherever someone drags it: across, and down. */
export const HOLD = 220, TOP = 56;
/** Tests load this file through what they draw, and have no screen to ask. */
const asks = (size: string): Pick<MediaQueryList, 'matches' | 'addEventListener'> => typeof matchMedia === 'undefined' ? { matches: false, addEventListener() { /* It never changes there. */ } } : matchMedia(size);
const SMALL = asks('(max-width: 899px), (max-height: 559px)');
/** Whether there is room for windows. */
export const windowed = () => !SMALL.matches;
/** A small window on a computer, as in small.css. Panes are as large as they can be there, and have a place of their own that is remembered. */
const LITTLE = asks('(max-width: 1279px), (max-height: 779px)');
export const little = () => LITTLE.matches;
/** Whether two panes fit next to each other without both being cramped. */
const TWO = asks('(min-width: 1200px)');
export const roomForTwo = () => TWO.matches;
export const onRoom = (changed: () => void) => { for (const how of [SMALL, TWO]) how.addEventListener('change', changed); };

/** Kept in this browser only. It may have none, or not allow it. */
export const kept = {
  read<T>(name: string): T | null { try { return JSON.parse(localStorage.getItem(`wimhollow-${name}`) ?? 'null') as T | null; } catch { return null; } },
  write(name: string, value: unknown) { try { localStorage.setItem(`wimhollow-${name}`, JSON.stringify(value)); } catch { /* Then it starts in its usual place again. */ } },
};

/** Kept until this tab closes, so that a page which loads its newer version looks as it did. */
export const keptHere = {
  read<T>(name: string): T | null { try { return JSON.parse(sessionStorage.getItem(`wimhollow-${name}`) ?? 'null') as T | null; } catch { return null; } },
  write(name: string, value: unknown) { try { sessionStorage.setItem(`wimhollow-${name}`, JSON.stringify(value)); } catch { /* Then it starts as usual. */ } },
};

export const EDGES = ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'];
const GAP = 8;
let known: Box | null = null;
/** Asks for the room only once, before the work begins. Every question in the middle of it would make the browser lay out the whole page with what is half done. */
export function roomOnce(work: () => void) { known = room(); try { work(); } finally { known = null; } }
/** The part of the screen that windows may cover: the bar below them always shows. */
export function room(): Box {
  if (known) return known;
  const bar = document.getElementById('hotbar')?.getBoundingClientRect(), floor = bar?.height ? bar.top : innerHeight * 0.87;
  // Only on /?test=screens, where the bar that asks about a window stands above it.
  const asks = document.querySelector('.trying-screens #newer .bar')?.getBoundingClientRect(), top = asks?.height ? asks.bottom + GAP : GAP;
  return { x: GAP, y: top, w: innerWidth - GAP * 2, h: Math.max(300, floor - top - GAP) };
}
export const clampTo = (n: number, least: number, most: number) => Math.max(least, Math.min(most, n));
const clamp = clampTo;
let highest = 4;

interface Options {
  /** What its place is remembered as. */
  name: string;
  /** Where it is at first. */
  home(within: Box): Box;
  least: { w: number; h: number };
  /** The size at which --p is one pixel, for a page that grows with its window. Without it, a bigger window shows more. */
  unit?: { w: number; h: number };
  /** For something with a look of its own, which is a window only at times, such as the big map. `on` says whether it is one now, and only what fits `handle` moves it. It isn't raised above other windows. */
  own?: { on(): boolean; handle: string };
}

export class Pane {
  /** Where it is now. */
  box: Box | null = null;
  /** Where the person put it, in large windows and in small ones. Without that it stands in its usual place. */
  private readonly put: { large: Box | null; small: Box | null };
  /** Its place while something else is beside it, such as an open chest. That isn't remembered. */
  private lent: ((within: Box) => Box) | null = null;
  /** What is in it, for whoever draws that again and again. */
  readonly body = document.createElement('div');
  private held: { id: number; edge: string; x: number; y: number; from: Box } | null = null;
  /** A tab that is pressed. It only moves the window once the pointer goes somewhere, and is a click until then. */
  private tab: { id: number; x: number; y: number } | null = null;
  private swallow = false;

  constructor(readonly element: HTMLElement, private readonly o: Options) {
    this.put = { large: kept.read<Box>(`window-${o.name}`), small: kept.read<Box>(`window-${o.name}-small`) };
    element.classList.add(o.own ? 'own-pane' : 'pane');
    this.body.className = 'body';
    element.append(this.body, ...EDGES.map(edge => { const e = document.createElement('i'); e.className = 'edge'; e.dataset.edge = edge; return e; }));
    element.addEventListener('pointerdown', e => {
      if (!o.own) this.raise();
      if (e.button !== 0 || !this.on() || this.held) return;
      const on = e.target as Element, edge = on.closest<HTMLElement>('[data-edge]')?.dataset.edge;
      if (edge) this.grab(e, edge); else if (o.own) { if (on.closest(o.own.handle)) this.grab(e, ''); } else if (on.closest('button, input')) { if (on.closest('.tabs button')) this.tab = { id: e.pointerId, x: e.clientX, y: e.clientY }; }
      else { const down = e.clientY - element.getBoundingClientRect().top; if (on === element || on.matches('.tabs, .lining') || down < (on.closest('.patchwork') ? 50 : 62)) this.grab(e, ''); }
    });
    // The end of a drag that began on a tab doesn't open that tab.
    element.addEventListener('click', e => { if (this.swallow) { this.swallow = false; e.stopPropagation(); e.preventDefault(); } }, true);
    addEventListener('pointermove', e => {
      const { tab } = this;
      if (tab?.id === e.pointerId && Math.hypot(e.clientX - tab.x, e.clientY - tab.y) > 6) {
        this.tab = null;
        // The bag may have made the tab a window of its own by now, and holds that one.
        if (!document.body.classList.contains('grabs')) { this.swallow = true; this.grab(e, ''); }
      }
      if (this.held?.id === e.pointerId) this.drag(e);
    });
    for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, e => {
      if (this.tab?.id === e.pointerId) this.tab = null;
      if (this.held?.id !== e.pointerId) return;
      setTimeout(() => { this.swallow = false; });
      this.held = null; document.body.classList.remove('dragging', 'grabs', 'sizing');
      this.keep();
    });
    addEventListener('resize', () => this.place());
    onRoom(() => this.place());
  }
  private on() { return windowed() && (this.o.own?.on() ?? true); }
  /** Another place for a while. Null gives the usual one back. */
  lend(place: ((within: Box) => Box) | null) { this.lent = place; }
  /** Back to its usual place, from where the person put it. */
  forget() { this.put[little() ? 'small' : 'large'] = null; kept.write(`window-${this.o.name}${little() ? '-small' : ''}`, null); this.place(); }
  private keep() { const at = !this.lent && this.put[little() ? 'small' : 'large']; if (at) kept.write(`window-${this.o.name}${little() ? '-small' : ''}`, at); }
  raise() { this.element.style.zIndex = String(++highest); }
  /** The pointer has it now, by an edge, or by its top with ''. */
  grab(e: PointerEvent, edge: string) {
    this.place();
    this.held = { id: e.pointerId, edge, x: e.clientX, y: e.clientY, from: { ...this.box! } };
    document.body.classList.add('dragging', 'grabs'); document.body.classList.toggle('sizing', edge !== '');
  }
  private drag(e: PointerEvent) {
    const { edge, x, y, from } = this.held!, dx = e.clientX - x, dy = e.clientY - y, { least } = this.o, box = { ...from }, all = room();
    if (edge) delete box.moved; else { const at = this.put[little() ? 'small' : 'large']; box.x += dx; box.y += dy; box.moved = !this.lent && (!at || !!at.moved); }
    if (edge.includes('e')) box.w = clamp(from.w + dx, least.w, all.x + all.w - from.x);
    if (edge.includes('s')) box.h = clamp(from.h + dy, least.h, all.y + all.h - from.y);
    if (edge.includes('w')) { box.w = clamp(from.w - dx, least.w, from.x + from.w - all.x); box.x = from.x + from.w - box.w; }
    if (edge.includes('n')) { box.h = clamp(from.h - dy, least.h, from.y + from.h - all.y); box.y = from.y + from.h - box.h; }
    this.place(box);
  }
  /** Puts it there, or where it was, and always so that its top can be reached. */
  place(to: Box | null = null, remember = false) {
    const { element: { style, classList }, o } = this, on = this.on();
    classList.toggle('windowed', on);
    if (!on) { for (const what of ['left', 'top', 'width', 'height', '--p']) style.removeProperty(what); return; }
    const all = room(), size = little() ? 'small' : 'large', at = to ?? this.lent?.(all) ?? this.put[size] ?? o.home(all), usual = at.moved ? o.home(all) : at, { w, h } = usual, wide = clamp(w, Math.min(o.least.w, all.w), all.w), least = Math.min(o.least.h, all.h), top = clamp(at.y, all.y, all.y + all.h - TOP);
    // Further down, one that was only moved gets lower, so that what stands at its bottom, such as Craft, isn't behind the bar.
    const tall = clamp(at.moved ? Math.min(h, all.y + all.h - top) : h, least, all.h);
    const x = at.moved ? at.x + (at.w - wide) / 2 : at.x, hold = Math.min(HOLD, wide);
    this.box = { x: clamp(x, all.x + hold - wide, all.x + all.w - hold), y: top, w: wide, h: tall, ...at.moved && { moved: true } };
    const { box } = this;
    if (to) { if (this.lent) this.lent = () => box; else this.put[size] = box; }
    style.left = `${this.box.x}px`; style.top = `${this.box.y}px`; style.width = `${wide}px`; style.height = `${tall}px`;
    if (o.unit) style.setProperty('--p', `${clamp(Math.min(wide / o.unit.w, tall / o.unit.h), 0.4, 1.3)}px`);
    if (remember) this.keep();
  }
}
