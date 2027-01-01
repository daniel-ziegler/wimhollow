// Moving things between the bag, the bar, what you wear and an open chest, in one way everywhere: drag it, or click it and then where it goes. ui/places.ts has the rules, ui/swap-motion.ts how it moves, shared with the patchwork.
// Pockets with room get the patchwork's quiet tint. What is held settles where it will go, and what makes room shows its way there, all before letting go.
import { isRecipeId, isSeed, itemInfo, ITEMS, listItems, packOf, spacesIn, takesSpace, wearOf, type ItemId, type Items, type WearSlot } from '../../../rules/items';
import { isFood } from '../../../rules/food';
import type { Stack } from '../../../rules/slots';
import { kept as stored } from '../pane';
import { TEST } from '../../address';
import { picture } from '../pictures';
import { arrivals, inSight, keyOf, type Side, type Spot } from '../arrivals';
import { arrange, keep, planFor, samePlace, type Around, type Held, type Kept, type Lying, type Place, type Plan, type Wish } from '../places';
import { goneSince, moves, showsAgain, SWAPS, travels } from '../swap-motion';
import './carry.css';

/** What this needs from the bag, which knows what is where and does the moving. */
export interface Host {
  /** How many slots the bar has. */ slots: () => number; /** What each of them is kept for, if anything. */ keeps: () => readonly (ItemId | null)[] | undefined;
  hud: HTMLElement; main: HTMLElement; crate: HTMLElement; behind: HTMLElement;
  bag(): Readonly<Items>; isOpen(): boolean; /** The page with the items shows. */ onItems(): boolean;
  stacks(item: ItemId): Stack[]; inSlot(slot: number): ItemId | null; stackIn(slot: number): Stack | undefined;
  worn(): Around['worn']; gear: () => boolean; order(a: ItemId, b: ItemId): number;
  /** What the bag shows: not patches that have their own page. */ shows(item: ItemId): boolean;
  chest(): { id: number; stacks: Lying[] } | null;
  move(item: ItemId | null, slot: number, swap: boolean, stack?: Stack): void;
  wear(item: ItemId, slot: string): void; takeOff(slot: string): void;
  putIn(item: ItemId, some: number, stack?: Stack): void; takeOut(item: ItemId, some: number, to: number | 'bag'): void;
  drop(item: ItemId, stack?: Stack, at?: { x: number; y: number } | null): void;
  /** The rows above the hotbar are unfolded, without the bag's window: one click sends something to the other side at once. */ quick(): boolean;
  /** Whether a click on gear is all it takes to put it on. */ wearsAtOnce(item: ItemId): boolean;
  /** Hears about every click on a place. True if that is all it does, so that nothing is taken up. */ chooses(item: ItemId | null): boolean;
  say(text: string): void; draw(): void;
  /** Opens the page of the Cooking Book. */ reads(): void;
}
/** How far a press moves before it is a drag, in pixels, how soon a second one makes two of it, in milliseconds, and how far beside a slot still counts, in slots. */
const DRAG = 7, TWICE = 350, BESIDE = 0.8;
/** How long a pocket waits for what was put there, while the rules answer, in milliseconds. */
const WAITS = 1500;
const NEW = 9, PLACES = '[data-cell], [data-slot], [data-wear], [data-item]';

