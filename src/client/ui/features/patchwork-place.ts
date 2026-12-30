// Where something may go on the patchwork while it is in hand, and the help with the very first patch.
// Squares with room get a quiet warm tint, and all else stays as it is. Only what is right under the hand gets a clear outline, and a cross with a word why where it can't go, so that nothing depends on color alone.
import type { ItemId } from '../../../rules/items';
import { cellsOf, FIELD, fits, inField, keyOf, pieceOf, pocketsFit, pocketsIn, wornIn, type Board, type Cell, type Placed } from '../../../rules/patchwork';
import { tuned } from '../../tune';
import { around } from '../kinds';
import { BAD, THREAD } from '../swap-motion';

const Q = 64, S = FIELD * Q, INK = '#1d1830';
const SQUARES = Array.from({ length: FIELD * FIELD }, (_, i): Cell => [i % FIELD, Math.floor(i / FIELD)]);

/** Every square that a piece could cover in one of these turns. board: without the piece itself. */
export function roomForPiece(board: Board, item: ItemId, turns: readonly number[]): Set<number> {
  return new Set(turns.flatMap(turn => SQUARES.flatMap(([x, y]) => { const placed = { item, x, y, turn }; return fits(board, placed) ? cellsOf(placed).map(c => keyOf(...c)) : []; })));
}
/** The same for a pocket. others: the pockets that stay where they are. */
export const roomForPocket = (board: Board, others: ReadonlySet<number>): Set<number> => new Set(SQUARES.filter(c => pocketsFit(board, [c], others)).map(c => keyOf(...c)));
/** Why it doesn't fit there, in a few words. board: without the piece itself. item: null for a pocket. brings: it has pockets of its own. */
export function whyNoRoom(board: Board, item: ItemId | null, cells: readonly Cell[], brings = false): string {
  if (!cells.every(inField)) return 'Over the edge';
  if (!item) return 'A pocket needs a free square';
  const pockets = pocketsIn(board), on = cells.filter(c => pockets.has(keyOf(...c))).length;
  if (pieceOf(item)!.free) return on ? wornIn(item) ? 'Gear goes beside the white pockets' : 'Only on the purple field' : 'Something is in the way';
  return brings || on === cells.length ? 'Something is in the way' : on ? 'All of it needs white pockets' : 'Only in the white pockets';
}

/** A patch that goes where a pocket is missing takes its own along: only as many as it needs, so whatever lies there already is used first. board: without the patch itself. was: where it lay. Null where something is in the way, or where it needs none. */
export function withPockets(board: Board, was: Placed, placed: Placed): Cell[] | null {
  const from = cellsOf(was), to = cellsOf(placed), has = pocketsIn(board), taken = new Set(board.pieces.flatMap(cellsOf).map(c => keyOf(...c))), covers = new Set(to.map(c => keyOf(...c)));
  if (!to.every(c => inField(c) && !taken.has(keyOf(...c)))) return null;
  const needs = to.filter(c => !has.has(keyOf(...c))), leaves = from.filter(c => has.has(keyOf(...c)) && !covers.has(keyOf(...c)));
  if (!needs.length || leaves.length < needs.length) return null;
  const goes = new Map(needs.map((c, i) => [keyOf(...leaves[i]!), c]));
  return board.spaces.map(c => goes.get(keyOf(...c)) ?? c);
}

