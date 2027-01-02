// The two sides of the pages for trying things: combat (/?test=feel), and gathering and crafting (/?test=craft). Each is a stack of sections: drag one by its heading to another place or to the other side, or press the heading to fold it.
// A whole side folds away into a small tab. This browser remembers all of it. A phone has room for one side at a time, and begins with none.
import { SOUND_LAB, TRY } from '../address';
import { side as corner } from './features/screen';
import { kept, keptHere } from './pane';
import './sides.css';

export type SideName = 'left' | 'right';
export interface Section {
  id: string; name: string;
  /** Where it stands until somebody moves it. */
  side: SideName;
  /** Where somebody moved the others already, it comes right below this one. */
  after?: string;
  /** What is in it, without a heading or a box of its own. */
  element: HTMLElement;
}
interface Made extends Section { box: HTMLElement; head: HTMLElement; hidden: boolean }
interface Layout { left: string[]; right: string[]; /** Sections that are folded. */ closed: string[] }

const CRAFT = TRY.includes('show=craft');
/** Whether this page has them at all. */
export const sidesOn = () => !SOUND_LAB && (CRAFT || TRY.includes('show=feel'));
/** Where everything stands at first. What isn't named here comes last on its side. */
const HOME: Layout = CRAFT ? { left: ['comments', 'sounds', 'mining', 'place', 'sliders'], right: ['recipes', 'cooking', 'tools', 'materials', 'equipment'], closed: ['sliders'] }
  : { left: ['todo', 'busy', 'aggro', 'sources', 'starts', 'fierce-starts', 'comments', 'sliders'], right: ['gear', 'food', 'elements', 'patches', 'fight', 'reacts', 'sounds', 'mix'], closed: [] };
/** Of these only one is open at a time, wherever they stand, picked at the top of the side. */
const ONE: readonly string[] = HOME.right;
/** Each page remembers its own. */
const PAGE = CRAFT ? 'craft' : 'feel', LAYOUT = CRAFT ? 'craft-layout-2' : 'feel-layout-2', OPEN: Record<SideName, string> = CRAFT ? { left: 'craft-left', right: 'craft-right' } : { left: 'feel-sliders', right: 'feel-gear' }, BOTH: readonly SideName[] = ['left', 'right'];
/** So far a heading has to be moved before it counts as dragging, in pixels. */
const MOVES = 6;

const small = matchMedia('(max-width: 740px), (max-height: 500px)');
const fresh = (): Layout => ({ left: [...HOME.left], right: [...HOME.right], closed: [...HOME.closed, ...ONE.slice(1)] });
function readLayout(): Layout {
  const had = kept.read<Partial<Layout>>(LAYOUT), names = (list: unknown) => (Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : []);
  if (!had) return fresh();
  const left = [...new Set(names(had.left))], all = { left, right: [...new Set(names(had.right))].filter(id => !left.includes(id)), closed: names(had.closed) };
  // A section that came later than what was saved.
  for (const at of BOTH) HOME[at].forEach((id, i) => { if (!all.left.includes(id) && !all.right.includes(id)) all[at].splice(i, 0, id); });
  return all;
}

const sections = new Map<string, Made>();
/** Stands at the bottom edge of a side, below everything that scrolls. */
let under: HTMLElement | null = null;
/** The side where somebody changed something last. What stands under a side goes there, so that it is seen at once. */
const USED = `${PAGE}-used`;
let used = keptHere.read<SideName>(USED);
let layout = fresh(), page: { [S in SideName]: { panel: HTMLElement; stack: HTMLElement; tab: HTMLButtonElement; reset: HTMLButtonElement; picks: HTMLElement } } | null = null, arranging = false;
const press = (html: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; b.addEventListener('click', () => { act(); b.blur(); }); return b; };

