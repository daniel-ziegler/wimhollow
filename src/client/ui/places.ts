// Where each thing lies in the bag, the bar and a chest, and what comes of putting something somewhere. Without drawing, so that one rule holds everywhere (docs/guide/items.md):
// Each thing lies in exactly one place and stays there. It goes where it is put. If something else lies there, a slot changes places, and a bag or chest takes the nearest free pocket instead, as long as it has one.
import { canPutDown, canStore } from '../../rules/features/storage';
import { heldIn, isKeepsake, itemInfo, takesSpace, stackOf, toolSlotOf, wearOf, type ItemId, type Items, type WearSlot, type Worn } from '../../rules/items';

/** One stack. nth: which one of its item, as the bag and the chest count them. */
export interface Lying { item: ItemId; count: number; started: boolean; nth: number }
/** What a pocket remembers, so that the same stack stays in it. */
export type Kept = Pick<Lying, 'item' | 'started'> | null;
/** leaves: what still lies there and is on its way out, because the server answers one after the other. fills: the started stack there gets full, and what is too much for it begins the next one. */
export interface Wish { item: ItemId; cell: number; leaves?: ItemId | undefined; fills?: boolean | undefined }

/** Lays stacks into pockets: each where it was, then where somebody just put it, and the rest into the first free ones. least: how many pockets there are, though nothing is ever left out. */
export function arrange(kept: readonly Kept[], stacks: readonly Lying[], least: number, wishes: readonly Wish[] = []): (Lying | null)[] {
  const cells: (Lying | null)[] = Array.from({ length: Math.max(least, kept.findLastIndex(k => k !== null) + 1) }, () => null), rest = [...stacks];
  const lay = (cell: number, is: (s: Lying) => boolean) => { const i = cells[cell] ? -1 : rest.findIndex(is); if (i >= 0) cells[cell] = rest.splice(i, 1)[0]!; };
  const whole = (all: readonly Kept[], item: ItemId) => all.filter(k => k?.item === item && !k.started).length;
  for (const { item, cell, fills } of wishes) if (fills && kept[cell]?.item === item && kept[cell].started && whole(stacks, item) > whole(kept, item)) lay(cell, s => s.item === item && !s.started);
  kept.forEach((k, cell) => { if (k) lay(cell, s => s.item === k.item && s.started === k.started); });
  kept.forEach((k, cell) => { if (k) lay(cell, s => s.item === k.item); });
  for (const { item, cell, leaves } of wishes) {
    if (cell < 0 || cell >= cells.length) continue;
    const there = cells[cell];
    if (there && there.item === leaves && rest.some(s => s.item === item)) { cells[cell] = null; rest.push(there); }
    lay(cell, s => s.item === item);
  }
  for (const s of rest) { const free = cells.indexOf(null); if (free < 0) cells.push(s); else cells[free] = s; }
  // Pockets past the last one are only there while something is in them.
  while (cells.length > least && !cells.at(-1)) cells.pop();
  return cells;
}
export const keep = (cells: readonly (Lying | null)[]): Kept[] => cells.map(c => c && { item: c.item, started: c.started });

/** cell -1 is anywhere in it. `gear` is the part of the bag for what takes no pocket. */
export type Place = { in: 'bag' | 'chest'; cell: number } | { in: 'bar'; slot: number } | { in: 'worn'; slot: WearSlot } | { in: 'gear' | 'new' | 'ground' };
export interface Held { item: ItemId; count: number; from: Place }
export interface Around {
  bag: readonly (Lying | null)[]; /** null while none is open. */ chest: readonly (Lying | null)[] | null;
  bar: readonly ({ item: ItemId; count: number } | null)[]; /** What each slot of the bar is kept for. */ keeps?: readonly (ItemId | null)[]; worn: Worn;
  /** With gear, tools have slots of their own. */ gear: boolean;
  /** Your inventory, whose stacks can be larger than those of a chest. */ mine?: Readonly<Items>;
}
/** What comes of letting go: where it goes, and what changes places with it. joins: so many of it go onto the stack that lies there already, and rest is where the others go that are too much for it. Or why not, in a few words. */
export type Plan = { ok: true; to: Place; swap?: { item: ItemId; to: Place }; joins?: number; rest?: { to: Place; count: number } } | { ok: false; why: string };

export const samePlace = (a: Place, b: Place) => a.in === b.in && ('cell' in a && 'cell' in b ? a.cell === b.cell : 'slot' in a && 'slot' in b ? a.slot === b.slot : true);
const no = (why: string): Plan => ({ ok: false, why });
const OFF_FIRST = 'Take it off first', FULL = 'Your inventory is full';
/** Why something never goes into a chest. */
export const whyStays = (item: ItemId) => (canPutDown(item) ? 'Patches stay on your Patchwork' : 'This always stays with you');

/** The free pocket that something goes to: the one under the pointer, or the nearest. near: all pockets, the nearest first. */
function freeFor(cells: readonly (Lying | null)[], cell: number, near: readonly number[]): number | null {
  const free = (i: number) => i < cells.length && !cells[i];
  if (cell >= 0 && free(cell)) return cell;
  return near.find(free) ?? cells.map((_, i) => i).find(free) ?? null;
}
/**
 * Where something goes that comes into the bag or a chest from the other one. The rules only count items, and fill up the started stack first, wherever that lies.
 * So it never goes to the free pocket under the pointer while there is one: people saw it land there and vanish. Only what is too much for that stack does.
 */