/** How a square with room looks. It is quiet on purpose: a player found crosses and strong colors all over the page ugly and in their face. */
export const TINT = tuned('ladybird', 'Patchwork: where it fits', { much: 1, gray: 0.5, pulse: 0.45, beat: 2400 }, {
  much: ['How strongly squares with room are tinted', 0, 3], gray: ['How gray the purple area gets', 0, 1], pulse: ['How much squares pulse where it does something', 0, 1], beat: ['How long one pulse takes', 600, 5000],
});
/** A warm tint in the color of the thread, with a fine seam where it would do something. first: with a plus, for somebody's very first patch. */
function tint([x, y]: Cell, light: boolean, best: boolean, first: boolean): string {
  const much = (n: number) => Math.min(1, n * TINT.much).toFixed(2), inset = 7, color = light ? '#c9881f' : '#ffe3a1';
  return `<g class="room ${best ? 'best' : ''}"><rect x="${x * Q + inset}" y="${y * Q + inset}" width="${Q - 2 * inset}" height="${Q - 2 * inset}" rx="12" fill="${light ? '#ffcf5e' : '#ffe3a1'}" fill-opacity="${much(light ? best ? 0.46 : 0.09 : best ? 0.17 : 0.04)}" ${best ? `stroke="${color}" stroke-opacity="${much(light ? 0.6 : 0.4)}" stroke-width="2.5" stroke-dasharray="7 6" stroke-linecap="round"` : ''}/>`
    + `${first ? `<path d="M${(x + 0.5) * Q - 9} ${(y + 0.5) * Q}h18M${(x + 0.5) * Q} ${(y + 0.5) * Q - 9}v18" stroke="${color}" stroke-opacity=".8" stroke-width="4.5" stroke-linecap="round"/>` : ''}</g>`;
}
/** What marks the squares with room. */
export const tints = (room: ReadonlySet<number>, best: ReadonlySet<number>, pockets: ReadonlySet<number>, first: boolean) => [...room].map(k => tint([k % FIELD, Math.floor(k / FIELD)], pockets.has(k), best.has(k), first)).join('');
/** Gray over the purple field, below the pockets, for whatever only goes in pockets. */
export const dusk = (inPockets: boolean) => (inPockets && TINT.gray ? `<rect x="2" y="2" width="${S - 4}" height="${S - 4}" rx="20" fill="#3d3c46" fill-opacity="${TINT.gray}"/>` : '');

const corner = (cells: readonly Cell[]) => cells.reduce((a, c) => (c[1] < a[1] || (c[1] === a[1] && c[0] > a[0]) ? c : a));
/** An outline around what is in hand: whole where it fits, in stitches where it does nothing, and with a cross where it can't go. */
export function verdict(cells: readonly Cell[], is: 'fits' | 'idle' | 'no'): string {
  const no = is === 'no', [x, y] = corner(cells), d = around(cells, Q, 1, 15);
  return `<g class="verdict"><path d="${d}" fill="${no ? BAD : 'none'}" fill-opacity=".14" stroke="#fff8e6" stroke-width="7" stroke-opacity=".7"/><path d="${d}" fill="none" stroke="${no ? BAD : THREAD}" stroke-width="3.5" ${is === 'fits' ? '' : 'stroke-dasharray="10 8"'}/>`
    + (no ? `<g transform="translate(${(x + 1) * Q - 6} ${y * Q + 6})"><circle r="12" fill="${BAD}" stroke="#fff8e6" stroke-width="2.5"/><path d="M-4 -4L4 4M4 -4L-4 4" fill="none" stroke="#fff8e6" stroke-width="3.5" stroke-linecap="round"/></g></g>` : '</g>');
}
/** Light in the color of the flows around squares that belong together: a pendant, and where the first patch goes that needs its energy. */
export const powers = (all: readonly (readonly Cell[])[]) => `<g class="powers">${all.map((cells, i) => { const d = around(cells, Q, i ? 5 : 1, 14); return `<path class="under" d="${d}"/><path d="${d}" ${i ? 'stroke-dasharray="11 9"' : ''}/>`; }).join('')}</g>`;

