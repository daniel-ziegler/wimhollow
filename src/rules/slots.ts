// Which stack of an item lies in which slot of the bar. Rules and browser both use this, so that they always agree.
//
// A bag only knows how many someone has of each item. All stacks of it are full but one, the started one, which is used
// up first and fills up first. A slot holds one stack, so an item can have several. What has no slot is in the bag.
import { allGathered, freeSlot, gatherSpacesIn, isGathered, takesSpace, listItems, spacesIn, spacesUsed, stackOf, stacksOf, type ItemId, type Items } from './items';

export const SLOTS = 9;
export type Bar = readonly (ItemId | null)[];
export const EMPTY_BAR: Bar = Array<null>(SLOTS).fill(null);
/** part: the slots with the started stack of their item. Of an item with none there, it is in the bag, or in its last slot once all of its stacks have one. */
export interface Slots { bar: Bar; part: readonly number[] }
export const NO_SLOTS: Slots = { bar: EMPTY_BAR, part: [] };

type Bag = Readonly<Items>;
const count = (bag: Bag, item: ItemId) => bag[item] ?? 0;
export const slotsWith = (bar: Bar, item: ItemId) => bar.flatMap((other, i) => (other === item ? [i] : []));
/** The slot with the started stack, or -1 while it is in the bag. */
function startedIn(bag: Bag, { bar, part }: Slots, item: ItemId): number {
  const at = slotsWith(bar, item);
  return at.find(i => part.includes(i)) ?? (at.length >= stacksOf(item, count(bag, item)) ? at.at(-1) ?? -1 : -1);
}

export interface Stack { count: number; /** null in the bag. */ slot: number | null; started: boolean }
/** All stacks of an item: those in the bar first, and the started one last of those in the bag. */
export function stacksIn(bag: Bag, slots: Slots, item: ItemId): Stack[] {
  const has = count(bag, item), stacks = stacksOf(item, has), size = stackOf(item), started = startedIn(bag, slots, item), last = takesSpace(item) ? has - (stacks - 1) * size : has;
  const at = slotsWith(slots.bar, item).slice(0, stacks);
  return Array.from({ length: stacks }, (_, i) => { const slot = at[i] ?? null, is = slot === null ? started < 0 && i === stacks - 1 : slot === started; return { slot, started: is, count: is || !takesSpace(item) ? last : size }; });
}
/** How many lie in a slot. */
export const inSlotOf = (bag: Bag, slots: Slots, slot: number) => { const item = slots.bar[slot]; return item ? stacksIn(bag, slots, item).find(stack => stack.slot === slot)?.count ?? 0 : 0; };

type Cell = { item: ItemId; started: boolean } | null;
/** The slots with what is in them, so that a stack stays the same one wherever it goes. */
const lift = (bag: Bag, slots: Slots): Cell[] => slots.bar.map((item, i) => item && { item, started: startedIn(bag, slots, item) === i });
const lay = (cells: readonly Cell[]): Slots => ({ bar: cells.map(cell => cell?.item ?? null), part: cells.flatMap((cell, i) => (cell?.started ? [i] : [])) });

/** Empties the slots of stacks that were used up, and leaves everything else where it is. */
export function tidy(bag: Bag, slots: Slots): Slots {
  let { bar, part } = slots;
  for (const item of new Set(bar)) {
    if (!item) continue;
    for (let at = slotsWith(bar, item); at.length > stacksOf(item, count(bag, item)); at = slotsWith(bar, item)) {
      const gone = at.find(i => part.includes(i)) ?? at.at(-1)!;
      bar = bar.map((other, i) => (i === gone ? null : other)); part = part.filter(i => i !== gone);
    }
  }
  return bar === slots.bar ? slots : { bar, part };
}
/** The slots once some items were used or added, before any stack gets a new slot. While all stacks were full, using one starts the one in hand, or else the last one in the bar. */
export function used(bag: Bag, slots: Slots, before: Bag, hand: number | null = null): Slots {
  let next = tidy(bag, slots);
  const started: number[] = [];
  for (const [item, had] of listItems(before)) {
    const at = slotsWith(next.bar, item);
    // The started stack got full, and the next one is started.
    if (stacksOf(item, count(bag, item)) > stacksOf(item, had) && at.some(i => next.part.includes(i))) next = { ...next, part: next.part.filter(i => !at.includes(i)) };
    if (count(bag, item) < had && had % stackOf(item) === 0 && at.length && !at.some(i => next.part.includes(i))) started.push(at.find(i => i === hand) ?? at.at(-1)!);
  }
  return started.length ? { ...next, part: [...next.part, ...started] } : next;
}
/** Puts a stack from the bag into a slot. started: the started one, if there is a choice. */
function fromBag(bag: Bag, slots: Slots, item: ItemId, started = false): Cell {
  const left = stacksOf(item, count(bag, item)) - slotsWith(slots.bar, item).length;
  return { item, started: startedIn(bag, slots, item) < 0 && (started || left <= 1) };
}
const putIn = (bag: Bag, slots: Slots, item: ItemId, slot: number): Slots => { const cells = lift(bag, slots); cells[slot] = fromBag(bag, slots, item); return lay(cells); };
/** Gives every stack of an item that has no slot yet an empty one, as long as there are any. */
export function place(bag: Bag, slots: Slots, item: ItemId): Slots {
  if (slots.bar.includes(item)) return slots;
  let next = slots;
  for (let some = stacksOf(item, count(bag, item)); some > 0 && next.bar.includes(null); some--) next = putIn(bag, next, item, next.bar.indexOf(null));
  return next;
}

