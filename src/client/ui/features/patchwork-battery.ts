// The pendant is a battery, and every patch that gives it energy is one more cell of it: a cloth in the color of its energy, one shell around all of them, and nothing else, so that the pictures stay easy to see.
// Which patches these are comes from what they change, never from a list. What only uses energy hangs on the light that runs out of it (`currents` in patchwork.ts).
import { energyIn, type ItemId } from '../../../rules/items';
import { cellsOf, FIELD, pieceOf, WAYS, type Cell, type Change, type Placed, type Working } from '../../../rules/patchwork';
import { SPIRIT, type Energy } from '../../../rules/spirit';
import { around } from '../kinds';
import { back, cellCloth, clothFor, PENDANT_CLOTH, tintedCloth } from './patchwork-cloth';

const Q = 64, INK = '#1d1830';
/** The colors of the energy bar at the top right: its shell, its light and its shade. */
const CHARGE: Record<Energy, { color: string; lit: string; deep: string }> = {
  yellow: { color: '#ffd23f', lit: '#fff3b8', deep: '#d98a1f' }, blue: { color: '#4aa8ff', lit: '#d6efff', deep: '#2468bd' },
};
/** What cells are made of: light cloth in the color of the energy, the cloth of any other patch, or that of the pendant. Still being tried (/?test=patch-battery). */
export type CellLook = 'tint' | 'cream' | 'pink';
export const CELLS: { look: CellLook } = { look: 'tint' };
/** The cloth of a cell. sewn: with a line of thread, where no shell runs around it. */
export const cellBack = (cells: readonly Cell[], kind: Energy, sewn: boolean) => (CELLS.look === 'pink' ? back('blue_pendant', cells) : cellCloth(cells, clothOf(kind), sewn ? CHARGE[kind].deep : null));
const clothOf = (kind: Energy) => (CELLS.look === 'pink' ? PENDANT_CLOTH() : CELLS.look === 'cream' ? clothFor('pendant') : tintedCloth(CHARGE[kind].color));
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
/** Over the pieces: where two of them meet their edges go away, and one shell runs around all. The pendant keeps its own edge, so that it stays a piece of gear. */
export function batteryOver(pieces: readonly Placed[], { kind, pieces: ids, apart }: Battery): string {
  const owner = new Map(ids.flatMap(id => cellsOf(pieces[id]!).map(c => [keyOf(c), id] as const))), cells = ids.flatMap(id => cellsOf(pieces[id]!)), taken = new Set(pieces.flatMap(p => cellsOf(p).map(keyOf)));
  const joints = cells.flatMap(([x, y]) => ([[1, 0, 0], [0, 1, 90]] as const).flatMap(([dx, dy, turn]) => {
    const to: Cell = [x + dx, y + dy], one = owner.get(keyOf([x, y])), other = to[0] < FIELD && to[1] < FIELD ? owner.get(keyOf(to)) : undefined;
    if (other === undefined || other === one) return [];
    const [left, right] = CELLS.look === 'pink' ? [14, 14] : [one === ids[0] ? 3 : 9, other === ids[0] ? 3 : 9];
    return [`<g transform="translate(${(x + 0.5 + dx * 0.5) * Q} ${(y + 0.5 + dy * 0.5) * Q}) rotate(${turn})"><rect x="${-left}" y="-26" width="${left + right}" height="52" fill="${clothOf(kind)}"/></g>`];
  })).join('');
  return `<g class="battery" pointer-events="none" fill="none" stroke-linejoin="round">${joints}${cap(cells, cellsOf(pieces[ids[0]!]!)[0]!, taken, kind)}${shell(cells, kind)}${apart.map(id => shell(cellsOf(pieces[id]!), kind)).join('')}</g>`;
}
