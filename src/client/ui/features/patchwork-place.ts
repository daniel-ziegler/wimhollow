// Where something may go on the patchwork while it is in hand, and the help with the very first patch.
// Squares with room get a plus and everything else steps back. What is in hand gets a tick or a cross and a word why, so that nothing depends on color alone.
import type { ItemId } from '../../../rules/items';
import { cellsOf, coveredBy, FIELD, fits, inField, keyOf, PATCH, pieceOf, pocketsFit, pocketsIn, type Board, type Cell } from '../../../rules/patchwork';
import { TEST } from '../../address';
import { around } from '../kinds';

const Q = 64, S = FIELD * Q, GOOD = '#1c7a67', MINT = '#bff5ea', BAD = '#d63a2f', INK = '#1d1830';
const SQUARES = Array.from({ length: FIELD * FIELD }, (_, i): Cell => [i % FIELD, Math.floor(i / FIELD)]);

/** Every square that a piece could cover in one of these turns. board: without the piece itself. */
export function roomForPiece(board: Board, item: ItemId, turns: readonly number[]): Set<number> {
  return new Set(turns.flatMap(turn => SQUARES.flatMap(([x, y]) => { const placed = { item, x, y, turn }; return fits(board, placed) ? cellsOf(placed).map(c => keyOf(...c)) : []; })));
}
/** The same for a pocket, or for the first two with small = true. others: the pockets that stay where they are. */
export function roomForPockets(board: Board, small: boolean, turns: readonly number[], others: ReadonlySet<number>): Set<number> {
  return new Set((small ? turns : [0]).flatMap(turn => SQUARES.flatMap(([x, y]) => { const cells = small ? coveredBy(PATCH, { x, y, turn }) : [[x, y] as const]; return pocketsFit(board, cells, others) ? cells.map(c => keyOf(...c)) : []; })));
}
/** Why it doesn't fit there, in a few words. board: without the piece itself. item: null for a pocket. */
export function whyNoRoom(board: Board, item: ItemId | null, cells: readonly Cell[]): string {
  if (!cells.every(inField)) return 'Over the edge';
  if (!item) return 'A pocket needs a free square';
  const pockets = pocketsIn(board), on = cells.filter(c => pockets.has(keyOf(...c))).length;
  if (pieceOf(item)!.free) return on ? 'Gear goes beside the white pockets' : 'Something is in the way';
  return on === cells.length ? 'Something is in the way' : on ? 'All of it needs white pockets' : 'Only in the white pockets';
}

/** A plus on a square with room. best: it would do something there. */
function plus([x, y]: Cell, light: boolean, best: boolean): string {
  const color = light ? GOOD : MINT, long = best ? 11 : 8, inset = best ? 5 : 7;
  return `<g class="room${best ? ' best' : ''}"><rect x="${x * Q + inset}" y="${y * Q + inset}" width="${Q - 2 * inset}" height="${Q - 2 * inset}" rx="12" fill="${best ? '#8ff0d8' : MINT}" fill-opacity="${light ? best ? 0.85 : 0.5 : best ? 0.3 : 0.08}" stroke="${color}" stroke-opacity="${light || best ? 1 : 0.5}" stroke-width="${best ? 4.5 : 3}" ${best ? '' : 'stroke-dasharray="8 6"'}/>`
    + `<path d="M${(x + 0.5) * Q - long} ${(y + 0.5) * Q}h${long * 2}M${(x + 0.5) * Q} ${(y + 0.5) * Q - long}v${long * 2}" stroke="${color}" stroke-opacity="${light || best ? 1 : 0.6}" stroke-width="${best ? 6 : 4}" stroke-linecap="round"/></g>`;
}
/** Dusk over all that has no room: the open field below the pockets, and the pockets themselves for whatever lies beside them. */
export const fieldBack = `<rect x="2" y="2" width="${S - 4}" height="${S - 4}" rx="20" fill="#17132f" fill-opacity=".5"/>`;
export const pocketsBack = (pockets: readonly Cell[]) => `<path d="${around(pockets, Q, -6, 16)}" fill="#2b2757" fill-opacity=".62"/>`;
export const pluses = (room: ReadonlySet<number>, best: ReadonlySet<number>, pockets: ReadonlySet<number>) => [...room].map(k => plus([k % FIELD, Math.floor(k / FIELD)], pockets.has(k), best.has(k))).join('');

