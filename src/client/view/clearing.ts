// Trees that make way for a fight. While you fight, whole treetops in front of you, your friends and the enemies who fight thin out leaf by leaf, and only the trunks stay, so that you still see what blocks you.
// Nothing here is a hole that runs along with somebody: a tree gives way as a whole and stays so until nobody has been behind it for a while. Otherwise every step of an enemy would move leaves.
// `&trees=before` shows it without.
import { clamp } from '../../rules/numbers';

export const clearing = { on: true };
/** From the address, by main.ts. */
export function clearingOf(query: URLSearchParams) { if (query.get('trees') === 'before') clearing.on = false; }

/** Somebody in the fight. room: so many tiles around their body on the screen stay free of leaves too. */
export interface Fighter { x: number; z: number; room: number }
/** How far from you a fight counts, in tiles, for friends and for enemies. An enemy further away than `line` also gets the middle of the way to it cleared, where whatever you throw at it flies. */
export const AROUND = { friends: 11, foes: 11, line: 3.5 };
/** What stays free around you, where you strike, around the others, and on the way between. beside: outside of fights, around an enemy next to you and what E would take, which only have to show themselves. */
export const ROOM = { you: 1.5, others: 0.5, between: 0.4, beside: 0 };
/** How long a fight goes on for the trees after its last moment, so that they don't come back between two enemies, in seconds. */
export const LINGERS = 2;
/** About how long the leaves take to go and to come back, and how long nobody has to be behind a tree before they do, in seconds. */
const GOES = 0.45, COMES = 1.3, STAYS = 1.5;
/** How often trees are looked at, in seconds. Only then do any begin to make way or count as whole again, because the land behind is drawn anew each time. */
const EVERY = 0.25;

interface Thin { now: number; left: number; wanted: boolean }
/** Which trees of one kind of land make way, and how far each of them has. */
export class Clearing<K> {
  private readonly all = new Map<K, Thin>();
  private waits = 0;
  /** hidden: every tree that hides one of them. Called only now and then. Returns whether anything changed. */
  frame(fighters: readonly Fighter[], elapsed: number, hidden: (fighters: readonly Fighter[]) => Iterable<K>): boolean {
    if (!this.all.size && !fighters.length) return false;
    const looks = (this.waits -= elapsed) <= 0;
    if (looks) {
      this.waits = EVERY;
      for (const [tree, thin] of this.all) { thin.wanted = false; if (!thin.now && thin.left > STAYS) this.all.delete(tree); }
      if (fighters.length) for (const tree of hidden(fighters)) { const thin = this.all.get(tree); if (thin) { thin.wanted = true; thin.left = 0; } else this.all.set(tree, { now: 0, left: 0, wanted: true }); }
    }
    let changed = false;
    for (const thin of this.all.values()) {
      if (!thin.wanted) thin.left += elapsed;
      const was = thin.now; thin.now = clamp(was + (thin.left <= STAYS ? elapsed / GOES : -elapsed / COMES));
      if (thin.now !== was) changed = true;
    }
    return changed;
  }
  /** From 0, all its leaves, to 1, none. */
  of(tree: K) { return this.all.get(tree)?.now ?? 0; }
  has(tree: K) { return this.all.has(tree); }
  get size() { return this.all.size; }
  keys() { return this.all.keys(); }
}