/**
 * The slots once the bag has changed. Something new gets an empty slot, and so does every further stack of what is in the bar.
 * What no longer fits into the bag goes into free slots, too. fills: whether an item goes into the bar by itself.
 */
export function settle(bag: Bag, slots: Slots, before: Bag, fills: (item: ItemId) => boolean = () => true, hand: number | null = null): Slots {
  let next = used(bag, slots, before, hand);
  for (const [item, has] of listItems(bag)) {
    const had = count(before, item), at = slotsWith(next.bar, item), grew = stacksOf(item, has) - stacksOf(item, had);
    if (grew <= 0) continue;
    if (!fills(item) || (had && !at.length)) continue;
    // What people gather goes into the bag for it and not into the bar, while there is room.
    if (isGathered(item) && gatherSpacesIn(bag) > 0 && allGathered(bag, next.bar)) continue;
    for (let some = had || !at.length ? grew : grew - 1; some > 0; some--) {
      const slot = next.bar.indexOf(null);
      if (slot < 0) break;
      next = putIn(bag, next, item, slot);
    }
  }
  while (spacesUsed(bag, next.bar) > spacesIn(bag)) {
    const { bar } = next, slot = freeSlot(bag, bar), rest = listItems(bag).filter(([id, has]) => takesSpace(id) && !(isGathered(id) && allGathered(bag, bar)) && slotsWith(bar, id).length < stacksOf(id, has)).map(([id]) => id);
    const item = rest.findLast(id => !bar.includes(id)) ?? rest.at(-1);
    if (slot < 0 || !item) break;
    next = putIn(bag, next, item, slot);
  }
  return next;
}

export interface Way { /** What was in the slot goes to where this came from. */ swap?: boolean; /** The slot it comes from, if not the bag. */ from?: number | null; /** From the bag: the started stack. */ started?: boolean }
/**
 * Puts a stack in a slot in place of whatever is there, or empties the slot with null. What leaves the bar needs room in
 * the bag, so in a full one it gets another free slot, and null means that there is none.
 */
export function rearrange(bag: Bag, slots: Slots, item: ItemId | null, slot: number, { swap = false, from, started = false }: Way = {}): Slots | null {
  const now = tidy(bag, slots), cells = lift(bag, now), there = cells[slot] ?? null;
  if (item !== null) {
    const at = slotsWith(now.bar, item);
    if (there?.item === item) return now;
    const out = typeof from === 'number' && at.includes(from) ? from : at.length < Math.max(1, stacksOf(item, count(bag, item))) ? null : at[0]!;
    cells[slot] = out === null ? fromBag(bag, now, item, started) : cells[out]!;
    if (out !== null) cells[out] = swap ? there : null;
  } else cells[slot] = null;
  const next = lay(cells), spaces = spacesUsed(bag, next.bar);
  if (spaces <= spacesIn(bag) || spaces <= spacesUsed(bag, now.bar)) return next;
  const free = item === null || !there ? -1 : freeSlot(bag, next.bar);
  if (free < 0) return null;
  cells[free] = there;
  return lay(cells);
}
/** Empties a slot whose stack goes somewhere else than the bag. */
export const without = (bag: Bag, slots: Slots, slot: number): Slots => { const cells = lift(bag, slots); cells[slot] = null; return lay(cells); };
