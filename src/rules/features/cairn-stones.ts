// The cairn puzzle: carved stones lie in the wrong piles, and you rebuild each mark's cairn, biggest stone at the bottom.
// Any stone may rest on any bigger one. A stone on the very next size of its own mark locks to it, and they lift as one.
// A cairn is finished once it stands on a slab of its own, with nothing under it.
// Two twists, for steps that name them. A small slab takes stones up to SMALL and nothing bigger. And a crow looks for seeds wherever stones were
// just lifted: it sits on that slab until the next move, and meanwhile nothing leaves that slab or lands on it.
// A stone is a number: mark * 10 + size, where size 1 is the smallest.

/** A move: from this slab, so many stones off the top, to that slab. */
export type Move = readonly [from: number, count: number, to: number];
/** spots: the slabs, each from the bottom up. gone: the marks of finished cairns. */
export interface Stones { spots: number[][]; gone: number[]; /** The small slabs, if any. */ small?: readonly number[]; /** The slab where the crow sits, if it plays along. */ crow?: number }
export interface Step {
  marks: number; sizes: number; spots: readonly (readonly number[])[];
  /** Which slabs are small, and where the crow sits at first. */
  small?: readonly number[]; crow?: number;
  /** The stones show by themselves how it goes, as in the first two steps. */
  warmup?: boolean;
}
/** The biggest stone that fits on a small slab. */
export const SMALL = 2;

/** Two small ones that show how it goes, and then the real one, with 9 moves at best. It took 18 until everyone in a playtest found that too hard for the first stones they meet. tests/cairns.test.ts checks that each can be won. */
export const STEPS: readonly Step[] = [
  { marks: 1, sizes: 3, spots: [[1, 3], [2], []] },
  { marks: 2, sizes: 3, spots: [[2, 11], [1, 13], [12, 3]] },
  { marks: 3, sizes: 3, spots: [[2, 12, 22], [23, 13], [21, 3], [1, 11]] },
];
/** Raise this when the last step gets other stones. Saved worlds that are in the middle of it then start that step over. */
export const DEAL = 2;

export const markOf = (stone: number) => Math.floor(stone / 10);
export const sizeOf = (stone: number) => stone % 10;
export const fresh = (step: Step): Stones => ({ spots: step.spots.map(s => [...s]), gone: [], ...(step.small && { small: step.small }), ...(step.crow !== undefined && { crow: step.crow }) });

/** Whether two stones, one on the other, lock together. */
export const locks = (upper: number, lower: number | undefined) => lower !== undefined && markOf(upper) === markOf(lower) && sizeOf(lower) - sizeOf(upper) === 1;
/** How many stones at the top of a pile lift as one. */
export function liftable(pile: readonly number[]): number {
  let n = Math.min(1, pile.length);
  while (n > 0 && n < pile.length && locks(pile[pile.length - n]!, pile[pile.length - n - 1])) n++;
  return n;
}
export function allowed({ spots, small, crow }: Stones, [from, count, to]: Move): boolean {
  const source = spots[from], target = spots[to];
  if (!source || !target || from === to || from === crow || to === crow || !(count >= 1) || count > liftable(source)) return false;
  const size = sizeOf(source[source.length - count]!);
  return target.length ? size < sizeOf(target.at(-1)!) : size <= SMALL || !small?.includes(to);
}
/** The stones once they have landed, before a finished cairn goes to its place. For drawing. */
export function landed(stones: Stones, [from, count, to]: Move): Stones {
  const next = stones.spots.map(s => [...s]);
  next[to]!.push(...next[from]!.splice(-count));
  return { ...stones, spots: next, gone: [...stones.gone], ...(stones.crow !== undefined && { crow: from }) };
}
/** Whether a pile ends in a whole cairn that still stands on other stones, so it isn't finished. */
export const perched = (step: Step, pile: readonly number[]) => pile.length > step.sizes && liftable(pile) === step.sizes;
/** The stones after an allowed move. */
export function move(step: Step, stones: Stones, by: Move): Stones {
  const next = landed(stones, by);
  for (const pile of next.spots) if (pile.length === step.sizes && liftable(pile) === step.sizes) next.gone.push(markOf(pile.splice(-step.sizes)[0]!));
  return next;
}
export const isWon = ({ spots }: Stones) => spots.every(s => !s.length);

