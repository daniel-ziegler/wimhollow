// Which stack of an item lies in which slot of the bar. Rules and browser both use this, so that they always agree.
//
// A bag only knows how many someone has of each item. All stacks of it are full but one, the started one, which is used
// up first and fills up first. A slot holds one stack, so an item can have several. What has no slot is in the bag.
// How large a stack is depends on whose bag it is (carriedOf in items.ts), and can change while they carry it. Only counts are ever saved, so nothing gets lost then.
import { takesSpace, listItems, spacesIn, spacesUsed, stackOf, stacksOf, wearOf, type ItemId, type Items } from './items';

/** The hotbar: the first five slots of the inventory. The four places for what people wear stand beside them, so that both together are as wide as a row of nine. It was nine before, see `shorter` in features/bag.ts for what lay in the others. */
export const SLOTS = 5;
export type Bar = readonly (ItemId | null)[];
export const EMPTY_BAR: Bar = Array<null>(SLOTS).fill(null);
/** part: the slots with the started stack of their item. Of an item with none there, it is in the bag, or in its last slot once all of its stacks have one. */
export interface Slots { bar: Bar; part: readonly number[]; /** The item that each slot is kept for, if any. Nothing else ever lies there, also once that item ran out. Tobias asked for it. */ keeps?: Bar }
export const NO_SLOTS: Slots = { bar: EMPTY_BAR, part: [] };

type Bag = Readonly<Items>;
/** The item that a slot waits for: it is kept for that one and empty. */
export const waitsFor = ({ bar, keeps }: Slots, slot: number): ItemId | null => (bar[slot] ? null : keeps?.[slot] ?? null);
/** The slots that an item could lie in, for counting room: all but the empty ones kept for something else. */
export const openTo = (slots: Slots, item: ItemId | null): Bar => slots.bar.filter((_, i) => { const kept = waitsFor(slots, i); return !kept || kept === item; });
/** An empty slot for an item, the one kept for it first. -1 for none. */
export const emptyFor = (slots: Slots, item: ItemId | null): number => { const own = item ? slots.bar.findIndex((_, i) => waitsFor(slots, i) === item) : -1; return own >= 0 ? own : slots.bar.findIndex((there, i) => !there && !slots.keeps?.[i]); };
const count = (bag: Bag, item: ItemId) => bag[item] ?? 0;
export const slotsWith = (bar: Bar, item: ItemId) => bar.flatMap((other, i) => (other === item ? [i] : []));
/** The slot with the started stack, or -1 while it is in the bag. */
function startedIn(bag: Bag, { bar, part }: Slots, item: ItemId): number {
  const at = slotsWith(bar, item);
  return at.find(i => part.includes(i)) ?? (at.length >= stacksOf(item, count(bag, item), bag) ? at.at(-1) ?? -1 : -1);
}

export interface Stack { count: number; /** null in the bag. */ slot: number | null; started: boolean }
/** All stacks of an item: those in the bar first, and the started one last of those in the bag. */
export function stacksIn(bag: Bag, slots: Slots, item: ItemId): Stack[] {
  const has = count(bag, item), stacks = stacksOf(item, has, bag), size = stackOf(item, bag), started = startedIn(bag, slots, item), last = takesSpace(item) ? has - (stacks - 1) * size : has;
  const at = slotsWith(slots.bar, item).slice(0, stacks);
  return Array.from({ length: stacks }, (_, i) => { const slot = at[i] ?? null, is = slot === null ? started < 0 && i === stacks - 1 : slot === started; return { slot, started: is, count: is || !takesSpace(item) ? last : size }; });
}
/** How many lie in a slot. */
export const inSlotOf = (bag: Bag, slots: Slots, slot: number) => { const item = slots.bar[slot]; return item ? stacksIn(bag, slots, item).find(stack => stack.slot === slot)?.count ?? 0 : 0; };

type Cell = { item: ItemId; started: boolean } | null;
/** The slots with what is in them, so that a stack stays the same one wherever it goes. */
const lift = (bag: Bag, slots: Slots): Cell[] => slots.bar.map((item, i) => item && { item, started: startedIn(bag, slots, item) === i });
const lay = (cells: readonly Cell[], keeps: Bar | undefined): Slots => ({ bar: cells.map(cell => cell?.item ?? null), part: cells.flatMap((cell, i) => (cell?.started ? [i] : [])), ...(keeps && { keeps }) });

