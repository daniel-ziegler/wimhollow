// Connectors for spirit energy are no patches of cloth: they are a thin line on the purple field, in the color of the energy that runs through it. Where it goes follows from what lies beside it, so it turns corners and branches by itself.
import { pieceOf, WAYS, cellsOf, type Cell, type Flow, type Placed } from '../../rules/patchwork';
import type { ItemId } from '../../rules/items';
import type { Energy } from '../../rules/spirit';

export const isWire = (item: ItemId): boolean => !!pieceOf(item)?.conducts;
const EDGE = '#241f47';
export const PALE = '#cfc6ee', LIT: Record<Energy, string> = { yellow: '#ffc21f', blue: '#3f9cf5', white: '#c3cff0' };
const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];
const mid = ([x, y]: Cell, size: number) => [(x + 0.5) * size, (y + 0.5) * size] as const;
/** A straight bit from the middle of a square towards one of its sides, so far. */
const arm = (c: Cell, way: number, far: number, size: number, inwards = false) => { const [x, y] = mid(c, size), [dx, dy] = WAYS[way]!, out = `${x + dx * far} ${y + dy * far}`; return inwards ? `M${out}L${x} ${y}` : `M${x} ${y}L${out}`; };
/** Along its own squares, away from the first of them. */
function along(cells: readonly Cell[], from: Cell, size: number): string {
  const seen = [from]; let d = '';
  for (const c of seen) for (const o of cells) if (Math.abs(o[0] - c[0]) + Math.abs(o[1] - c[1]) === 1 && !seen.some(s => same(s, o))) { seen.push(o); d += `M${mid(c, size).join(' ')}L${mid(o, size).join(' ')}`; }
  return d;
}
const ink = (d: string, color: string, wide: number) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** The line itself: its dark edge, and its color. */
export const casing = (d: string, k: number) => ink(d, EDGE, 10 * k), core = (d: string, color: string, k: number) => ink(d, color, 4.6 * k);
export const inks = (d: string, color: string, k: number) => `<g>${casing(d, k)}${core(d, color, k)}</g>`;

/** By itself, in the list, the bag and the hand: a short line with a knot at each end, and one for each square of a longer one. thick: more for a picture that shows it small. */
export function wireAlone(cells: readonly Cell[], size: number, energy: Energy | null, thick = 1): string {
  const one = cells.length === 1, k = Math.max(1, size / 64) * thick, first = cells[0]!, color = energy ? LIT[energy] : PALE;
  const ends = one ? [[(first[0] + 0.22) * size, (first[1] + 0.5) * size], [(first[0] + 0.78) * size, (first[1] + 0.5) * size]] as const : cells.map(c => mid(c, size));
  const d = one ? `M${ends.map(e => e.join(' ')).join('L')}` : along(cells, first, size);
  return `${inks(d, color, k)}${ends.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${5.6 * k}" fill="${color}" stroke="${EDGE}" stroke-width="${2.7 * k}"/>`).join('')}`;
}
/** All of its squares can be taken hold of, not only the thin line. */
export const wireGrip = (cells: readonly Cell[], size: number) => cells.map(([x, y]) => `<rect class="cloth" x="${x * size + 3}" y="${y * size + 3}" width="${size - 6}" height="${size - 6}" rx="12" fill="#fff" fill-opacity="0"/>`).join('');

/** Its way on the board, from where energy comes in to where it goes on. Null while none reaches it. */
function litWay(pieces: readonly Placed[], flows: readonly Flow[], id: number, size: number): string | null {
  const comes = flows.find(f => f.to === id);
  if (!comes) return null;
  const [dx, dy] = WAYS[comes.way]!, first: Cell = [comes.x + dx, comes.y + dy], into = (other: number) => size / 2 + (isWire(pieces[other]!.item) ? 0 : 5);
  return arm(first, (comes.way + 2) % 4, into(comes.from), size, true) + along(cellsOf(pieces[id]!), first, size) + flows.filter(f => f.from === id).map(f => arm([f.x, f.y], f.way, into(f.to), size)).join('');
}
/** How it lies on the board. Without energy it is pale, and reaches out only to other lines beside it. */
export function wireOn(pieces: readonly Placed[], flows: readonly Flow[], id: number, size: number): string {
  const cells = cellsOf(pieces[id]!), lit = litWay(pieces, flows, id, size);
  if (lit) return wireGrip(cells, size) + inks(lit, PALE, 1);
  const others = pieces.filter((p, i) => i !== id && isWire(p.item)).flatMap(cellsOf);
  const arms = cells.flatMap(c => WAYS.flatMap(([dx, dy], way) => (others.some(o => same(o, [c[0] + dx, c[1] + dy])) ? [arm(c, way, size / 2, size)] : []))).join('');
  return wireGrip(cells, size) + (arms ? inks(along(cells, cells[0]!, size) + arms, PALE, 1) : wireAlone(cells, size, null));
}
/** The light in it. patchwork.css gives it its color and lets it run. */
export function wireLit(pieces: readonly Placed[], flows: readonly Flow[], id: number, size: number, layer: 'glow' | 'line' | 'run'): string {
  // Its dark edge lies below, with the line itself.
  const d = layer === 'glow' ? null : litWay(pieces, flows, id, size);
  if (!d) return '';
  if (layer === 'line') return `<path class="line" d="${d}"/>`;
  const long = [...d.matchAll(/M(\S+) (\S+)L(\S+) ([^M]+)/g)].reduce((n, [, ax, ay, bx, by]) => n + Math.hypot(Number(bx) - Number(ax), Number(by) - Number(ay)), 0);
  return `<path class="run" pathLength="${(long / 5.4).toFixed(1)}" d="${d}"/>`;
}
