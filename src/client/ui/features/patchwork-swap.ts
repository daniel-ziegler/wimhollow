// Dropping something from the patchwork page on what lies there already: the two change places.
// Whatever has no room in the old place goes back to the bag, but gear that somebody wears always stays on the board. Nothing here takes anything out of the bag, so nothing can get lost.
import { cellsOf, FIELD, fits, inField, keyOf, nearest, wornIn, type Board, type Cell, type Placed } from '../../../rules/patchwork';
import { tuned } from '../../tune';
import { around } from '../kinds';

const Q = 64, THREAD = '#d9951f';
const keys = (p: Placed) => cellsOf(p).map(c => keyOf(...c));
/** How a swap looks: while something is held over what it would change places with, and once it is let go. */
export const SWAPS = tuned('ladybird', 'Patchwork: swapping', { wait: 90, shows: 520, rests: 620, lift: 1.1, time: 280, arc: 0.45, bounce: 0.1 }, {
  wait: ['Held this long before the other one moves, in ms', 0, 600], shows: ['How long the other one takes to show its way, in ms', 150, 1500], rests: ['How long it then stays in its new place before it shows it again, in ms', 0, 2000], lift: ['How much what you hold is lifted', 1, 1.4],
  time: ['How long the swap takes, in ms', 60, 1200], arc: ['How round their way is', 0, 1.5], bounce: ['Bounce as they land', 0, 0.4],
});
/** What went where between two boards, and what has no place on the second one. */
export function between(was: readonly Placed[], now: readonly Placed[]): Pick<Swap, 'moves' | 'bags'> {
  const stays = (p: Placed, all: readonly Placed[]) => all.some(o => o.item === p.item && o.x === p.x && o.y === p.y && o.turn === p.turn), came = now.filter(p => !stays(p, was)), moves: Swap['moves'] = [], bags: Placed[] = [];
  for (const from of was.filter(p => !stays(p, now))) { const i = came.findIndex(p => p.item === from.item); if (i < 0) bags.push(from); else moves.push({ from, to: came.splice(i, 1)[0]! }); }
  return { moves, bags };
}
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
  return `<g transform="translate(${(x + 1) * Q - 6} ${y * Q + 6}) scale(1.1)"><circle r="16" fill="${THREAD}" stroke="#fff" stroke-width="3"/><path d="M-8 -3.500H7M3 -7.500L7.500 -3.500M8 4H-7M-3 8L-7.500 4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}
/** Where each thing went that made room: an outline there, and an arrow to it from its old place. */
export const swapWays = ({ moves }: Swap) => moves.map(({ from, to }) => {
  const [ax, ay] = middle(cellsOf(from)), [bx, by] = middle(cellsOf(to)), far = Math.hypot(bx - ax, by - ay) || 1, [ux, uy] = [(bx - ax) / far, (by - ay) / far], bend = Math.min(46, far * 0.3);
  // It bends to one side, so that it doesn't run through what lies between.
  const [cx, cy] = [(ax + bx) / 2 - uy * bend, (ay + by) / 2 + ux * bend], [ex, ey] = [bx - ux * 14, by - uy * 14], turn = Math.atan2(ey - cy, ex - cx) * 180 / Math.PI, d = `M${ax + ux * 16} ${ay + uy * 16}Q${cx} ${cy} ${ex} ${ey}`;
  return `<path d="${around(cellsOf(to), Q, 1, 15)}" fill="none" stroke="${THREAD}" stroke-width="4" stroke-dasharray="9 7"/>`
    + ['#fff8e6', THREAD].map((color, i) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${i ? 5 : 10}" stroke-linecap="round"/><path d="M-9 -9L5 0L-9 9Z" transform="translate(${ex} ${ey}) rotate(${turn})" fill="${color}" stroke="${color}" stroke-width="${i ? 2 : 7}" stroke-linejoin="round"/>`).join('')
    + `<path class="runs" d="${d}" fill="none" stroke="#fff3cf" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="5 11"/>`;
}).join('');

