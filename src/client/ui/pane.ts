// Windows over the world, for the bag, the patchwork and the workbench: drag one by its top, and by an edge or a corner to change its size.
// This browser remembers where each was. On a phone there is no room for windows, so each fills the screen there.
import './pane.css';

interface Box { x: number; y: number; w: number; h: number }
const SMALL = matchMedia('(max-width: 899px), (max-height: 559px)');
/** Whether there is room for windows. */
export const windowed = () => !SMALL.matches;
/** A small window on a computer, as in small.css. Panes are as large as they can be there, and have a place of their own that is remembered. */
const LITTLE = matchMedia('(max-width: 1279px), (max-height: 779px)');
export const little = () => LITTLE.matches;
/** Whether two panes fit next to each other without both being cramped. */
const TWO = matchMedia('(min-width: 1200px)');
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

const EDGES = ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'], GAP = 8;
/** The part of the screen that windows may cover: the bar below them always shows. */
export function room(): Box {
  const bar = document.getElementById('hotbar')?.getBoundingClientRect(), floor = bar?.height ? bar.top : innerHeight * 0.87;
  return { x: GAP, y: GAP, w: innerWidth - GAP * 2, h: Math.max(300, floor - GAP * 2) };
}
const clamp = (n: number, least: number, most: number) => Math.max(least, Math.min(most, n));
let highest = 4;

interface Options {
  /** What its place is remembered as. */
  name: string;
  /** Where it is at first. */
  home(within: Box): Box;
  least: { w: number; h: number };
  /** The size at which --p is one pixel, for a page that grows with its window. Without it, a bigger window shows more. */
  unit?: { w: number; h: number };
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

  constructor(readonly element: HTMLElement, private readonly o: Options) {
    this.put = { large: kept.read<Box>(`window-${o.name}`), small: kept.read<Box>(`window-${o.name}-small`) };
    element.classList.add('pane');
    this.body.className = 'body';
    element.append(this.body, ...EDGES.map(edge => { const e = document.createElement('i'); e.className = 'edge'; e.dataset.edge = edge; return e; }));
    element.addEventListener('pointerdown', e => {
      this.raise();
      if (e.button !== 0 || !windowed() || this.held) return;
      const on = e.target as Element, edge = on.closest<HTMLElement>('[data-edge]')?.dataset.edge;
      if (edge) this.grab(e, edge); else if (!on.closest('button, input, .patchwork') && (on === element || on.matches('.tabs, .lining') || e.clientY - element.getBoundingClientRect().top < 62)) this.grab(e, '');
    });
    addEventListener('pointermove', e => { if (this.held?.id === e.pointerId) this.drag(e); });
    for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, e => {
      if (this.held?.id !== e.pointerId) return;
      this.held = null; document.body.classList.remove('dragging', 'grabs', 'sizing');
      this.keep();
    });
    addEventListener('resize', () => this.place());
    onRoom(() => this.place());
  }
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
    if (!edge) { box.x += dx; box.y += dy; }
    if (edge.includes('e')) box.w = clamp(from.w + dx, least.w, all.x + all.w - from.x);
    if (edge.includes('s')) box.h = clamp(from.h + dy, least.h, all.y + all.h - from.y);
    if (edge.includes('w')) { box.w = clamp(from.w - dx, least.w, from.x + from.w - all.x); box.x = from.x + from.w - box.w; }
    if (edge.includes('n')) { box.h = clamp(from.h - dy, least.h, from.y + from.h - all.y); box.y = from.y + from.h - box.h; }
    this.place(box);
  }
  /** Puts it there, or where it was, and always whole on the screen. */
  place(to: Box | null = null, remember = false) {
    const { element: { style, classList }, o } = this, on = windowed();
    classList.toggle('windowed', on);
    if (!on) { for (const what of ['left', 'top', 'width', 'height', '--p']) style.removeProperty(what); return; }
    const all = room(), size = little() ? 'small' : 'large', { x, y, w, h } = to ?? this.lent?.(all) ?? this.put[size] ?? o.home(all), wide = clamp(w, Math.min(o.least.w, all.w), all.w), tall = clamp(h, Math.min(o.least.h, all.h), all.h);
    this.box = { x: clamp(x, all.x, all.x + all.w - wide), y: clamp(y, all.y, all.y + all.h - tall), w: wide, h: tall };
    const { box } = this;
    if (to) { if (this.lent) this.lent = () => box; else this.put[size] = box; }
    style.left = `${this.box.x}px`; style.top = `${this.box.y}px`; style.width = `${wide}px`; style.height = `${tall}px`;
    if (o.unit) style.setProperty('--p', `${clamp(Math.min(wide / o.unit.w, tall / o.unit.h), 0.4, 1.3)}px`);
    if (remember) this.keep();
  }
}
