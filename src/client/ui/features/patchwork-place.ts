// Where something may go on the patchwork while it is in hand, and the help with the very first patch.
// Squares with room get a quiet warm tint, and all else stays as it is. Only what is right under the hand gets a clear outline, and a cross with a word why where it can't go, so that nothing depends on color alone.
import type { ItemId } from '../../../rules/items';
import { cellsOf, coveredBy, FIELD, fits, inField, keyOf, PATCH, pieceOf, pocketsFit, pocketsIn, type Board, type Cell } from '../../../rules/patchwork';
import { TEST } from '../../address';
import { tuned } from '../../tune';
import { around } from '../kinds';
import { BAD, THREAD } from '../swap-motion';

const Q = 64, S = FIELD * Q, INK = '#1d1830';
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

/** How a square with room looks. It is quiet on purpose: a player found crosses and strong colors all over the page ugly and in their face. */
export const TINT = tuned('ladybird', 'Patchwork: where it fits', { much: 1 }, { much: ['How strongly squares with room are tinted', 0, 3] });
/** A warm tint in the color of the thread, with a fine seam where it would do something. first: with a plus, for somebody's very first patch. */
function tint([x, y]: Cell, light: boolean, best: boolean, first: boolean): string {
  const much = (n: number) => Math.min(1, n * TINT.much).toFixed(2), inset = 7, color = light ? '#c9881f' : '#ffe3a1';
  return `<g class="room"><rect x="${x * Q + inset}" y="${y * Q + inset}" width="${Q - 2 * inset}" height="${Q - 2 * inset}" rx="12" fill="${light ? '#ffcf5e' : '#ffe3a1'}" fill-opacity="${much(light ? best ? 0.42 : 0.2 : best ? 0.17 : 0.06)}" ${best ? `stroke="${color}" stroke-opacity="${much(light ? 0.6 : 0.4)}" stroke-width="2.5" stroke-dasharray="7 6" stroke-linecap="round"` : ''}/>`
    + `${first ? `<path d="M${(x + 0.5) * Q - 9} ${(y + 0.5) * Q}h18M${(x + 0.5) * Q} ${(y + 0.5) * Q - 9}v18" stroke="${color}" stroke-opacity=".8" stroke-width="4.5" stroke-linecap="round"/>` : ''}</g>`;
}
/** The three looks that were tried, to compare them at /?test=patch-marks. The game always has the calm one. */
export type MarkLook = 'calm' | 'loud' | 'before';
export const MARKS: { look: MarkLook } = { look: 'calm' };
const strong = (n: number) => Math.min(1, n * TINT.much).toFixed(2);
/** The one from the playtest: a plus on every square with room. */
function plus([x, y]: Cell, light: boolean, best: boolean): string {
  const color = light ? '#1f8f78' : '#9ff0dd', long = best ? 11 : 8, inset = best ? 5 : 7;
  return `<g class="room"><rect x="${x * Q + inset}" y="${y * Q + inset}" width="${Q - 2 * inset}" height="${Q - 2 * inset}" rx="12" fill="${best ? '#8ff0d8' : '#9ff0dd'}" fill-opacity="${strong(light ? best ? 0.85 : 0.5 : best ? 0.3 : 0.08)}" stroke="${color}" stroke-opacity="${strong(light || best ? 1 : 0.5)}" stroke-width="${best ? 4.5 : 3}" ${best ? '' : 'stroke-dasharray="8 6"'}/>`
    + `<path d="M${(x + 0.5) * Q - long} ${(y + 0.5) * Q}h${long * 2}M${(x + 0.5) * Q} ${(y + 0.5) * Q - long}v${long * 2}" stroke="${color}" stroke-opacity="${strong(light || best ? 1 : 0.6)}" stroke-width="${best ? 6 : 4}" stroke-linecap="round"/></g>`;
}
/** The first one: a green square only where it would do something. */
const mint = ([x, y]: Cell, light: boolean) => `<rect x="${x * Q + 6}" y="${y * Q + 6}" width="${Q - 12}" height="${Q - 12}" rx="12" fill="${light ? '#2fa58f' : '#bff5ea'}" fill-opacity="${strong(light ? 0.16 : 0.34)}" stroke="${light ? '#2fa58f' : '#bff5ea'}" stroke-opacity="${strong(light ? 0.8 : 0.34)}" stroke-width="3"/>`;
/** What marks the squares with room. */
export const tints = (room: ReadonlySet<number>, best: ReadonlySet<number>, pockets: ReadonlySet<number>, first: boolean) => [...(MARKS.look === 'before' ? best : room)].map(k => {
  const at: Cell = [k % FIELD, Math.floor(k / FIELD)], light = pockets.has(k);
  return MARKS.look === 'before' ? mint(at, light) : MARKS.look === 'loud' ? plus(at, light, best.has(k)) : tint(at, light, best.has(k), first);
}).join('');
/** The loud one also had dusk over the field, for whatever goes in pockets. */
export const dusk = (inPockets: boolean) => (MARKS.look === 'loud' && inPockets ? `<rect x="2" y="2" width="${S - 4}" height="${S - 4}" rx="20" fill="#17132f" fill-opacity="${strong(0.5)}"/>` : '');

const corner = (cells: readonly Cell[]) => cells.reduce((a, c) => (c[1] < a[1] || (c[1] === a[1] && c[0] > a[0]) ? c : a));
/** An outline around what is in hand: whole where it fits, in stitches where it does nothing, and with a cross where it can't go. */
export function verdict(cells: readonly Cell[], is: 'fits' | 'idle' | 'no'): string {
  if (MARKS.look === 'before') return is !== 'no' ? '' : cells.filter(inField).map(([x, y]) => `<rect x="${x * Q + 5}" y="${y * Q + 5}" width="${Q - 10}" height="${Q - 10}" rx="12" fill="#d9604c" opacity=".55"/>`).join('');
  const no = is === 'no', [x, y] = corner(cells), d = around(cells, Q, 1, 15);
  return `<g class="verdict"><path d="${d}" fill="${no ? BAD : 'none'}" fill-opacity=".14" stroke="#fff8e6" stroke-width="7" stroke-opacity=".7"/><path d="${d}" fill="none" stroke="${no ? BAD : THREAD}" stroke-width="3.5" ${is === 'fits' ? '' : 'stroke-dasharray="10 8"'}/>`
    + (no ? `<g transform="translate(${(x + 1) * Q - 6} ${y * Q + 6})"><circle r="12" fill="${BAD}" stroke="#fff8e6" stroke-width="2.5"/><path d="M-4 -4L4 4M4 -4L-4 4" fill="none" stroke="#fff8e6" stroke-width="3.5" stroke-linecap="round"/></g></g>` : '</g>');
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