const calm = matchMedia('(prefers-reduced-motion: reduce)');
type Way = readonly [x: number, y: number];
const wayOf = (from: Placed, to: Placed): Way => { const [ax, ay] = middle(cellsOf(from)), [bx, by] = middle(cellsOf(to)); return [bx - ax, by - ay]; };
/** For what goes back to the list: down, and gone. */
const DOWN: Way = [0, Q * 2];
/** Where it is after part `e` of its way, along the arrow. */
function along(from: Placed, to: Placed | null, e: number): Way {
  const [x, y] = to ? wayOf(from, to) : DOWN, far = Math.hypot(x, y) || 1, bend = to ? Math.min(46, far * 0.3) * 2 * e * (1 - e) : 0;
  return [x * e - y / far * bend, y * e + x / far * bend];
}
const spins = (from: Placed, to: Placed | null) => (to ? ((to.turn - from.turn + 6) % 4 - 2) * 90 : 0);
/** What makes room, still on its old place. Before anybody lets go, showWay() shows again and again where it will go. draw: the piece as it lies. */
export const fliers = ({ moves, bags }: Swap, draw: (p: Placed) => string) => [...moves.map(m => m.from), ...bags].map(from => `<g class="flier">${draw(from)}</g>`).join('');

/** Which swap is shown, and since when, so that it goes on smoothly when the page is drawn again. */
let shown: { what: string; since: number } | null = null;
const FADES = 160, whole = () => SWAPS.shows + SWAPS.rests + FADES * 2;
const smooth = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
/** How much of the way it has gone on the picture right now. */
const gone = () => { const t = shown && !calm.matches ? performance.now() - shown.since - SWAPS.wait : 0; return t <= 0 ? 0 : t % whole() > SWAPS.shows + SWAPS.rests + FADES ? 0 : smooth(Math.min(1, t % whole() / SWAPS.shows)); };
/** While something is held over them: what would make room travels to its new place, rests there, and begins again. */
export function showWay(svg: SVGSVGElement, swap: Swap | undefined) {
  if (!swap) { shown = null; return; }
  const what = JSON.stringify([swap.moves, swap.bags]), all = [...swap.moves, ...swap.bags.map(from => ({ from, to: null }))];
  if (shown?.what !== what) shown = { what, since: performance.now() };
  const { since } = shown, long = whole(), begun = document.timeline.currentTime;
  svg.querySelectorAll<SVGGElement>('.flier').forEach((g, i) => {
    if (g.dataset.goes) return;
    g.dataset.goes = '1';
    const { from, to } = all[i]!, spin = spins(from, to), at = (e: number, opacity: number) => { const [x, y] = along(from, to, e); return { transform: `translate(${x}px, ${y}px) rotate(${spin * e}deg) scale(${(to ? 1 : 1 - 0.35 * e) + Math.sin(Math.PI * e) * 0.12})`, opacity }; };
    // Without movement it only stands halfway.
    if (calm.matches || typeof g.animate !== 'function') { g.setAttribute('style', `transform: ${at(0.5, 1).transform}`); return; }
    const goes = Array.from({ length: 13 }, (_, n): Keyframe => ({ ...at(smooth(n / 12), to ? 1 : 1 - 0.8 * n / 12), offset: n / 12 * SWAPS.shows / long })), rests = (SWAPS.shows + SWAPS.rests) / long, end = to ? 1 : 0.2;
    const play = g.animate([...goes, { ...at(1, end), offset: rests }, { ...at(1, 0), offset: rests + FADES / long }, { ...at(0, 0), offset: rests + FADES / long }, at(0, 1)], { duration: long, iterations: Infinity });
    if (begun !== null) play.startTime = Number(begun) - (performance.now() - since) + SWAPS.wait;
  });
}

