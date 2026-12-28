// Several things on the patchwork that move and turn as one: a cloth with all that lies on it, everything that hangs together, or whatever somebody picked.
// A group is only a list of squares: the pockets in it and the squares of its gear. Whatever lies on them belongs to it, so it can never lose anything on the way.
import { cellsOf, coveredBy, FIELD, inField, keyOf, PATCH, pieceOf, pocketsIn, WAYS, type Board, type Cell, type Placed } from '../../../rules/patchwork';

const key = (c: Cell) => keyOf(...c);
const cellOf = (k: number): Cell => [k % FIELD, Math.floor(k / FIELD)];
const isGear = (p: Placed) => !!pieceOf(p.item)!.free;
const pieceAt = (board: Board, c: Cell) => board.pieces.find(p => cellsOf(p).some(o => key(o) === key(c)));
/** Every square with something on it. */
const usedIn = (board: Board) => new Set([...pocketsIn(board), ...board.pieces.filter(isGear).flatMap(cellsOf).map(key)]);

/** All squares of these that can be reached from this one. */
function spread(from: Cell, over: ReadonlySet<number>): Cell[] {
  if (!over.has(key(from))) return [];
  const all: Cell[] = [from], seen = new Set([key(from)]);
  for (const [x, y] of all) for (const [dx, dy] of WAYS) { const c: Cell = [x + dx, y + dy]; if (inField(c) && over.has(key(c)) && !seen.has(key(c))) { seen.add(key(c)); all.push(c); } }
  return all;
}
/** The whole cloth that this square is part of. */
export const clothAt = (board: Board, at: Cell) => spread(at, pocketsIn(board));
/** The same with the gear beside it, and all that hangs together with that. */
export const clusterAt = (board: Board, at: Cell) => spread(at, usedIn(board));
export const allOf = (board: Board) => [...usedIn(board)].map(cellOf);
/** Every cloth on the board. */
export function clothsOf(board: Board): Cell[][] {
  const seen = new Set<number>(), all: Cell[][] = [];
  for (const k of pocketsIn(board)) if (!seen.has(k)) { const cloth = clothAt(board, cellOf(k)); cloth.forEach(c => seen.add(key(c))); all.push(cloth); }
  return all;
}
/** What is on this square, with all of its own squares. */
export const thingAt = (board: Board, at: Cell): Cell[] => { const p = pieceAt(board, at); return p ? cellsOf(p) : pocketsIn(board).has(key(at)) ? [at] : []; };
export const joined = (a: readonly Cell[], b: readonly Cell[]): Cell[] => [...new Set([...a, ...b].map(key))].map(cellOf);
/** Everything that a frame between two squares touches. */
export function framed(board: Board, [ax, ay]: Cell, [bx, by]: Cell): Cell[] {
  let all: Cell[] = [];
  for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) all = joined(all, thingAt(board, [x, y]));
  return all;
}
/** Takes a thing into the group, or out of it. */
export function toggled(board: Board, group: readonly Cell[], at: Cell): Cell[] {
  const thing = thingAt(board, at), own = new Set(thing.map(key));
  return group.some(c => key(c) === key(at)) ? group.filter(c => !own.has(key(c))) : joined(group, thing);
}
export const inGroup = (group: readonly Cell[], placed: Placed) => { const own = new Set(group.map(key)); return cellsOf(placed).every(c => own.has(key(c))); };

/** The two pockets of the Small Patch, wherever two pockets lie side by side: nobody sees which two they are. */
function sewn(pockets: readonly Cell[], hint: readonly Cell[]): Pick<Board, 'patch' | 'spaces'> | null {
  const has = new Set(pockets.map(key));
  for (const [x, y] of [...hint, ...pockets]) for (const turn of [0, 1]) {
    const pair = coveredBy(PATCH, { x, y, turn });
    if (pair.every(c => inField(c) && has.has(key(c)))) { const own = new Set(pair.map(key)); return { patch: { x, y, turn }, spaces: pockets.filter(c => !own.has(key(c))) }; }
  }
  return null;
}
interface Unit { cells: Cell[]; pocket: boolean; piece: Placed | null }
const shifted = (p: Placed, cells: readonly Cell[], turn: number): Placed => ({ ...p, x: Math.min(...cells.map(c => c[0])), y: Math.min(...cells.map(c => c[1])), turn: (p.turn + turn) & 3 });
const free = (cells: readonly Cell[], taken: ReadonlySet<number>) => cells.every(c => inField(c) && !taken.has(key(c)));