function build() {
  if (page) return page;
  layout = readLayout();
  const make = (at: SideName) => {
    const panel = document.createElement('div'), head = document.createElement('header'), stack = document.createElement('div'), tab = press('', () => openSide(at, !!panel.hidden)), reset = press('Reset layout', () => { layout = fresh(); kept.write(LAYOUT, null); show(); });
    const fold = press('−', () => openSide(at, false));
    panel.className = `feel-side ${at}`; stack.className = 'stack'; head.className = 'side-head'; reset.className = 'reset'; tab.className = `feel-tab ${at}`;
    fold.title = `Fold the ${at} side away`; fold.setAttribute('aria-label', fold.title);
    const picks = document.createElement('div'), tops = document.createElement('div'); picks.className = 'groups'; tops.append(head, picks);
    head.append(reset, fold); panel.append(tops, stack);
    // After the slider or button itself has done its part.
    const uses = (e: Event) => { if (used === at || !under || under.hidden || !(e.target as Element).closest('.inside')) return; used = at; keptHere.write(USED, at); show(); };
    stack.addEventListener('input', uses); stack.addEventListener('click', uses);
    // On a phone it covers the fight, so it goes away once something in it is picked.
    if (at === 'left') stack.addEventListener('click', e => { if (small.matches && (e.target as Element).closest('.inside button')) setTimeout(() => openSide(at, false)); });
    panel.hidden = small.matches || kept.read(OPEN[at]) === false;
    // Nothing scrolls before the game shows and its sections are there, so it goes back to where it was once it can.
    const scrolled = `feel-scroll-${at}`, far = keptHere.read<number>(scrolled) ?? 0;
    let tries = 0;
    const back = window.setInterval(() => {
      if (stack.scrollHeight - stack.clientHeight >= far && stack.clientHeight) stack.scrollTop = far; else if (++tries < 100) return;
      clearInterval(back);
      stack.addEventListener('scroll', () => { if (!arranging && !panel.hidden) keptHere.write(scrolled, stack.scrollTop); }, { passive: true });
    }, 200);
    return { panel, stack, tab, reset, picks };
  };
  page = { left: make('left'), right: make('right') };
  corner().append(page.right.tab, page.left.tab, page.left.panel, page.right.panel);
  return page;
}

/** Puts everything where the layout says. */
function show() {
  // Which one of those that take turns is open says nothing about the layout.
  const plain = (l: Layout) => JSON.stringify({ ...l, closed: l.closed.filter(id => !ONE.includes(id)) }), p = build(), moved = plain(layout) !== plain(readHome());
  for (const at of BOTH) {
    const { panel, stack, tab, reset, picks } = p[at], here = layout[at].map(id => sections.get(id)).filter(s => s !== undefined), seen = here.filter(s => !s.hidden);
    // Only what is out of place moves, so that nobody loses what they are typing or how far they scrolled.
    here.forEach((s, i) => { if (stack.children[i] !== s.box) stack.insertBefore(s.box, stack.children[i] ?? null); });
    for (const s of here) { const closed = layout.closed.includes(s.id); s.box.hidden = s.hidden; s.box.classList.toggle('closed', closed); s.head.setAttribute('aria-expanded', String(!closed)); }
    const turns = seen.filter(s => ONE.includes(s.id));
    picks.hidden = turns.length < 2;
    picks.replaceChildren(...turns.map(s => { const b = press('', () => unfold(s.id)); b.textContent = s.name; b.setAttribute('aria-pressed', String(!layout.closed.includes(s.id))); return b; }));
    for (const s of here) s.box.classList.toggle('waits', turns.length > 1 && turns.includes(s) && layout.closed.includes(s.id));
    tab.textContent = seen.slice(0, 2).map(s => s.name).join(', ') + (seen.length > 2 ? ' …' : '');
    panel.classList.toggle('empty', !seen.length);
    tab.hidden = !seen.length || (!panel.hidden && !small.matches); tab.setAttribute('aria-expanded', String(!panel.hidden));
    reset.hidden = !moved;
  }
  // Where something was changed last, or else with the sliders, and on the other side while that one is folded.
  if (under) {
    const home: SideName = used ?? (layout.right.includes('sliders') ? 'right' : 'left'), other = home === 'left' ? 'right' : 'left', { panel } = p[p[home].panel.hidden && !p[other].panel.hidden ? other : home];
    if (under.parentElement !== panel) panel.append(under);
  }
}
/** The first layout, with those that aren't named in it. */
function readHome(): Layout { const home = fresh(); for (const s of sections.values()) if (!home.left.includes(s.id) && !home.right.includes(s.id)) home[s.side].push(s.id); return home; }
const keep = () => { kept.write(LAYOUT, layout); show(); };

function openSide(at: SideName, open: boolean) {
  const p = build();
  p[at].panel.hidden = !open;
  if (small.matches) { if (open) p[at === 'left' ? 'right' : 'left'].panel.hidden = true; } else kept.write(OPEN[at], open);
  show();
}
/** On a phone the fight begins with nothing in front of it. always: on any screen, for a trial that needs none of it. */
export function clearView(always = false) { if ((always || small.matches) && page) { for (const at of BOTH) page[at].panel.hidden = true; show(); } }