/** Once it is let go: what makes room goes on to its new place in a small arc, what was held comes down, and both land softly. The swap has happened already, so nothing has to wait for this. */
export function play(svg: SVGSVGElement, { moves, bags }: Swap, held: Element | null, find: (p: Placed) => SVGGElement | null, draw: (p: Placed) => string) {
  // It goes on from where the picture of its way has just brought it.
  const went = gone(); shown = null;
  const over = svg.querySelector(':scope > .upper'), time = SWAPS.time;
  if (!over || calm.matches || typeof svg.animate !== 'function') return;
  const fades = (g: Element) => g.animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: time });
  fades(over);
  const stitches = (cells: readonly Cell[]) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    for (const [name, value] of Object.entries({ d: around(cells, Q, -3, 15), fill: 'none', stroke: '#fff6d8', 'stroke-width': '5', 'stroke-dasharray': '11 8', 'stroke-linecap': 'round', class: 'lands' })) path.setAttribute(name, value);
    svg.append(path);
    path.animate([{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1, transform: 'scale(1)', offset: 0.6 }, { opacity: 0, transform: 'scale(1.16)' }], { duration: time * 1.6, easing: 'ease-out' }).onfinish = () => path.remove();
  };
  /** Along an arc, a little larger on the way, then down with a small bounce. */
  const travels = (g: SVGGElement, [ax, ay]: Way, [bx, by]: Way, spin: number, away: boolean) => {
    const far = Math.hypot(bx - ax, by - ay) || 1, high = Math.min(far, Q * 3) * SWAPS.arc, nx = -(by - ay) / far * high, ny = (bx - ax) / far * high;
    const steps = Array.from({ length: 13 }, (_, i): Keyframe => {
      const t = i / 12, go = Math.min(1, t / 0.72), e = go < 0.5 ? 2 * go * go : 1 - (2 - 2 * go) ** 2 / 2, up = Math.sin(Math.PI * e), lands = t <= 0.72 ? 0 : Math.sin((t - 0.72) / 0.28 * Math.PI * 2) * (1 - (t - 0.72) / 0.28);
      const size = away ? 1 - 0.6 * e : 1 + (SWAPS.lift - 1) * (1 - e) + up * 0.12 - lands * SWAPS.bounce;
      return { transform: `translate(${ax + (bx - ax) * e + nx * up}px, ${ay + (by - ay) * e + ny * up}px) rotate(${spin * (1 - e)}deg) scale(${size})`, opacity: away ? 1 - e ** 3 : 1 };
    });
    return g.animate(steps, { duration: time });
  };
  for (const { from, to } of moves) {
    const g = find(to), [x, y] = wayOf(from, to), [px, py] = along(from, to, went), turn = -spins(from, to) * (1 - went);
    if (!g) continue;
    // In front of everything else on its way.
    over.before(g); g.classList.add('flies');
    travels(g, [px - x, py - y], [0, 0], turn, false).onfinish = () => g.classList.remove('flies');
    stitches(cellsOf(to));
  }
  for (const from of bags) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.classList.add('flies'); g.innerHTML = draw(from); over.before(g);
    const [, y] = middle(cellsOf(from));
    travels(g, along(from, null, went), [0, (FIELD + 0.8) * Q - y], 0, true).onfinish = () => g.remove();
  }
  if (held instanceof SVGGElement) { over.before(held); held.classList.add('flies'); travels(held, [0, -8], [0, 0], 0, false).onfinish = () => held.classList.remove('flies'); }
}
/** It is held somewhere else now, so what had made room goes back. */
export function backAgain(swap: Swap, find: (p: Placed) => SVGGElement | null) {
  const went = gone(); shown = null;
  if (calm.matches || !went) return;
  for (const [from, to] of [...swap.moves.map(m => [m.from, m.to] as const), ...swap.bags.map(p => [p, null] as const)]) { const [x, y] = along(from, to, went); find(from)?.animate?.([{ transform: `translate(${x}px, ${y}px) rotate(${spins(from, to) * went}deg)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' }); }
}