/** The board with the group turned around `pivot`, which then lies on `to`. aside: what is in the way moves to the closest room. Null if that can't be. */
function moved(board: Board, group: readonly Cell[], pivot: Cell, to: Cell, turn: number, aside: boolean): { board: Board; cells: Cell[] } | null {
  const go = ([x, y]: Cell): Cell => { let [dx, dy] = [x - pivot[0], y - pivot[1]]; for (let i = 0; i < turn; i++) [dx, dy] = [-dy, dx]; return [to[0] + dx, to[1] + dy]; };
  const cells = group.map(go), taken = new Set(cells.map(key)), pockets = pocketsIn(board), own = new Set(group.map(key));
  if (!cells.every(inField)) return null;
  const pieces: Placed[] = board.pieces.filter(p => inGroup(group, p)).map(p => shifted(p, cellsOf(p).map(go), turn)), cloth: Cell[] = group.filter(c => pockets.has(key(c))).map(go);
  // Everything else stays, each thing with the pockets below it.
  const rest: Unit[] = board.pieces.filter(p => !inGroup(group, p)).map(piece => ({ piece, cells: cellsOf(piece), pocket: !isGear(piece) })), covered = new Set(rest.flatMap(u => u.cells).map(key));
  for (const k of pockets) if (!own.has(k) && !covered.has(k)) rest.push({ piece: null, cells: [cellOf(k)], pocket: true });
  const stays = rest.filter(u => free(u.cells, taken)), goes = rest.filter(u => !stays.includes(u)).sort((a, b) => b.cells.length - a.cells.length);
  if (goes.length && !aside) return null;
  for (const u of stays) u.cells.forEach(c => taken.add(key(c)));
  // First to where the group came from, so that two of the same size change places.
  const back: Cell = [pivot[0] - to[0], pivot[1] - to[1]], ways = Array.from({ length: (FIELD * 2) ** 2 }, (_, i): Cell => [i % (FIELD * 2) - FIELD, Math.floor(i / (FIELD * 2)) - FIELD]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  for (const u of goes) {
    const way = [back, ...ways].find(([dx, dy]) => free(u.cells.map(([x, y]): Cell => [x + dx, y + dy]), taken));
    if (!way) return null;
    u.cells = u.cells.map(([x, y]): Cell => [x + way[0], y + way[1]]);
    u.cells.forEach(c => taken.add(key(c)));
  }
  for (const u of rest) { if (u.pocket) cloth.push(...u.cells); if (u.piece) pieces.push(shifted(u.piece, u.cells, 0)); }
  const small = coveredBy(PATCH, board.patch).map(c => (own.has(key(c)) ? go(c) : c)), sewing = sewn(cloth, small);
  return sewing && { board: { ...sewing, pieces }, cells };
}
/** How far a group slips by itself to a place where it fits, in squares. */
const SLIPS = 1.5;
/** Moves a group: exactly there if it fits, or else very close by, or else what is in the way makes room. A group that would hang over the edge stays at the edge. */
export function placeGroup(board: Board, group: readonly Cell[], pivot: Cell, to: Cell, turn: number): { board: Board; cells: Cell[]; pivot: Cell } | null {
  const spots = Array.from({ length: (FIELD * 2) ** 2 }, (_, i): Cell => [to[0] + i % (FIELD * 2) - FIELD, to[1] + Math.floor(i / (FIELD * 2)) - FIELD]).map(at => ({ at, far: Math.hypot(at[0] - to[0], at[1] - to[1]) })).sort((a, b) => a.far - b.far);
  for (const aside of [false, true]) for (const { at, far } of spots) {
    if (!aside && far > SLIPS) break;
    const found = moved(board, group, pivot, at, turn, aside);
    if (found) return { ...found, pivot: at };
  }
  return null;
}
/** Where the handle of a cloth goes: on an outer corner with nothing beside it if there is one, and best at the upper left. */
export function handleOf(board: Board, cloth: readonly Cell[]): [x: number, y: number] {
  const own = new Set(cloth.map(key)), used = usedIn(board), corners = cloth.flatMap(([x, y]) => ([[-1, -1], [-1, 1], [1, 1], [1, -1]] as const).flatMap(([dx, dy], i) => {
    const beside: Cell[] = [[x + dx, y], [x, y + dy]], all: Cell[] = [...beside, [x + dx, y + dy]];
    return beside.some(c => inField(c) && own.has(key(c))) ? [] : [{ at: [x + (dx > 0 ? 1 : 0), y + (dy > 0 ? 1 : 0)] as [number, number], cost: all.filter(c => inField(c) && used.has(key(c))).length * 20 + i * 2 + (x + y) / 10 }];
  }));
  return corners.sort((a, b) => a.cost - b.cost)[0]!.at;
}
