// Where each thing lies in the bag, the bar and a chest, and what comes of putting something somewhere. Without drawing, so that one rule holds everywhere (docs/guide/items.md):
// Each thing lies in exactly one place and stays there. It goes where it is put. If something else lies there, a slot changes places, and a bag or chest takes the nearest free pocket instead, as long as it has one.
import { canPutDown, canStore } from '../../rules/features/storage';
import { heldIn, isKeepsake, takesSpace, stackOf, toolSlotOf, wearOf, type ItemId, type WearSlot, type Worn } from '../../rules/items';

/** One stack. nth: which one of its item, as the bag and the chest count them. */
export interface Lying { item: ItemId; count: number; started: boolean; nth: number }
/** What a pocket remembers, so that the same stack stays in it. */
export type Kept = Pick<Lying, 'item' | 'started'> | null;
/** leaves: what still lies there and is on its way out, because the server answers one after the other. */
export interface Wish { item: ItemId; cell: number; leaves?: ItemId | undefined }

/** Lays stacks into pockets: each where it was, then where somebody just put it, and the rest into the first free ones. least: how many pockets there are, though nothing is ever left out. */
export function arrange(kept: readonly Kept[], stacks: readonly Lying[], least: number, wishes: readonly Wish[] = []): (Lying | null)[] {
  const cells: (Lying | null)[] = Array.from({ length: Math.max(least, kept.findLastIndex(k => k !== null) + 1) }, () => null), rest = [...stacks];
  const lay = (cell: number, is: (s: Lying) => boolean) => { const i = cells[cell] ? -1 : rest.findIndex(is); if (i >= 0) cells[cell] = rest.splice(i, 1)[0]!; };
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
  bar: readonly ({ item: ItemId; count: number } | null)[]; worn: Worn;
  /** With gear, tools have slots of their own. */ gear: boolean;
}
/** What comes of letting go: where it goes, and what changes places with it. Or why not, in a few words. */
export type Plan = { ok: true; to: Place; swap?: { item: ItemId; to: Place } } | { ok: false; why: string };

export const samePlace = (a: Place, b: Place) => a.in === b.in && ('cell' in a && 'cell' in b ? a.cell === b.cell : 'slot' in a && 'slot' in b ? a.slot === b.slot : true);
const no = (why: string): Plan => ({ ok: false, why });
const OFF_FIRST = 'Take it off first', FULL = 'Your bag is full';
/** Why something never goes into a chest. */
export const whyStays = (item: ItemId) => (canPutDown(item) ? 'Patches stay on your Patchwork' : 'This always stays with you');

/** The pocket that something goes to: the one under the pointer if it is free, one where it fills up what lies there, or the nearest free one. near: all pockets, the nearest first. */
function pocketFor(cells: readonly (Lying | null)[], { item, count }: Held, cell: number, near: readonly number[]): number | null {
  if (cell >= 0 && !cells[cell]) return cell;
  const joins = cells.findIndex(c => c?.item === item && (!takesSpace(item) || c.count + count <= stackOf(item)));
  return joins >= 0 ? joins : near.find(i => !cells[i]) ?? null;
}
/** What comes of putting something there. Null if that changes nothing. near: the pockets of that bag or chest, the nearest first. */
export function planFor(held: Held, to: Place, all: Around, near: readonly number[] = []): Plan | null {
  const { item, from } = held;
  if (samePlace(from, to)) return null;
  switch (to.in) {
    case 'ground': return from.in === 'chest' ? null : from.in === 'worn' ? no(OFF_FIRST) : canPutDown(item) ? { ok: true, to } : no(whyStays(item));
    case 'new': return no('Only for what is new');
    case 'worn': {
      if (from.in === 'worn' || wearOf(item) !== to.slot) return no('It doesn’t go here');
      const was = heldIn(all.worn, to.slot);
      return was === item ? null : { ok: true, to, ...(was && { swap: { item: was, to: { in: 'gear' } } }) };
    }
    case 'bar': {
      if (from.in === 'worn') return no(OFF_FIRST);
      if (all.gear && toolSlotOf(item)) return no('Tools have their own place');
      if (isKeepsake(item)) return no('It needs no slot');
      const there = all.bar[to.slot];
      if (!there || (there.item === item && from.in === 'chest')) return { ok: true, to };
      if (there.item === item) return null;
      if (from.in === 'chest' && !canStore(there.item)) return no(whyStays(there.item));
      // What goes without a pocket has no place to give in return.
      const back: Place = takesSpace(there.item) ? from.in === 'gear' || from.in === 'new' ? { in: 'bag', cell: -1 } : from : from.in === 'bag' ? { in: 'gear' } : from;
      if (back.in === 'bag' && back.cell < 0) { const free = all.bag.indexOf(null); return free < 0 ? no(FULL) : { ok: true, to, swap: { item: there.item, to: { in: 'bag', cell: free } } }; }
      return { ok: true, to, swap: { item: there.item, to: back } };
    }
    case 'gear': case 'bag': {
      if (from.in === 'gear' || from.in === 'new') return null;
      if (!takesSpace(item)) return { ok: true, to: { in: 'gear' } };
      const cell = to.in === 'bag' ? to.cell : -1, there = all.bag[cell];
      if (from.in === 'bag') return cell < 0 ? null : { ok: true, to, ...(there && { swap: { item: there.item, to: from } }) };
      const pocket = pocketFor(all.bag, held, cell, near);
      if (pocket !== null) return { ok: true, to: { in: 'bag', cell: pocket } };
      if (!there || (from.in === 'chest' && !canStore(there.item))) return no(FULL);
      return there.item === item ? no(FULL) : { ok: true, to, swap: { item: there.item, to: from } };
    }
    case 'chest': {
      if (!all.chest) return null;
      if (from.in === 'chest') { const there = all.chest[to.cell]; return to.cell < 0 ? null : { ok: true, to, ...(there && { swap: { item: there.item, to: from } }) }; }
      if (from.in === 'worn') return no(OFF_FIRST);
      if (!canStore(item)) return no(whyStays(item));
      return { ok: true, to: { in: 'chest', cell: pocketFor(all.chest, held, to.cell, near) ?? all.chest.length } };
    }
  }
}