export function carrying(host: Host) {
  const { hud, main, crate } = host, hotbar = hud.querySelector<HTMLElement>('#hotbar')!, over = document.createElement('div'), ghost = document.createElement('div');
  over.id = 'carry'; over.setAttribute('aria-hidden', 'true'); ghost.className = 'held'; ghost.hidden = true;
  over.append(ghost); hud.append(over);

  // ---- what lies where ----
  const cells = new Map<string, readonly Kept[]>(TEST === null ? Object.entries(stored.read<Record<string, Kept[]>>('pockets') ?? {}) : []);
  let wishes: (Wish & { of: string; until: number })[] = [];
  const wish = (into: string, item: ItemId, at: number, leaves?: ItemId, fills = false) => { if (at < 0) return; wishes.push({ of: into, item, cell: at, leaves, fills, until: performance.now() + WAITS }); };
  const chestOf = () => { const at = host.chest(); return at ? `chest-${at.id}` : ''; };
  function laid(of: string, stacks: readonly Lying[], least: number) {
    const now = performance.now(), had = cells.get(of) ?? [];
    wishes = wishes.filter(w => w.until > now);
    // In a chest a stack gets full only by what is put onto it, also by somebody else. Into the bag a full one can come from the bar.
    const full = of === 'bag' ? [] : had.flatMap((k, cell) => (k?.started ? [{ item: k.item, cell, fills: true }] : []));
    const next = arrange(had, stacks, least, [...full, ...wishes.filter(w => w.of === of)]), is = keep(next);
    if (JSON.stringify(is) !== JSON.stringify(had)) { cells.set(of, is); if (TEST === null) stored.write('pockets', Object.fromEntries([...cells].slice(-12))); }
    return next;
  }
  const mine = () => listItems(host.bag()).filter(([item]) => host.shows(item)).map(([item]) => item).sort(host.order);
  function inBag(): (Lying | null)[] {
    return laid('bag', mine().filter(takesSpace).flatMap(item => host.stacks(item).flatMap((s, nth) => (s.slot === null ? [{ item, count: s.count, started: s.started, nth }] : []))), spacesIn(host.bag()));
  }
  /** A few pockets more than it has things, because a chest never gets full. */
  const inChest = (): (Lying | null)[] => { const at = host.chest(); return at ? laid(chestOf(), at.stacks, host.quick() ? Math.max(27, Math.ceil((at.stacks.length + 1) / 9) * 9) : Math.max(20, Math.ceil((at.stacks.length + 1) / 5) * 5)) : []; };
  /** What takes no pocket. In the bar it lies there. */
  const spare = (item: ItemId) => host.bag()[item] ?? 0;
  const unpocketed = () => mine().filter(item => !takesSpace(item) && !(item === 'deeper_backpack' && packOf(host.bag())) && spare(item) > 0 && host.stacks(item).every(s => s.slot === null));
  const around = (): Around => ({ bag: inBag(), chest: host.chest() ? inChest() : null, bar: Array.from({ length: host.slots() }, (_, i) => { const item = host.inSlot(i), s = host.stackIn(i); return item && s ? { item, count: s.count } : null; }), keeps: host.keeps(), worn: host.worn(), gear: host.gear(), mine: host.bag() });
  /** Sorts the pockets of the bag or of the chest once. After that everything stays where it is put. */
  function tidy(chest: boolean) { if (chest) cells.delete(chestOf()); else cells.delete('bag'); wishes = []; let_(); host.draw(); }

  // ---- in hand ----
  let held: (Held & { stack?: Stack }) | null = null, press: { id: number; x: number; y: number; moving: boolean; place: Place | null; again: boolean; wide: number } | null = null;
  let at: { x: number; y: number } | null = null, touch = false, plan: { is: Plan; key: string; since: number } | null = null, clicked = { key: '', when: 0 }, swallow = false;
  function placeOf(e: Element | null): Place | null {
    const data = e?.closest<HTMLElement>(PLACES)?.dataset;
    if (!data) return null;
    if (data.cell !== undefined) return { in: crate.contains(e) ? 'chest' : 'bag', cell: Number(data.cell) };
    if (data.slot) return Number(data.slot) === NEW ? { in: 'new' } : Number(data.slot) < NEW ? { in: 'bar', slot: Number(data.slot) } : null;
    return data.wear ? { in: 'worn', slot: data.wear as WearSlot } : { in: 'gear' };
  }
  /** What someone takes up there. */
  function lying(place: Place, item?: ItemId): (Held & { stack?: Stack }) | null {
    if (place.in === 'bag') { const s = inBag()[place.cell]; return s ? { item: s.item, count: s.count, from: place, stack: host.stacks(s.item)[s.nth] } : null; }
    if (place.in === 'chest') { const s = inChest()[place.cell]; return s ? { item: s.item, count: s.count, from: place } : null; }
    if (place.in === 'bar' || place.in === 'new') { const slot = place.in === 'bar' ? place.slot : NEW, it = host.inSlot(slot), stack = host.stackIn(slot); return it && stack ? { item: it, count: stack.count, from: place, stack } : null; }
    if (place.in === 'worn') { const it = host.worn()[place.slot]; return it ? { item: it, count: 1, from: place } : null; }
    return item && place.in === 'gear' && spare(item) > 0 ? { item, count: spare(item), from: place } : null;
  }
  const seen = (e: HTMLElement) => e.checkVisibility({ visibilityProperty: true });
  const middle = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  /** Where a place is on the screen right now. */
  function elementOf(p: Place, item?: ItemId): HTMLElement | null {
    const find = (where: Element, what: string) => [...where.querySelectorAll<HTMLElement>(what)].find(seen) ?? null;
    if (p.in === 'bag') return find(main, `[data-cell="${p.cell}"]`) ?? find(hotbar, `[data-cell="${p.cell}"]`);
    if (p.in === 'chest') return find(crate, `[data-cell="${p.cell}"]`);
    if (p.in === 'bar' || p.in === 'new') return find(hud, `[data-slot="${p.in === 'bar' ? p.slot : NEW}"]`);
    if (p.in === 'worn') return find(hud, `[data-wear="${p.slot}"]`);
    return p.in === 'gear' ? (item && find(main, `.pocket[data-item="${item}"]:not([data-cell])`)) || find(main, '[data-hole]') || (item && find(hotbar, `.seed[data-item="${item}"]`)) || null : null;
  }
  // ---- where things went between a chest and the bag ----
  const stacksAt = (side: Side): Spot[] => {
    const all = around(), inCells = (where: 'bag' | 'chest') => (all[where] ?? []).flatMap((s, cell) => (s ? [{ place: { in: where, cell }, item: s.item, count: s.count }] : []));
    return side === 'chest' ? inCells('chest') : [...inCells('bag'), ...all.bar.flatMap((s, slot) => (s ? [{ place: { in: 'bar' as const, slot }, ...s }] : [])), ...unpocketed().map(item => ({ place: { in: 'gear' as const }, item, count: spare(item) }))];
  };
  const come = arrivals({ over, spots: stacksAt, elementOf, open: () => host.chest()?.id ?? null });
  let going = false;
  /** You ask the rules to move so many of it to that side. What is dragged or clicked across says itself where it goes. */
  function expects(side: Side, item: ItemId, count: number) {
    if (going) return;
    const from = stacksAt(side === 'chest' ? 'mine' : 'chest').flatMap(s => (s.item === item ? elementOf(s.place, item) ?? [] : [])).find(inSight), into = side === 'chest' ? inChest() : inBag();
    into.forEach((s, cell) => { if (s?.item === item && s.started) wish(side === 'chest' ? chestOf() : 'bag', item, cell, undefined, true); });
    come.expect(side, item, count, from ? middle(from.getBoundingClientRect()) : null);
  }
  /** The place under a point, or the one that is meant beside it, and the pockets around it, the nearest first. */
  function aimAt({ x, y }: { x: number; y: number }): { to: Place | null; near: number[]; on: HTMLElement | null } {
    const e = document.elementFromPoint(x, y), far = (r: DOMRect) => Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y), direct = e?.closest<HTMLElement>(PLACES) ?? null;
    if (e === host.behind || (host.quick() && e?.id === 'view')) return { to: { in: 'ground' }, near: [], on: null };
    const where = crate.contains(e) ? crate : main.contains(e) || e?.closest('#satchel') ? main : e?.closest<HTMLElement>('.unfolded') ?? null, strip = where?.matches('.unfolded') ? null : e?.closest<HTMLElement>('.strap, .gear, #hotbar, #worn');
    const near = where ? [...where.querySelectorAll<HTMLElement>('[data-cell]')].map(c => [Number(c.dataset.cell), far(c.getBoundingClientRect())] as const).sort((a, b) => a[1] - b[1]).map(([cell]) => cell) : [];
    const to = placeOf(direct);
    if (to) return { to, near, on: direct };
    if (strip) { // Between two slots it is the closer one.
      const best = [...strip.querySelectorAll<HTMLElement>('[data-slot], [data-wear]')].filter(seen).map(s => ({ s, r: s.getBoundingClientRect() })).sort((a, b) => far(a.r) - far(b.r))[0];
      return best && far(best.r) < best.r.width * BESIDE ? { to: placeOf(best.s), near, on: best.s } : { to: null, near, on: null };
    }
    return { to: where ? { in: where === crate ? 'chest' : 'bag', cell: -1 } : null, near, on: null };
  }
  function let_() { held = null; press = null; plan = null; at = null; }
  const take = (h: ReturnType<typeof lying>) => { held = h; plan = null; host.say(''); };

  // ---- drawing ----
  const MARKS = ['has-room', 'aimed', 'joins', 'cannot', 'gives', 'leaves'];
  const size = (r: DOMRect) => Math.min(r.width, r.height) * 0.66;
  let flier: { e: HTMLElement; since: number } | null = null, landing: { place: Place; item: ItemId; until: number }[] = [];
  const picks = (e: HTMLElement, item: ItemId, wide: number, count = 0) => { e.innerHTML = `${picture(item)}${count > 1 ? `<b class="count">${count}</b>` : ''}`; e.style.setProperty('--wide', `${wide}px`); };
  /** Puts all marks on what is there now. Nothing is drawn anew, so a finger never loses what it is on. */
  function mark() {
    for (const e of hud.querySelectorAll<HTMLElement>(MARKS.map(m => `.${m}`).join())) e.classList.remove(...MARKS);
    const now = performance.now();
    landing = landing.filter(l => l.until > now);
    for (const e of hud.querySelectorAll('.lands')) e.classList.remove('lands');
    for (const e of hud.querySelectorAll('.shuts, #worn .takes')) e.classList.remove('shuts', 'takes');
    for (const l of landing) elementOf(l.place, l.item)?.classList.add('lands');
    document.body.classList.toggle('carrying', !!held); const seed = !!held && isSeed(held.item); document.body.classList.toggle('carrying-seed', seed); document.body.classList.toggle('carrying-gear', !!held && !seed && !takesSpace(held.item)); document.body.classList.toggle('grabs', !!press?.moving); document.body.classList.toggle('dragging', !!press?.moving);
    if (!held || !host.isOpen()) { ghost.hidden = true; says(''); flier?.e.remove(); flier = null; return; }
    const all = around(), source = elementOf(held.from, held.item);
    source?.classList.add('leaves');
    for (const e of hud.querySelectorAll<HTMLElement>('[data-cell], [data-slot], [data-wear], [data-hole]')) {
      const place = e.dataset.hole !== undefined ? { in: 'gear' as const } : placeOf(e), p = place && planFor(held, place, all, []);
      if (place && p?.ok && !p.swap && samePlace(p.to, place)) e.classList.add('has-room');
      // What you wear stands in the same bar as the rest, so its slots say at once whether this is for them.
      if (place?.in === 'worn' && e.closest('#worn')) e.classList.add(p?.ok ? 'takes' : 'shuts');
    }
    const aim = at && aimAt(at), is = aim?.to ? planFor(held, aim.to, all, aim.near) : null, key = is ? JSON.stringify([is, aim?.to]) : '';
    if (key !== (plan?.key ?? '')) { plan = is && { is, key, since: now }; flier?.e.remove(); flier = null; }
    const target = is?.ok ? elementOf(is.to, held.item) : null, joins = is?.ok ? is.joins : undefined, r = joins ? undefined : target?.getBoundingClientRect();
    if (is?.ok && is.rest) elementOf(is.rest.to, held.item)?.classList.add('aimed');
    // Onto a stack: that lights up, wherever it lies, and what is in hand stays with the pointer.
    if (target) target.classList.add(joins ? 'joins' : 'aimed'); else if (is && !is.ok) aim?.on?.classList.add('cannot');
    // Under a mouse it follows the pointer until there is a place for it, and then it lies there already.
    const wide = press?.wide ?? (source ? size(source.getBoundingClientRect()) : 48), to = r ? middle(r) : at;
    ghost.hidden = !to || (!press?.moving && touch);
    if (to && !ghost.hidden) {
      if (ghost.dataset.of !== `${held.item} ${held.count}`) { ghost.dataset.of = `${held.item} ${held.count}`; picks(ghost, held.item, wide, held.count); }
      ghost.style.setProperty('--wide', `${r ? size(r) : wide}px`);
      ghost.style.setProperty('--lift', String(SWAPS.lift)); ghost.style.translate = `${to.x}px ${to.y - (r ? 5 : 0)}px`; ghost.classList.toggle('snaps', !!r); ghost.classList.toggle('falls', host.quick() && !!is?.ok && is.to.in === 'ground');
    }
    const swap = is?.ok ? is.swap : undefined, goes = swap && elementOf(swap.to, swap.item)?.getBoundingClientRect();
    if (swap && target) target.classList.add('gives');
    if (swap && r && goes && !flier && plan) {
      const e = document.createElement('div'), a = middle(r), b = middle(goes);
      e.className = 'flier'; picks(e, swap.item, size(r)); over.prepend(e); flier = { e, since: plan.since };
      const place = (part: number, opacity: number) => ({ transform: `translate(${a.x + (b.x - a.x) * part}px, ${a.y + (b.y - a.y) * part}px) scale(${1 + Math.sin(Math.PI * part) * 0.12})`, opacity });
      if (moves(e)) showsAgain(e, place, 1, plan.since); else e.style.transform = place(0.5, 1).transform;
    }
    // Below the pockets, as in the patchwork: nothing ever lies over them.
    const why = host.quick() && is && !is.ok ? is.why : '';
    if (ghost.dataset.why !== why) ghost.dataset.why = why;
    says(!is ? '' : !is.ok ? `${is.why}.` : is.to.in === 'ground' ? `Drop the ${ITEMS[held.item].name}` : swap ? `Swap with ${ITEMS[swap.item].name}` : joins ? `Goes onto the stack ${is.to.in === 'chest' ? 'in the chest' : is.to.in === 'bar' ? 'on your hotbar' : 'in your inventory'}` : '', !!is && !is.ok);
  }
  function says(text: string, no = false) { const line = main.querySelector('.hint .will'); if (line) { line.textContent = text; line.classList.toggle('no', no); } }

  // ---- letting go ----
  /** Does what was shown, and lets both travel the rest of their way. */
  function go(p: Plan, moved: Held & { stack?: Stack }) {
    if (!p.ok) { host.say(`${p.why}.`); return; }
    const { item, count, from, stack } = moved, { to, swap, joins, rest } = p, all = around();
    const was = ghost.hidden ? elementOf(from, item)?.getBoundingClientRect() : ghost.getBoundingClientRect(), target = elementOf(to, item)?.getBoundingClientRect(), there = swap && target, part = swap ? goneSince(plan?.since) : 0;
    const slotOf = (q: Place) => (q.in === 'bar' ? q.slot : q.in === 'new' ? NEW : null), of = slotOf(from);
    const other = swap && to.in === 'bar' ? host.stackIn(to.slot) : swap && to.in === 'bag' ? host.stacks(swap.item)[all.bag[to.cell]!.nth] : undefined;
    held = null; plan = null;
    // Between a chest and the bag they land for good only once the rules have answered.
    const crosses = to.in !== 'ground' && to.in !== 'worn' && (from.in === 'chest') !== (to.in === 'chest');
    if (crosses) {
      come.expect(to.in === 'chest' ? 'chest' : 'mine', item, count, was ? middle(was) : null, [{ place: to, count: joins ?? count }, ...(rest ? [{ place: rest.to, count: rest.count }] : [])]);
      const of = to.in === 'chest' ? chestOf() : 'bag';
      if (joins && 'cell' in to) wish(of, item, to.cell, undefined, true);
      if (rest && 'cell' in rest.to) wish(of, item, rest.to.cell);
    }
    going = crosses;
    if (swap && 'cell' in swap.to) wish(swap.to.in === 'bag' ? 'bag' : chestOf(), swap.item, swap.to.cell, item);
    if (from.in === to.in && 'cell' in from && 'cell' in to) {
      const name = from.in === 'bag' ? 'bag' : chestOf(), all = [...cells.get(name) ?? []], a = all[from.cell] ?? null;
      all[from.cell] = all[to.cell] ?? null; all[to.cell] = a; cells.set(name, Array.from(all, k => k ?? null));
    } else if (to.in === 'ground') { host.drop(item, stack ?? { count, slot: null, started: false }, at); return; }
    else if (to.in === 'chest') { if (!joins) wish(chestOf(), item, to.cell); host.putIn(item, count, stack); }
    else if (to.in === 'worn') { if (from.in === 'chest') host.takeOut(item, 1, 'bag'); host.wear(item, to.slot); }
    else if (from.in === 'worn') { if (to.in === 'bag') wish('bag', item, to.cell); if (swap) host.wear(swap.item, from.slot); else host.takeOff(from.slot); }
    else if (from.in === 'chest') {
      if (swap) host.putIn(swap.item, other?.count ?? 1, other);
      if (to.in === 'bag' && !joins) wish('bag', item, to.cell);
      host.takeOut(item, count, to.in === 'bar' && !joins ? to.slot : 'bag');
    } else if (to.in === 'bar') host.move(item, to.slot, from.in === 'bar', stack);
    // Out of the bar, and in a full bag what lies there takes its slot.
    else if (of !== null) { if (to.in === 'bag') wish('bag', item, to.cell); if (swap && other) host.move(swap.item, of, false, other); else host.move(null, of, false); }
    going = false;
    const until = performance.now() + SWAPS.time * 0.92;
    const flies = (what: ItemId, a: { x: number; y: number }, place: Place, b: DOMRect | undefined, much = 0) => {
      if (!b || !moves(over)) return;
      const e = document.createElement('div'), z = middle(b);
      e.className = 'flier'; picks(e, what, size(b), much); over.append(e); landing.push({ place, item: what, until });
      travels(e, [a.x, a.y], [z.x, z.y], { most: 170 }).onfinish = () => e.remove();
    };
    const goes = swap && elementOf(swap.to, swap.item)?.getBoundingClientRect();
    if (swap && there && goes) { const a = middle(there), b = middle(goes); flies(swap.item, { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part }, swap.to, goes, other?.count); }
    if (was && !crosses) flies(item, middle(was), to, target, count);
    setTimeout(mark, SWAPS.time);
  }
  const freeIn = ({ bar, keeps }: Around, item: ItemId) => { const own = bar.findIndex((s, i) => !s && keeps?.[i] === item); return own >= 0 ? own : bar.findIndex((s, i) => !s && !keeps?.[i]); };
  const NOWHERE = 'Your hotbar is full';
  /** Food has no word for its use. It is simply eaten. */
  const isHandy = (item: ItemId) => itemInfo(item).use !== undefined || isFood(item);
  /** In a full bar, something to place, plant or eat takes the slot of the last thing that only lies there, such as branches. Goals ask people to put down what they were just given, and their bar is full by then. */
  const givesWay = ({ bar, keeps }: Around, item: ItemId) => (isHandy(item) ? bar.findLastIndex((s, i) => s && !keeps?.[i] && !isHandy(s.item)) : -1);
  /** Shift and a click, or two clicks: to the other side at once. That is the chest while one is open, and otherwise the bar or what you wear. */
  function across(h: Held & { stack?: Stack }) {
    const all = around(), chest = host.chest(), free = freeIn(all, h.item), slot = free >= 0 ? free : givesWay(all, h.item), cells = (n: number) => Array.from({ length: n }, (_, i) => i);
    const to: Place | null = h.from.in === 'chest' || h.from.in === 'worn' ? { in: 'bag', cell: -1 } : chest ? { in: 'chest', cell: -1 } : host.gear() && wearOf(h.item) ? { in: 'worn', slot: wearOf(h.item)! } : h.from.in === 'bar' ? { in: 'bag', cell: -1 } : slot >= 0 ? { in: 'bar', slot } : null;
    const p = to ? planFor(h, to, all, cells(Math.max(all.bag.length, all.chest?.length ?? 0))) : null;
    let_(); ghost.hidden = true;
    if (p) go(p, h); else if (!to) host.say(`${NOWHERE}.`);
  }
  /** A click takes something up, and the next one puts it down. */
  function click(place: Place | null, h: ReturnType<typeof lying>, shift: boolean, when: number, point: { x: number; y: number }) {
    const key = place ? keyOf(place) + (place.in === 'gear' ? h?.item ?? '' : '') : '', twice = !!key && clicked.key === key && when - clicked.when < TWICE;
    clicked = { key: twice ? '' : key, when };
    // What you wear has its own row of other gear for a click (ui/swaps.ts).
    if (host.quick()) { if (h?.item === 'recipe_book' && !host.chest()) host.reads(); else if (h && place!.in !== 'worn') across(h); return; }
    if ((shift || twice) && h) { across(h); return; }
    if (held) {
      at = point;
      const { to, near } = aimAt(point), p = to && to.in !== 'ground' ? planFor(held, to, around(), near) : null, was = held;
      if (p) { if (!p.ok) { host.say(`${p.why}.`); return; } go(p, was); }
      let_(); return;
    }
    if (host.chooses(h?.item ?? null)) return;
    if (h?.item === 'recipe_book' && !host.chest()) { host.reads(); return; }
    if (h && place!.in !== 'worn' && !host.chest() && wearOf(h.item) && host.wearsAtOnce(h.item)) return;
    take(h); at = touch ? null : point;
  }
  hud.addEventListener('pointerdown', e => {
    const on = e.target as Element, inside = main.contains(on) || crate.contains(on) || !!on.closest('#hotbar, #worn');
    swallow = false;
    if (!host.isOpen() || !host.onItems() || e.button !== 0 || press || !inside || on.closest('nav, header, footer, .tabs, .hint, .shut, .edge')) return;
    const place = placeOf(on);
    if (!place && !held) return;
    touch = e.pointerType !== 'mouse';
    const item = on.closest<HTMLElement>('[data-item]')?.dataset.item as ItemId | undefined, box = on.closest(PLACES)?.getBoundingClientRect();
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, moving: false, place, again: false, wide: box ? size(box) : 48 };
    pressedOn = place && lying(place, item);
  }, true);
  let pressedOn: ReturnType<typeof lying> = null;
  addEventListener('pointermove', e => {
    if (!host.isOpen()) return;
    if (!press) { if (held && e.pointerType === 'mouse') { at = { x: e.clientX, y: e.clientY }; mark(); } return; }
    if (press.id !== e.pointerId) return;
    if (!press.moving) { if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG || !pressedOn) return; take(pressedOn); press.moving = true; }
    at = { x: e.clientX, y: e.clientY }; mark();
  });
  addEventListener('pointerup', e => {
    if (press?.id !== e.pointerId) return;
    const { moving, place } = press, point = { x: e.clientX, y: e.clientY }, was = held;
    press = null; swallow = true; setTimeout(() => { swallow = false; });
    if (moving && was) {
      at = point; mark();
      const { to, near } = aimAt(point), now = lying(was.from, was.item), p = to && now?.item === was.item ? planFor(now, to, around(), near) : null;
      // It may have been used up or taken meanwhile.
      if (p) go(p, now!);
      let_();
    } else click(place, pressedOn, e.shiftKey, e.timeStamp, point);
    pressedOn = null; host.draw();
  });
  addEventListener('pointercancel', e => { if (press?.id === e.pointerId) { let_(); pressedOn = null; host.draw(); } });

  return {
    mark() { mark(); come.drawn(); }, expects, tidy, let: () => { let_(); mark(); }, inBag, inChest, unpocketed, spare,
    /** While something moves, nothing is drawn anew: a finger would lose it. */ get moving() { return press?.moving === true; },
    get held() { return held; },
    /** Whether a click was dealt with here. Keys make clicks too, without a pointer. */
    pressed(e: MouseEvent): boolean {
      if (swallow) { swallow = false; return true; }
      const on = (e.target as Element).closest<HTMLElement>(PLACES), place = placeOf(on);
      if (!on || !place || isRecipeId(on.dataset.recipe)) return false;
      if (e.detail === 0) { const r = on.getBoundingClientRect(); click(place, lying(place, on.dataset.item as ItemId | undefined), e.shiftKey, e.timeStamp, middle(r)); host.draw(); }
      return true;
    },
    /** The buttons below, for whoever taps. */
    across() { const h = held; if (h) across(h); }, drop() { const h = held; let_(); if (h) host.drop(h.item, h.stack ?? { count: h.count, slot: null, started: false }); },
    /** A number key puts what is in hand into that slot. */
    toSlot(slot: number) { const h = held; if (!h || slot >= NEW) return; const p = planFor(h, { in: 'bar', slot }, around()); let_(); if (p) go(p, h); host.draw(); },
    /** The same for what the mouse is on. False if nothing lies there. */
    sends(on: HTMLElement, slot: number): boolean { const place = placeOf(on), h = place && lying(place, on.dataset.item as ItemId | undefined); if (!h) return false; const p = planFor(h, { in: 'bar', slot }, around()); if (p) go(p, h); host.draw(); return true; },
    /** Something may have gone while it was in hand. */
    check() { if (held && !press?.moving) { const now = lying(held.from, held.item); if (now?.item === held.item) held = now; else let_(); } },
  };
}
