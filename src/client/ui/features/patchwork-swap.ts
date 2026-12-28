// Dropping something from the patchwork page on what lies there already: the two change places.
// Whatever has no room in the old place goes back to the bag, but gear that somebody wears always stays on the board. Nothing here takes anything out of the bag, so nothing can get lost.
import { cellsOf, FIELD, fits, inField, keyOf, nearest, wornIn, type Board, type Cell, type Placed } from '../../../rules/patchwork';
import { around } from '../kinds';

const Q = 64, GREEN = '#23997f';
const keys = (p: Placed) => cellsOf(p).map(c => keyOf(...c));
/** moves: what makes room, from where to where. bags: what goes back to the bag. */
export interface Swap { board: Board; moves: { from: Placed; to: Placed }[]; bags: Placed[] }

/**
 * The board with `placed` lying over others, which make room. board: all of it, also with what is in hand. from: the place of that in board.pieces, or -1 if it comes from the bag. gone: the gear that it replaces, because it goes in the same slot.
 * works: how much works on a board. What changes places keeps its turn, unless it does more in another one. Null if it can't lie there or nothing is in its way.
 */
export function swapped(board: Board, placed: Placed, from: number, gone: ReadonlySet<number>, works: (board: Board) => number): Swap | null {
  if (!cellsOf(placed).every(inField)) return null;
  const own = new Set(keys(placed)), inWay = board.pieces.map((_, i) => i).filter(i => i !== from && !gone.has(i) && keys(board.pieces[i]!).some(k => own.has(k))).sort((a, b) => cellsOf(board.pieces[b]!).length - cellsOf(board.pieces[a]!).length);
  if (!inWay.length) return null;
  const now: (Placed | null)[] = board.pieces.map((p, i) => (i === from || gone.has(i) || inWay.includes(i) ? null : p)), as = (): Board => ({ ...board, pieces: now.filter(p => p !== null) });
  if (!fits(as(), placed)) return null;
  if (from >= 0) now[from] = placed; else now.push(placed);
  const old = from >= 0 ? new Set(keys(board.pieces[from]!)) : new Set<number>(), moves: Swap['moves'] = [], bags: Placed[] = [];
  for (const i of inWay) {
    const was = board.pieces[i]!, room = as();
    let best: Placed | null = null, most = -Infinity;
    // On as many squares of the old place as it can cover.
    for (let turn = 0; turn < 4 && old.size; turn++) for (let y = 0; y < FIELD; y++) for (let x = 0; x < FIELD; x++) {
      const there = { ...was, x, y, turn }, on = keys(there).filter(k => old.has(k)).length;
      if (!on || !fits(room, there)) continue;
      now[i] = there;
      const much = on * 100 + works(as()) + (turn === was.turn ? 0.25 : 0);
      if (much > most) { best = there; most = much; }
    }
    best ??= wornIn(was.item) ? nearest(room, was) : null;
    now[i] = best;
    if (best) moves.push({ from: was, to: best }); else if (wornIn(was.item)) return null; else bags.push(was);
  }
  return { board: as(), moves, bags };
}

const middle = (cells: readonly Cell[]) => [0, 1].map(i => cells.reduce((n, c) => n + c[i]! + 0.5, 0) / cells.length * Q) as [number, number];
/** Two arrows past each other, on the corner of what is in hand, in place of its tick. */
export function swapMark(cells: readonly Cell[]): string {
  const [x, y] = cells.reduce((a, c) => (c[1] < a[1] || (c[1] === a[1] && c[0] > a[0]) ? c : a));
  return `<g transform="translate(${(x + 1) * Q - 6} ${y * Q + 6})"><circle r="16" fill="${GREEN}" stroke="#fff" stroke-width="3"/><path d="M-8 -3.500H7M3 -7.500L7.500 -3.500M8 4H-7M-3 8L-7.500 4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}
/** Where each thing went that made room: an outline there, and an arrow to it from its old place. */
export const swapWays = ({ moves }: Swap) => moves.map(({ from, to }) => {
  const [ax, ay] = middle(cellsOf(from)), [bx, by] = middle(cellsOf(to)), far = Math.hypot(bx - ax, by - ay) || 1, [ux, uy] = [(bx - ax) / far, (by - ay) / far], bend = Math.min(46, far * 0.3);
  // It bends to one side, so that it doesn't run through what lies between.
  const [cx, cy] = [(ax + bx) / 2 - uy * bend, (ay + by) / 2 + ux * bend], [ex, ey] = [bx - ux * 14, by - uy * 14], turn = Math.atan2(ey - cy, ex - cx) * 180 / Math.PI, d = `M${ax + ux * 16} ${ay + uy * 16}Q${cx} ${cy} ${ex} ${ey}`;
  return `<path d="${around(cellsOf(to), Q, 1, 15)}" fill="none" stroke="${GREEN}" stroke-width="4" stroke-dasharray="9 7"/>`
    + ['#fff', GREEN].map((color, i) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${i ? 5 : 10}" stroke-linecap="round"/><path d="M-9 -9L5 0L-9 9Z" transform="translate(${ex} ${ey}) rotate(${turn})" fill="${color}" stroke="${color}" stroke-width="${i ? 2 : 7}" stroke-linejoin="round"/>`).join('');
}).join('');