/** Empties the slots of stacks that were used up, and leaves everything else where it is. */
export function tidy(bag: Bag, slots: Slots): Slots {
  let { bar, part } = slots;
  for (const item of new Set(bar)) {
    if (!item) continue;
    for (let at = slotsWith(bar, item); at.length > stacksOf(item, count(bag, item), bag); at = slotsWith(bar, item)) {
      const gone = at.find(i => part.includes(i)) ?? at.at(-1)!;
      bar = bar.map((other, i) => (i === gone ? null : other)); part = part.filter(i => i !== gone);
    }
  }
  return bar === slots.bar ? slots : { ...slots, bar, part };
}
/** The slots once some items were used or added, before any stack gets a new slot. While all stacks were full, using one starts the one in hand, or else the last one in the bar. */
export function used(bag: Bag, slots: Slots, before: Bag, hand: number | null = null): Slots {
  let next = tidy(bag, slots);
  const started: number[] = [];
  for (const [item, had] of listItems(before)) {
    const at = slotsWith(next.bar, item);
    // The started stack got full, and the next one is started.
    if (stacksOf(item, count(bag, item), bag) > stacksOf(item, had, before) && at.some(i => next.part.includes(i))) next = { ...next, part: next.part.filter(i => !at.includes(i)) };
    if (count(bag, item) < had && had % stackOf(item, before) === 0 && at.length && !at.some(i => next.part.includes(i))) started.push(at.find(i => i === hand) ?? at.at(-1)!);
  }
  return started.length ? { ...next, part: [...next.part, ...started] } : next;
}
/** Puts a stack from the bag into a slot. started: the started one, if there is a choice. */
function fromBag(bag: Bag, slots: Slots, item: ItemId, started = false): Cell {
  const left = stacksOf(item, count(bag, item), bag) - slotsWith(slots.bar, item).length;
  return { item, started: startedIn(bag, slots, item) < 0 && (started || left <= 1) };
}
const putIn = (bag: Bag, slots: Slots, item: ItemId, slot: number): Slots => { const cells = lift(bag, slots); cells[slot] = fromBag(bag, slots, item); return lay(cells, slots.keeps); };
/** Puts stacks out of the bag into the empty slots that are kept for them. */
function refill(bag: Bag, slots: Slots): Slots {
  let next = slots;
  for (const slot of slots.bar.keys()) { const item = waitsFor(next, slot); if (item && slotsWith(next.bar, item).length < stacksOf(item, count(bag, item), bag)) next = putIn(bag, next, item, slot); }
  return next;
}
/** Gives every stack of an item that has no slot yet an empty one, as long as there are any. */
export function place(bag: Bag, slots: Slots, item: ItemId): Slots {
  if (slots.bar.includes(item)) return slots;
  let next = slots;
  for (let some = stacksOf(item, count(bag, item), bag); some > 0 && emptyFor(next, item) >= 0; some--) next = putIn(bag, next, item, emptyFor(next, item));
  return next;
}

/**
 * The slots once the bag has changed. Something new gets an empty slot, and so does every further stack of what is in the bar.
 * What no longer fits into the bag goes into free slots, too. fills: whether an item goes into the bar by itself.
 */
export function settle(bag: Bag, slots: Slots, before: Bag, fills: (item: ItemId) => boolean = () => true, hand: number | null = null): Slots {
  let next = refill(bag, used(bag, slots, before, hand));
  for (const [item, has] of listItems(bag)) {
    const had = count(before, item), at = slotsWith(next.bar, item), grew = stacksOf(item, has, bag) - stacksOf(item, had, before);
    if (grew <= 0) continue;
    if (!fills(item) || (had && !at.length)) continue;
    for (let some = had || !at.length ? grew : grew - 1; some > 0; some--) {
      if (slotsWith(next.bar, item).length >= stacksOf(item, has, bag)) break;
      const slot = emptyFor(next, item);
      if (slot < 0) break;
      next = putIn(bag, next, item, slot);
    }
  }
  while (spacesUsed(bag, next.bar) > spacesIn(bag)) {
    const { bar } = next, slot = emptyFor(next, null), rest = listItems(bag).filter(([id, has]) => takesSpace(id) && slotsWith(bar, id).length < stacksOf(id, has, bag)).map(([id]) => id);
    const item = rest.findLast(id => !bar.includes(id)) ?? rest.at(-1);
    if (slot < 0 || !item) break;
    next = putIn(bag, next, item, slot);
  }
  return next;
}

export interface Way { /** What was in the slot goes to where this came from. */ swap?: boolean; /** The slot it comes from, if not the bag. */ from?: number | null; /** From the bag: the started stack. */ started?: boolean }
/**
 * Puts a stack in a slot in place of whatever is there, or empties the slot with null. What leaves the bar needs room in
 * the bag, so in a full one it gets another free slot, and null means that there is none, or that the slot is kept for something else.
 * A slot stays kept for its item wherever people move that in the bar, and is free again once they take it out of there.
 */
export function rearrange(bag: Bag, slots: Slots, item: ItemId | null, slot: number, { swap = false, from, started = false }: Way = {}): Slots | null {
  const now = tidy(bag, slots), cells = lift(bag, now), there = cells[slot] ?? null, kept = now.keeps?.[slot];
  let keeps = now.keeps;
  if (item !== null && kept && kept !== item) return null;
  if (item !== null) {
    const at = slotsWith(now.bar, item);
    if (there?.item === item) return now;
    const out = typeof from === 'number' && at.includes(from) ? from : at.length < Math.max(1, stacksOf(item, count(bag, item), bag)) ? null : at[0]!;
    cells[slot] = out === null ? fromBag(bag, now, item, started) : cells[out]!;
    if (out !== null) cells[out] = swap ? there : null;
    if (out !== null && keeps?.[out]) keeps = keeps.map((other, i) => (i === slot ? item : i === out ? null : other));
  } else { cells[slot] = null; if (kept) keeps = keeps!.map((other, i) => (i === slot ? null : other)); }
  const next = lay(cells, keeps), spaces = spacesUsed(bag, next.bar);
  if (spaces <= spacesIn(bag) || spaces <= spacesUsed(bag, now.bar)) return next;
  const free = item === null || !there ? -1 : emptyFor(next, there.item);
  if (free < 0) return null;
  cells[free] = there;
  return lay(cells, keeps);
}
/** Empties a slot whose stack goes somewhere else than the bag. */
export const without = (bag: Bag, slots: Slots, slot: number): Slots => { const cells = lift(bag, slots); cells[slot] = null; return lay(cells, slots.keeps); };
/** Keeps a slot for what lies in it, or for anything again. Gear is put on with a click and so never kept. */
export function keep(slots: Slots, slot: number, on: boolean): Slots {
  const item = slots.bar[slot] ?? null;
  if (on ? !item || !!wearOf(item) : !slots.keeps?.[slot]) return slots;
  return { ...slots, keeps: slots.bar.map((_, i) => (i === slot ? (on ? item : null) : slots.keeps?.[i] ?? null)) };
}
