// Shows where things went that you moved between an open chest and your bag or bar: they fly there, wait for the server's answer, and then their stack pops, says "+12" and counts up.
// It only knows places and how many lie in each, and finds them on the page through `elementOf`, so any layout of the bag and the chest can use it. What it shows comes from what really changed, never from what was asked for, and only for your own moves.
import type { ItemId } from '../../rules/items';
import { moves, SWAPS, travels } from './swap-motion';
import { picture } from './pictures';
import type { Place } from './places';
import './arrivals.css';

export type Side = 'chest' | 'mine';
/** One stack where it lies. */
export interface Spot { place: Place; item: ItemId; count: number }
type Point = { x: number; y: number };
export interface Shelves {
  /** Where the flying things are drawn. */ over: HTMLElement;
  /** All stacks on one side. */ spots(side: Side): Spot[];
  elementOf(place: Place, item: ItemId): HTMLElement | null;
  /** Which chest is open, or null while nothing is to be shown. */ open(): number | null;
}

/** How long to wait for the server, how long to trust where something was to go although it seems to lie elsewhere (two answers can come one after the other), and how long the pop, the counting and the number last, in milliseconds. */
const WAITS = 5000, TRUSTS = 250, POP = 340, COUNTS = 480, SAYS = 1500, FADES = 300;
/** How much larger a stack gets as it pops. */
const LARGER = 0.16;

interface Flight { e: HTMLElement; place: Place; to: Point; lands: number }
interface Move { side: Side; item: ItemId; left: number; from: Point | null; flights: Flight[]; until: number; seen: number }
interface Gain { side: Side; place: Place; item: ItemId; had: number; more: number; starts: number; flight: Flight | null; badge: HTMLElement | null; on: HTMLElement | null }

export const keyOf = (p: Place) => ('cell' in p ? `${p.in}-${p.cell}` : 'slot' in p ? `${p.in}-${p.slot}` : p.in);
const middle = (r: DOMRect): Point => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const total = (spots: readonly Spot[]) => spots.reduce((sum, s) => sum + s.count, 0);

/** The part of the page in which something can be seen, as far as it scrolls. */
const frameOf = (e: HTMLElement) => e.closest('.pockets')?.getBoundingClientRect();
export function inSight(e: HTMLElement): boolean {
  const f = frameOf(e), { x, y } = middle(e.getBoundingClientRect());
  return !f || (y > f.top && y < f.bottom && x > f.left && x < f.right);
}