// ---- the first patch ----
const HAND = `<svg class="hand" viewBox="0 0 40 46" aria-hidden="true"><path d="M13 25V7a4 4 0 0 1 8 0v12l10 2.500a5 5 0 0 1 4 5.500l-1.500 9a8 8 0 0 1-8 7H20a8 8 0 0 1-6.500-3.500L5 28.500a3.800 3.800 0 0 1 5.500-5Z" fill="#fff6e0" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></svg>`;
/** How long the arrow is shown, in milliseconds, when in that time it is whole, and when the patch leaves and gets there. */
const SHOWS = 3800, DRAWN = 0.24, LEAVES = 0.32, THERE = 0.74;
/** An arrow from a patch in the list to a pocket where it fits, and a hand that drags the patch along it. Once for each time that the page opens. */
export class ShowsHow {
  private readonly over = document.createElement('div');
  private left = false; private ends = 0; private drawn = '';
  constructor(private readonly page: HTMLElement) { this.over.className = 'shows-how'; this.over.hidden = true; this.over.setAttribute('aria-hidden', 'true'); page.append(this.over); }
  /** The page has just opened. */
  opens() { this.hide(); this.left = true; }
  /** It has been seen, or they are doing it themselves. */
  hide() { this.left = false; window.clearTimeout(this.ends); if (this.over.hidden) return; this.over.hidden = true; this.over.replaceChildren(); this.drawn = ''; }
  /** from, to: the button and the middle of the square, on the screen. wide: how wide two squares are there. */
  show(picture: string, from: DOMRect, to: { x: number; y: number }, wide: number, waits: number) {
    if (!this.left) return;
    const page = this.page.getBoundingClientRect(), size = page.width / this.page.offsetWidth || 1, a = { x: (from.left + from.width / 2 - page.left) / size, y: (from.top + from.height / 2 - page.top) / size }, b = { x: (to.x - page.left) / size, y: (to.y - page.top) / size }, now = JSON.stringify([picture, a, b, wide]);
    if (now === this.drawn) return;
    this.drawn = now; this.over.hidden = false;
    // It bends upwards, or to the side where the way is steep, and ends just before the middle of the square.
    const far = Math.hypot(b.x - a.x, b.y - a.y) || 1, bend = Math.min(far * 0.22, 90) * (b.x < a.x ? 1 : -1), mid = { x: (a.x + b.x) / 2 + (b.y - a.y) / far * -bend, y: (a.y + b.y) / 2 + (b.x - a.x) / far * bend };
    const on = (t: number) => ({ x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * mid.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * mid.y + t * t * b.y });
    const back = Math.atan2(mid.y - b.y, mid.x - b.x), wing = (turn: number) => `${b.x + Math.cos(back + turn) * 20} ${b.y + Math.sin(back + turn) * 20}`, line = `M${a.x} ${a.y}Q${mid.x} ${mid.y} ${b.x} ${b.y}`, head = `M${wing(0.6)}L${b.x} ${b.y}L${wing(-0.6)}`;
    this.over.innerHTML = `<svg class="arrow">${['under', 'front'].map(what => `<path class="${what} way" pathLength="1" d="${line}"/><path class="${what} head" d="${head}"/>`).join('')}</svg><div>${picture}${HAND}</div>`;
    const moves = this.over.lastElementChild as HTMLElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches, times = { duration: SHOWS, delay: waits, fill: 'both' } as const;
    moves.style.width = `${wide / size}px`;
    const at = (t: number) => { const { x, y } = on(t); return { left: `${x}px`, top: `${y}px` }; };
    this.over.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], times);
    if (still) Object.assign(moves.style, at(1));
    else {
      const eased = (t: number) => t * t * (3 - 2 * t), steps = Array.from({ length: 17 }, (_, i) => i / 16), when = (t: number) => LEAVES + (THERE - LEAVES) * t;
      moves.animate([{ ...at(0), offset: 0 }, ...steps.map(t => ({ ...at(eased(t)), offset: when(t) })), { ...at(1), offset: 1 }], times);
      for (const way of this.over.querySelectorAll('.way')) way.animate([{ strokeDashoffset: 1, offset: 0 }, { strokeDashoffset: 1, offset: 0.04, easing: 'ease-in-out' }, { strokeDashoffset: 0, offset: DRAWN }, { strokeDashoffset: 0, offset: 1 }], times);
      for (const tip of this.over.querySelectorAll('.head')) tip.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: DRAWN - 0.04 }, { opacity: 1, offset: DRAWN }, { opacity: 1, offset: 1 }], times);
    }
    window.clearTimeout(this.ends); this.ends = window.setTimeout(() => this.hide(), SHOWS + waits);
  }
}