function comesInto(side: 'bag' | 'chest', all: Around, { item, count }: Held, cell: number, near: readonly number[]): Plan | null {
  const cells = all[side]!, size = stackOf(item, side === 'bag' ? all.mine : undefined), open = (s: { item: ItemId; count: number } | null) => s?.item === item && s.count < size;
  const slot = side === 'bag' ? all.bar.findIndex(open) : -1, at = slot >= 0 ? -1 : cells.findIndex(open), has = slot >= 0 ? all.bar[slot] : cells[at], free = freeFor(cells, cell, near);
  if (!has) return free === null ? null : { ok: true, to: { in: side, cell: free } };
  const joins = Math.min(count, size - has.count);
  return { ok: true, to: slot >= 0 ? { in: 'bar', slot } : { in: side, cell: at }, joins, ...(count > joins && free !== null && { rest: { to: { in: side, cell: free }, count: count - joins } }) };
}
export const keptFor = (item: ItemId) => `This slot is kept for ${itemInfo(item).name}`;
/** What comes of putting something there. Null if that changes nothing. near: the pockets of that bag or chest, the nearest first. */
export function planFor(held: Held, to: Place, all: Around, near: readonly number[] = []): Plan | null {
  const { item, count, from } = held;
  if (samePlace(from, to)) return null;
  switch (to.in) {
    case 'ground': return from.in === 'chest' ? null : from.in === 'worn' ? no(OFF_FIRST) : canPutDown(item) ? { ok: true, to } : no(whyStays(item));
    case 'new': return no('Only for what is new');
    case 'worn': {
      if (from.in === 'worn' || wearOf(item) !== to.slot) return no(`Only ${{ weapon: 'weapons', offhand: 'off-hands', boots: 'boots', pendant: 'pendants' }[to.slot]} go here`);
      const was = heldIn(all.worn, to.slot);
      if (was === item) return null;
      // What someone wore goes where this came from, and out of a chest both need the inventory for a moment.
      if (from.in !== 'chest') return { ok: true, to, ...(was && { swap: { item: was, to: from } }) };
      const free = freeFor(all.bag, -1, near);
      return free === null ? no(FULL) : { ok: true, to, ...(was && { swap: { item: was, to: { in: 'bag', cell: free } } }) };
    }
    case 'bar': {
      if (from.in === 'worn') return no(OFF_FIRST);
      if (all.gear && toolSlotOf(item)) return no('Tools have their own place');
      if (isKeepsake(item)) return no('It needs no slot');
      const there = all.bar[to.slot], kept = all.keeps?.[to.slot];
      if (kept && kept !== item) return no(keptFor(kept));
      if (!there) return { ok: true, to };
      if (there.item === item && from.in === 'chest') return planFor(held, { in: 'bag', cell: -1 }, all);
      if (there.item === item) return null;
      if (from.in === 'chest' && !canStore(there.item)) return no(whyStays(there.item));
      // What goes without a pocket has no place to give in return.
      const back: Place = takesSpace(there.item) ? from.in === 'gear' || from.in === 'new' ? { in: 'bag', cell: -1 } : from : from.in === 'bag' ? { in: 'gear' } : from;
      if (back.in === 'bag' && (back.cell < 0)) { const free = all.bag.findIndex(s => !s); return free < 0 ? no(FULL) : { ok: true, to, swap: { item: there.item, to: { in: 'bag', cell: free } } }; }
      return { ok: true, to, swap: { item: there.item, to: back } };
    }
    case 'gear': case 'bag': {
      if (from.in === 'gear' || from.in === 'new') return null;
      if (!takesSpace(item)) { const slot = from.in === 'chest' ? all.bar.findIndex(s => s?.item === item) : -1; return slot >= 0 ? { ok: true, to: { in: 'bar', slot }, joins: count } : { ok: true, to: { in: 'gear' } }; }
      const cell = to.in === 'bag' ? to.cell : -1, there = all.bag[cell];
      if (from.in === 'bag') return cell < 0 ? null : { ok: true, to, ...(there && { swap: { item: there.item, to: from } }) };
      // Onto other gear for the same place: that is put on instead.
      if (from.in === 'worn' && there && wearOf(there.item) === from.slot) return { ok: true, to, swap: { item: there.item, to: from } };
      const slot = all.bar.findIndex((s, i) => !s && !all.keeps?.[i]);
      if (from.in === 'worn' && !all.bag.includes(null) && slot >= 0) return { ok: true, to: { in: 'bar', slot } };
      const free = freeFor(all.bag, cell, near), into = from.in === 'chest' ? comesInto('bag', all, held, cell, near) : free === null ? null : { ok: true as const, to: { in: 'bag' as const, cell: free } };
      if (into) return into;
      if (!there || from.in === 'worn' || (from.in === 'chest' && !canStore(there.item))) return no(FULL);
      if (from.in === 'bar' && all.keeps?.[from.slot] && there.item !== item) return no(keptFor(all.keeps[from.slot]!));
      return there.item === item ? no(FULL) : { ok: true, to, swap: { item: there.item, to: from } };
    }
    case 'chest': {
      if (!all.chest) return null;
      if (from.in === 'chest') { const there = all.chest[to.cell]; return to.cell < 0 ? null : { ok: true, to, ...(there && { swap: { item: there.item, to: from } }) }; }
      if (from.in === 'worn') return no(OFF_FIRST);
      if (!canStore(item)) return no(whyStays(item));
      return comesInto('chest', all, held, to.cell, near) ?? { ok: true, to: { in: 'chest', cell: all.chest.length } };
    }
  }
}
