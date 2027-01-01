// The loops on gear where patches connect (rules/patch-spots.ts). Each is one of three shapes, so that nobody needs the color: an open arch of yarn, one that is pulled toward a patch in hand, and a button that is sewn on.
import { edgeOf, elementOf, FIELD, spotsAt, type Cell, type Placed, type Working } from '../../../rules/patchwork';
import { LINE } from './patchwork-cloth';

const Q = 64, YARN = '#f4e3bd', GOLD = '#ffc93d', REST = '#cdbf9d';
type Loop = 'open' | 'invites' | 'shut' | 'sewn';
/** An arch of yarn that goes so far out, and is so wide at its feet. */
const arch = (out: number, wide: number, color: string, thick: number) => { const d = `M-5 ${-wide}C${out * 0.7} ${-wide - 2} ${out} ${-wide * 0.72} ${out} 0C${out} ${wide * 0.72} ${out * 0.7} ${wide + 2} -5 ${wide}`; return `<path d="${d}" fill="#3a2f45" fill-opacity=".42" stroke="${LINE}" stroke-width="${thick + 4}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${thick}" stroke-linecap="round"/>`; };
/** Where the yarn goes into the cloth. */
const feet = (wide: number) => [-wide, wide].map(y => `<path d="M-10 ${y - 4}L-2 ${y + 4}M-2 ${y - 4}L-10 ${y + 4}" stroke="${LINE}" stroke-width="2.4" stroke-linecap="round"/>`).join('');
const LOOKS: Readonly<Record<Loop, string>> = {
  open: arch(14, 11, YARN, 4.4) + feet(11),
  invites: arch(20, 12, GOLD, 5.6) + feet(12),
  // Something else lies there, or the field ends: it lies flat.
  shut: arch(5, 11, REST, 3.6) + feet(11),
  sewn: `<path d="M-12 -7C4 -10 12 -6 12 0C12 6 4 10 -12 7" fill="none" stroke="${LINE}" stroke-width="7.4" stroke-linecap="round"/><path d="M-12 -7C4 -10 12 -6 12 0C12 6 4 10 -12 7" fill="none" stroke="${GOLD}" stroke-width="3.8" stroke-linecap="round"/><circle cx="-12" r="9.4" fill="#fff3d6" stroke="${LINE}" stroke-width="2.6"/><circle cx="-12" r="6.2" fill="none" stroke="#dcc695" stroke-width="1.6"/><path d="M-15 -3L-9 3M-9 -3L-15 3" stroke="#b8552f" stroke-width="2.6" stroke-linecap="round"/>`,
};
const at = (x: number, y: number, way: number, look: Loop) => `<g class="loop ${look}" transform="translate(${(x + 0.5 + [1, 0, -1, 0][way]! / 2) * Q} ${(y + 0.5 + [0, 1, 0, -1][way]! / 2) * Q}) rotate(${way * 90})">${LOOKS[look]}</g>`;

/** Those of a piece that lies nowhere yet. */
export const loopsAlone = (placed: Placed): string => (spotsAt(placed) ?? []).map(s => at(s.x, s.y, s.way, 'open')).join('');
/** Those of a piece on the board. good: the squares where what is in hand would work. Null for a piece without loops, which shows its dots. */
export function loopsOf(pieces: readonly Placed[], id: number, does: Working, good: ReadonlySet<number>, owner: (c: Cell) => number | undefined): string[] | null {
  const spots = spotsAt(pieces[id]!);
  if (!spots) return null;
  const used = new Set(does.arrows.filter(a => a.to === id && a.state === 'on').map(a => edgeOf(a.x, a.y, a.way)));
  return spots.flatMap(s => {
    const outside: Cell = [s.x + [1, 0, -1, 0][s.way]!, s.y + [0, 1, 0, -1][s.way]!], there = s.edge < 0 ? undefined : owner(outside);
    // The cloth of an element runs into the gear there and would cover it.
    if (there !== undefined && elementOf(pieces[there]!.item) && !used.has(s.edge)) return [];
    return at(s.x, s.y, s.way, used.has(s.edge) ? 'sewn' : s.edge < 0 || there !== undefined ? 'shut' : good.has(outside[1] * FIELD + outside[0]) ? 'invites' : 'open');
  });
}
