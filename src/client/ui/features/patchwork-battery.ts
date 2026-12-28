// The pendant is a battery, and every patch that gives it energy is one more cell of it: the same cloth, one shell around all of them, and bars of charge inside.
// Which patches these are comes from what they change, never from a list. What only uses energy hangs on the light that runs out of it (`currents` in patchwork.ts).
import { energyIn, type ItemId } from '../../../rules/items';
import { cellsOf, FIELD, pieceOf, WAYS, type Cell, type Change, type Placed, type Working } from '../../../rules/patchwork';
import { SPIRIT, type Energy } from '../../../rules/spirit';
import { around } from '../kinds';

const Q = 64, INK = '#1d1830';
/** The colors of the energy bar at the top right: its shell, its light and its shade. */
const CHARGE: Record<Energy, { color: string; lit: string; deep: string }> = {
  yellow: { color: '#ffd23f', lit: '#fff3b8', deep: '#d98a1f' }, blue: { color: '#4aa8ff', lit: '#d6efff', deep: '#2468bd' },
};
const keyOf = ([x, y]: Cell) => y * FIELD + x;

/** Whether a change gives the pendant energy: it holds more, fills faster, or gets some from somewhere else. */
const feeds = (change?: Change) => !!change && (!!change.holds || (change.quicker ?? 0) > 0 || !!change.bleeds);
/** Whether a patch gives energy wherever it works, so that it already looks like a cell in the bag. */
export function isCell(item: ItemId): boolean {
  const change = SPIRIT.on ? pieceOf(item)?.change?.({ empty: 0, charms: 0 }) : undefined;
  return !!change && (!!change.holds || !!change.bleeds || !!change.drinks);
}

export interface Battery { kind: Energy; /** The pendant and every patch that feeds it. */ pieces: readonly number[]; /** Cells that work but lie elsewhere, as a Swallow at the boots. */ apart: readonly number[]; /** Cells that aren't connected. */ empty: readonly number[] }
/** What is one battery on this board. Null without a pendant that holds energy. */
export function batteryOf(pieces: readonly Placed[], { cores }: Pick<Working, 'cores'>): Battery | null {
  const core = cores.pendant, kind = core && energyIn(core.item);
  if (!core || !kind || !SPIRIT.on) return null;
  const fed = [...new Set(core.added.filter(a => feeds(a.change)).map(a => a.from))], apart = [...new Set(Object.values(cores).flatMap(c => c.added.filter(a => a.change?.drinks).map(a => a.from)))];
  return { kind, pieces: [core.placed, ...fed], apart, empty: pieces.flatMap((p, id) => (isCell(p.item) && !fed.includes(id) && !apart.includes(id) ? [id] : [])) };
}

/** Bars of charge on each square that the patches add, below the picture. The pendant has none, so that it stays easy to see. */
export const bars = (cells: readonly Cell[], kind: Energy, full = true) => cells.map(([x, y]) => [0, 1, 2].map(i => `<rect x="${x * Q + 14 + i * 13}" y="${y * Q + 14}" width="10" height="36" rx="3.5" ${full ? `fill="${CHARGE[kind].color}" stroke="${CHARGE[kind].deep}" stroke-width="1.4"` : 'fill="none" stroke="#8d8398" stroke-width="2"'}/>`).join('')).join('');
/** The shell around squares. */
const shell = (cells: readonly Cell[], kind: Energy) => { const d = around(cells, Q, 6.5, 13), { color, lit } = CHARGE[kind]; return `<path d="${d}" stroke="${INK}" stroke-width="10.5"/><path d="${d}" stroke="${color}" stroke-width="6.4"/><path d="${around(cells, Q, 5.2, 14)}" stroke="${lit}" stroke-width="1.6"/>`; };
/** The cap at the end of the battery, on the free side that is farthest from the pendant. */
function cap(battery: readonly Cell[], from: Cell, taken: ReadonlySet<number>, kind: Energy): string {
  const own = new Set(battery.map(keyOf)), inside = (n: number) => n >= 0 && n < FIELD;
  const free = battery.flatMap(([x, y]) => WAYS.flatMap(([dx, dy], way) => { const to: Cell = [x + dx, y + dy]; return own.has(keyOf(to)) && inside(to[0]) && inside(to[1]) || inside(to[0]) && inside(to[1]) && taken.has(keyOf(to)) ? [] : [{ x, y, dx, dy, way, far: Math.hypot(to[0] - from[0], to[1] - from[1]) }]; }));
  const end = free.reduce<(typeof free)[number] | null>((a, b) => (!a || b.far > a.far + 0.01 ? b : a), null);
  if (!end) return '';
  const { color, lit } = CHARGE[kind];
  return `<g transform="translate(${(end.x + 0.5 + end.dx * 0.5) * Q} ${(end.y + 0.5 + end.dy * 0.5) * Q}) rotate(${end.way * 90})"><rect x="-4" y="-13" width="13" height="26" rx="4" fill="${color}" stroke="${INK}" stroke-width="2.4"/><path d="M5 -8V8" stroke="${lit}" stroke-width="2.4" stroke-linecap="round"/></g>`;
}
/** Over the pieces: where two of them meet their edges go away, and one shell runs around all. `cloth` is what the pendant is made of. */
export function batteryOver(pieces: readonly Placed[], { kind, pieces: ids, apart, empty }: Battery, cloth: string): string {
  const owner = new Map(ids.flatMap(id => cellsOf(pieces[id]!).map(c => [keyOf(c), id] as const))), cells = ids.flatMap(id => cellsOf(pieces[id]!)), taken = new Set(pieces.flatMap(p => cellsOf(p).map(keyOf)));
  const meets = cells.flatMap(([x, y]) => ([[1, 0, 0], [0, 1, 90]] as const).flatMap(([dx, dy, turn]) => { const to: Cell = [x + dx, y + dy], one = owner.get(keyOf([x, y])), other = to[0] < FIELD && to[1] < FIELD ? owner.get(keyOf(to)) : undefined; return other === undefined || other === one ? [] : [{ x, y, dx, dy, turn }]; }));
  const joints = meets.map(({ x, y, dx, dy, turn }) => `<g transform="translate(${(x + 0.5 + dx * 0.5) * Q} ${(y + 0.5 + dy * 0.5) * Q}) rotate(${turn})"><rect x="-14" y="-26" width="28" height="52" fill="${cloth}"/><path d="M0 -20V20" stroke="${CHARGE[kind].deep}" stroke-width="2.6" stroke-dasharray="5 5" stroke-linecap="round"/></g>`).join('');
  const alone = apart.map(id => shell(cellsOf(pieces[id]!), kind)).join(''), without = empty.map(id => `<path d="${around(cellsOf(pieces[id]!), Q, 6.5, 13)}" stroke="${CHARGE[kind].color}" stroke-width="4" stroke-dasharray="11 9" stroke-linecap="round"/>`).join('');
  return `<g class="battery" pointer-events="none" fill="none" stroke-linejoin="round">${joints}${cap(cells, cellsOf(pieces[ids[0]!]!)[0]!, taken, kind)}${shell(cells, kind)}${alone}${without}</g>`;
}