const corner = (cells: readonly Cell[]) => cells.reduce((a, c) => (c[1] < a[1] || (c[1] === a[1] && c[0] > a[0]) ? c : a));
/** An outline around what is in hand, with a tick, a cross, or a line where it fits but does nothing. bare: without that sign. */
export function verdict(cells: readonly Cell[], is: 'fits' | 'idle' | 'no', bare = false): string {
  const color = is === 'no' ? BAD : is === 'idle' ? '#e0a020' : '#23997f', [x, y] = corner(cells), d = around(cells, Q, 1, 15);
  return `<g class="verdict"><path d="${d}" fill="${is === 'no' ? BAD : 'none'}" fill-opacity=".22" stroke="#fff" stroke-width="9" stroke-opacity=".85"/><path d="${d}" fill="none" stroke="${color}" stroke-width="5" ${is === 'fits' ? '' : 'stroke-dasharray="11 8"'}/>`
    + (bare ? '</g>' : `<g transform="translate(${(x + 1) * Q - 6} ${y * Q + 6})"><circle r="14" fill="${color}" stroke="#fff" stroke-width="3"/><path d="${is === 'no' ? 'M-5 -5L5 5M5 -5L-5 5' : is === 'idle' ? 'M-6 0H6' : 'M-6.5 .5L-2 5L6.5 -4.5'}" fill="none" stroke="${is === 'idle' ? INK : '#fff'}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g></g>`);
}
/** Where the word goes that says why not: over the piece, or below it in the top row. In parts of the field. */
export function besideIt(cells: readonly Cell[]): { left: string; top: string; below: boolean } {
  const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), below = Math.min(...ys) < 1, part = (n: number) => `${(n * Q + 6) / (S + 12) * 100}%`;
  return { left: part(Math.min(FIELD - 1.9, Math.max(1.9, (Math.min(...xs) + Math.max(...xs) + 1) / 2))), top: part(below ? Math.max(...ys) + 1.12 : Math.min(...ys) - 0.12), below };
}

// ---- the first patch ----
const DONE = 'wimhollow-first-patch';
let done = false;
/** Whether this person still has to put their very first patch on. Links for testing always begin anew. */
export const isFirst = (): boolean => { if (done) return false; if (TEST !== null) return true; try { return localStorage.getItem(DONE) === null; } catch { return true; } };
export const wasFirst = () => { if (done) return; done = true; if (TEST === null) try { localStorage.setItem(DONE, 'yes'); } catch { /* private browsing */ } };

const HAND = `<svg class="hand" viewBox="0 0 40 46" aria-hidden="true"><path d="M13 25V7a4 4 0 0 1 8 0v12l10 2.500a5 5 0 0 1 4 5.500l-1.500 9a8 8 0 0 1-8 7H20a8 8 0 0 1-6.500-3.500L5 28.500a3.800 3.800 0 0 1 5.500-5Z" fill="#fff6e0" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></svg>`;
/** A hand that takes the first patch from the list to its square, again and again until somebody does it. */
export class ShowsHow {
  private readonly over = document.createElement('div');
  private drawn = '';
  constructor(private readonly page: HTMLElement) { this.over.className = 'shows-how'; this.over.hidden = true; this.over.setAttribute('aria-hidden', 'true'); page.append(this.over); }
  hide() { if (this.over.hidden) return; this.over.hidden = true; this.over.replaceChildren(); this.drawn = ''; }
  /** from, to: the middle of the button and of the square, on the screen. wide: how wide two squares are, as part of the page. */
  show(picture: string, from: DOMRect, to: { x: number; y: number }, wide: number, waits: number) {
    const page = this.page.getBoundingClientRect(), at = (x: number, y: number) => ({ left: `${((x - page.left) / page.width * 100).toFixed(2)}%`, top: `${((y - page.top) / page.height * 100).toFixed(2)}%` });
    const a = at(from.left + from.width / 2, from.top + from.height / 2), b = at(to.x, to.y), now = JSON.stringify([picture, a, b, wide]);
    if (now === this.drawn) return;
    this.drawn = now; this.over.hidden = false;
    this.over.innerHTML = `<div>${picture}${HAND}</div>`;
    const moves = this.over.firstElementChild as HTMLElement;
    moves.style.width = `${wide / page.width * 100}%`;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { Object.assign(moves.style, b); return; }
    moves.animate([{ ...a, opacity: 0, offset: 0 }, { ...a, opacity: 1, offset: 0.14 }, { ...a, opacity: 1, offset: 0.24, easing: 'ease-in-out' }, { ...b, opacity: 1, offset: 0.68 }, { ...b, opacity: 1, offset: 0.86 }, { ...b, opacity: 0, offset: 1 }], { duration: 2800, delay: waits, iterations: Infinity, fill: 'backwards' });
  }
}