function dragging(made: Made) {
  const { head, box, id } = made;
  let dragged = false;
  head.addEventListener('click', () => {
    head.blur();
    if (dragged) { dragged = false; return; }
    if (layout.closed.includes(id)) unfold(id); else { layout.closed = [...layout.closed, id]; keep(); }
  });
  head.addEventListener('pointerdown', down => {
    dragged = false;
    // A finger on the heading scrolls. The dots at its left are for dragging.
    if (down.button || arranging || (down.pointerType !== 'mouse' && !(down.target as Element).closest('.grip'))) return;
    const p = build(), was = { left: p.left.panel.hidden, right: p.right.panel.hidden };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      if (!arranging) {
        if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < MOVES) return;
        // Everything folds to its heading meanwhile, and both sides show.
        arranging = dragged = true; document.body.classList.add('arranging'); box.classList.add('moving');
        for (const at of BOTH) { p[at].panel.hidden = false; p[at].tab.hidden = true; }
      }
      const away = (at: SideName) => { const r = p[at].panel.getBoundingClientRect(); return Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); };
      const at = away('left') < away('right') ? 'left' : 'right', { stack } = p[at];
      const next = [...stack.children].find(other => { if (other === box || (other as HTMLElement).hidden) return false; const r = other.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; }) ?? null;
      if (box.parentElement !== stack || box.nextElementSibling !== next) stack.insertBefore(box, next);
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      if (!arranging) return;
      arranging = false; document.body.classList.remove('arranging'); box.classList.remove('moving');
      const to: SideName = box.parentElement === p.left.stack ? 'left' : 'right', next = [...sections.values()].find(s => s.box === box.nextElementSibling);
      for (const at of BOTH) { layout[at] = layout[at].filter(other => other !== id); p[at].panel.hidden = was[at]; }
      const i = next ? layout[to].indexOf(next.id) : -1;
      layout[to].splice(i < 0 ? layout[to].length : i, 0, id);
      kept.write(LAYOUT, layout); openSide(to, true);
      // The click that comes with letting go is over by then.
      setTimeout(() => { dragged = false; }, 0);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  });
}

/** Adds a section, or puts something else into the one with this id. */
export function section(o: Section) {
  build();
  const old = sections.get(o.id);
  if (old) { old.element.replaceWith(o.element); old.element = o.element; return; }
  const box = document.createElement('section'), head = document.createElement('button');
  head.type = 'button'; head.className = 'heading'; head.innerHTML = '<span class="grip" aria-hidden="true">⠿</span><strong></strong><i aria-hidden="true"></i>'; head.querySelector('strong')!.textContent = o.name;
  head.title = 'Drag to move it. Press to fold it.';
  box.className = 'part'; box.dataset.section = o.id; o.element.classList.add('inside'); box.append(head, o.element);
  const made: Made = { ...o, box, head, hidden: false };
  sections.set(o.id, made); dragging(made);
  if (!layout.left.includes(o.id) && !layout.right.includes(o.id)) { const at = o.after ? layout[o.side].indexOf(o.after) + 1 : 0; if (at) layout[o.side].splice(at, 0, o.id); else layout[o.side].push(o.id); }
  show();
}
/** Something that stays in sight while the sections scroll. Whoever makes it hides it when there is nothing to say. */
export function foot(element: HTMLElement) { under = element; show(); }
/** Takes a section out of sight while there is nothing in it. */
export function hideSection(id: string, hidden: boolean) { const s = sections.get(id); if (s && s.hidden !== hidden) { s.hidden = hidden; show(); } }
/** Unfolds it, and folds the one it takes turns with. */
export function unfold(id: string) {
  const made = sections.get(id); if (!made) return;
  layout.closed = [...layout.closed.filter(c => c !== id && !(ONE.includes(id) && ONE.includes(c))), ...(ONE.includes(id) ? ONE.filter(c => c !== id) : [])]; keep();
  const { box } = made, stack = box.parentElement!, top = box.offsetTop - stack.offsetTop, below = top + box.offsetHeight - stack.clientHeight;
  if (top < stack.scrollTop || below > stack.scrollTop) stack.scrollTop = Math.min(top, Math.max(0, below));
}
/** Unfolds the section that a line of fresh.ts or fresh-craft.ts sends people to, such as "under Elements". Returns whether there is one. */
export function unfoldNamed(line: string): boolean {
  const named = [...sections.values()].filter(s => new RegExp(`\\b[Uu]nder ${s.name}\\b`).test(line)).sort((a, b) => b.name.length - a.name.length)[0];
  if (named) unfold(named.id);
  return !!named;
}
/** Unfolds it and its side, for something that wants to be seen. */
export function openSection(id: string) {
  if (!sections.has(id)) return;
  unfold(id);
  openSide(layout.left.includes(id) ? 'left' : 'right', true);
}