// ---- what is saved: every move of this step, as text like "012 110" ----
/** With more moves than this, detours are forgotten: whatever led back to stones that had lain just the same before. */
export const MOST_MOVES = 400;
/** The moves after one more. The browser and the server must both add moves with this, so that they count the same. A move is never refused for being one too many. */
export function withMove(step: Step, moves: readonly Move[], by: Move): Move[] {
  const all = [...moves, by];
  if (all.length <= MOST_MOVES) return all;
  let stones = fresh(step);
  const kept: Move[] = [], seen = [stones.spots.join('|')];
  for (const one of all) {
    stones = move(step, stones, one);
    const name = stones.spots.join('|'), before = seen.indexOf(name);
    if (before < 0) { kept.push(one); seen.push(name); } else { kept.length = before; seen.length = before + 1; }
  }
  return kept;
}
export const movesText = (moves: readonly Move[]) => moves.map(m => m.join('')).join(' ');
export function readMoves(step: Step, text: unknown): Move[] {
  const moves: Move[] = [];
  let stones = fresh(step);
  for (const word of String(text).split(' ')) {
    const by = [...word].map(Number) as unknown as Move;
    if (by.length !== 3 || !allowed(stones, by)) break;
    moves.push(by); stones = move(step, stones, by);
  }
  return moves;
}
export const after = (step: Step, moves: readonly Move[]) => moves.reduce((stones, by) => move(step, stones, by), fresh(step));

// ---- looking ahead ----
/** Every useful move. Moving a whole pile to an empty slab of the same kind changes nothing, so it is left out. With a crow it does: the crow moves. */
export function movesFrom(stones: Stones): Move[] {
  const { spots, small, crow } = stones, isSmall = (slab: number) => small?.includes(slab) === true, list: Move[] = [];
  const empties = [false, true].map(kind => spots.findIndex((s, i) => !s.length && i !== crow && isSmall(i) === kind));
  spots.forEach((pile, from) => {
    for (let count = 1; count <= liftable(pile); count++) spots.forEach((target, to) => {
      const by: Move = [from, count, to];
      if ((target.length || (empties.includes(to) && (count < pile.length || crow !== undefined || isSmall(from) !== isSmall(to)))) && allowed(stones, by)) list.push(by);
    });
  });
  return list;
}
/** The fewest moves until `done`, by trying everything, or null if there is no way. The biggest step has about 19,000 boards. */
export function search(step: Step, start: Stones, done: (stones: Stones, by: Move) => boolean): Move[] | null {
  interface Node { stones: Stones; back: Node | null; by: Move | null }
  // Slabs of a kind are all alike, so their order doesn't matter.
  const key = (s: Stones) => s.spots.map((p, i) => (s.small?.includes(i) ? 's' : '') + (i === s.crow ? 'c' : '') + p.join()).sort().join('|');
  const queue: Node[] = [{ stones: start, back: null, by: null }], seen = new Set([key(start)]);
  for (const node of queue) for (const by of movesFrom(node.stones)) {
    const next: Node = { stones: move(step, node.stones, by), back: node, by };
    if (done(next.stones, by)) {
      const path: Move[] = [];
      for (let at: Node | null = next; at?.by; at = at.back) path.unshift(at.by);
      return path;
    }
    const name = key(next.stones);
    if (!seen.has(name)) { seen.add(name); queue.push(next); }
  }
  return null;
}
export const solve = (step: Step, stones: Stones) => (isWon(stones) ? [] : search(step, stones, isWon));
/** How many of these moves stand before the stones can't be won any more, and the way on from there: all of them, if they still can. Once stones are lost they stay lost, so halving finds it. */
export function lastGood(step: Step, moves: readonly Move[]): { kept: number; way: Move[] } | null {
  const wayFrom = (n: number) => solve(step, after(step, moves.slice(0, n)));
  let kept = moves.length, way = wayFrom(kept);
  if (way) return { kept, way };
  let low = 0, lost = kept;
  kept = -1;
  while (low < lost) {
    const n = (low + lost) >> 1, found = wayFrom(n);
    if (found) { kept = n; way = found; low = n + 1; } else lost = n;
  }
  return way && { kept, way };
}
/** A few moves from the start in which stones lock and then move as one, for the stones to act out by themselves. */
export const showing = (step: Step) => search(step, fresh(step), (stones, [, count]) => count > 1 && !stones.gone.length) ?? [];