export function arrivals({ over, spots, elementOf, open }: Shelves) {
  let moving: Move[] = [], gains: Gain[] = [], chest: number | null = null, running = false, lookedAt = 0;
  /** What lay there before the moves that are still on their way. */
  const before = new Map<string, Spot[]>();
  const of = (side: Side, item: ItemId) => spots(side).filter(s => s.item === item);

  function fly(item: ItemId, count: number, from: Point, place: Place): Flight | null {
    const target = elementOf(place, item);
    if (!target || !moves(over)) return null;
    if (!inSight(target)) target.scrollIntoView({ block: 'nearest' });
    const r = target.getBoundingClientRect(), to = middle(r), e = document.createElement('div');
    e.className = 'flier'; e.innerHTML = `${picture(item)}${count > 1 ? `<b class="count">${count}</b>` : ''}`;
    e.style.setProperty('--wide', `${Math.min(r.width, r.height) * 0.66}px`);
    // It stays where it landed until the stack takes it in.
    e.style.transform = `translate(${to.x}px, ${to.y}px)`;
    over.append(e); travels(e, [from.x, from.y], [to.x, to.y], { most: 170 });
    return { e, place, to, lands: performance.now() + SWAPS.time };
  }
  const calmed = (g: Gain) => { if (g.on) { g.on.classList.remove('gained', 'lands'); g.on.style.scale = ''; g.on = null; } };
  function stop() {
    for (const m of moving) for (const f of m.flights) f.e.remove();
    for (const g of gains) { calmed(g); g.badge?.remove(); g.flight?.e.remove(); }
    moving = []; gains = []; before.clear();
  }
  function begin() { if (!running) { running = true; requestAnimationFrame(frame); } }

  /** You move so many of it to a side. parts: where they should land, if that is known, and they fly there at once. Otherwise they set off as soon as it is clear where they went. */
  function expect(side: Side, item: ItemId, count: number, from: Point | null, parts: readonly { place: Place; count: number }[] = []) {
    const at = open();
    if (at === null || count < 1) return;
    if (at !== chest) { stop(); chest = at; }
    const key = `${side} ${item}`;
    if (!before.has(key)) before.set(key, of(side, item));
    moving.push({ side, item, left: count, from, flights: from ? parts.flatMap(p => fly(item, p.count, from, p.place) ?? []) : [], until: performance.now() + WAITS, seen: 0 });
    begin();
  }

  function look(now: number) {
    lookedAt = now;
    if (open() !== chest) { stop(); return; }
    let scrolled = false;
    // What came into the bag may move on into the bar a moment later, and somebody else may take some of it again.
    gains = gains.filter(g => {
      const all = of(g.side, g.item), is = all.find(s => keyOf(s.place) === keyOf(g.place)) ?? all.find(s => s.count >= g.more && !gains.some(o => o !== g && o.item === g.item && keyOf(o.place) === keyOf(s.place)));
      if (!is) { calmed(g); g.badge?.remove(); g.flight?.e.remove(); return false; }
      if (keyOf(is.place) !== keyOf(g.place)) {
        g.place = is.place;
        if (g.flight) { const from = middle(g.flight.e.getBoundingClientRect()); g.flight.e.remove(); g.flight = fly(g.item, g.more, from, is.place); g.starts = g.flight?.lands ?? now; }
      }
      g.had = Math.max(0, is.count - g.more);
      return true;
    });
    for (const m of moving) {
      const key = `${m.side} ${m.item}`, was = before.get(key) ?? [], is = of(m.side, m.item);
      let some = Math.min(m.left, total(is) - total(was));
      if (some <= 0) continue;
      const had = (s: Spot) => was.find(w => keyOf(w.place) === keyOf(s.place))?.count ?? 0, grew = is.filter(s => s.count > had(s));
      m.seen ||= now;
      if (m.flights.length && now - m.seen < TRUSTS && !m.flights.every(f => grew.some(s => keyOf(s.place) === keyOf(f.place)))) continue;
      before.set(key, is);
      for (const s of grew) {
        const more = Math.min(some, s.count - had(s));
        if (more <= 0) break;
        some -= more; m.left -= more;
        const e = elementOf(s.place, m.item);
        if (e && !scrolled && !inSight(e)) { e.scrollIntoView({ block: 'nearest' }); scrolled = true; }
        const there = m.flights.findIndex(f => keyOf(f.place) === keyOf(s.place)), stray = there < 0 ? m.flights.shift() : undefined;
        const from = stray?.to ?? m.from, flight = there >= 0 ? m.flights.splice(there, 1)[0]! : from && fly(m.item, more, from, s.place);
        stray?.e.remove();
        const old = gains.find(g => keyOf(g.place) === keyOf(s.place) && g.item === m.item);
        if (old) {
          // One more while the last one still shows: the number grows, and it pops again.
          if (old.flight) { old.flight.e.remove(); }
          old.more += more; old.flight = flight; old.starts = Math.max(now, flight?.lands ?? 0);
        } else gains.push({ side: m.side, place: s.place, item: m.item, had: s.count - more, more, starts: Math.max(now, flight?.lands ?? 0), flight, badge: null, on: null });
      }
    }
    moving = moving.filter(m => {
      if (m.left > 0 && now < m.until) return true;
      for (const f of m.flights) f.e.remove();
      return false;
    });
    for (const key of [...before.keys()]) if (!moving.some(m => `${m.side} ${m.item}` === key)) before.delete(key);
  }

  function show(g: Gain, now: number): boolean {
    const t = now - g.starts, e = elementOf(g.place, g.item);
    if (e !== g.on) { calmed(g); g.on = e; }
    if (!e) { g.badge?.remove(); g.flight?.e.remove(); return false; }
    const number = e.querySelector('.count'), says = (n: number) => { const text = String(n); if (number && number.textContent !== text) number.textContent = text; };
    if (t < 0) { if (g.had > 0) says(g.had); else e.classList.add('lands'); return true; }
    g.flight?.e.remove(); g.flight = null;
    e.classList.remove('lands'); e.classList.add('gained');
    if (moves(over)) e.style.scale = t < POP ? String(1 + LARGER * Math.sin(Math.PI * t / POP)) : '';
    says(g.had + (g.had > 0 && moves(over) ? Math.round(g.more * Math.min(1, t / COUNTS)) : g.more));
    if (g.had > 0) { // In an empty pocket the number itself says it.
      if (!g.badge) { g.badge = document.createElement('b'); g.badge.className = 'more'; over.append(g.badge); }
      const r = e.getBoundingClientRect(), text = `+${g.more}`;
      if (g.badge.textContent !== text) g.badge.textContent = text;
      g.badge.hidden = !inSight(e);
      g.badge.style.translate = `${r.left + r.width / 2}px ${r.top + (moves(over) ? 6 * (1 - Math.min(1, t / POP)) : 0)}px`;
      g.badge.style.opacity = String(Math.min(1, (SAYS - t) / FADES));
    }
    if (t < SAYS) return true;
    calmed(g); g.badge?.remove();
    return false;
  }
  function frame() {
    const now = performance.now();
    if (moving.length && now - lookedAt > 100) look(now);
    else if (open() !== chest) stop();
    gains = gains.filter(g => show(g, now));
    if (moving.length || gains.length) requestAnimationFrame(frame); else running = false;
  }
  return {
    expect,
    /** After the page was drawn: finds what has come, before anybody sees the new number. */
    drawn() { if (!moving.length && !gains.length) return; const now = performance.now(); look(now); gains = gains.filter(g => show(g, now)); },
  };
}
