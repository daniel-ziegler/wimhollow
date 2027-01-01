// Someone puts on another weapon, boots or pendant, and its shape is another one. Their patchwork stays as whole as it can:
// the new piece lies where the old one was, patches that still work stay where they are, and only those in the way or cut off move, as little as possible.
// It looks at the most likely places for the new piece, mends the board around each, and takes the one that keeps the most.
import { type ItemId, WEAR_SLOTS, type WearSlot, type Worn } from './items';
import { SPOTS, spotsIn, withSpots, type SpotsOn } from './patch-spots';
import { cellsOf, edgeOf, FIELD, inField, keyOf, pieceOf, pocketsIn, sameBoard, spotsAt, WAYS, work, wornIn, type Board, type Cell, type Placed } from './patchwork';

/** How many places for the new piece are tried to the end, and how many for each patch that has to move. More keeps hardly more, but takes longer. */
const TRIES = { gear: 6, patch: 10, /** With spots it matters much more how the new piece is turned. */ spotted: 14 };
/** What is worth how much. A patch that moves costs less than anything that stops working. */
const WORTH = { helps: 10, sets: 5, near: 4, off: 10, gone: 15, extra: 0.5, moved: 1, far: 0.3, turned: 0.3 };

const cellAt = (k: number): Cell => [k % FIELD, Math.floor(k / FIELD)];
const keys = (p: Placed) => cellsOf(p).map(c => keyOf(...c));
const isFree = (p: Placed) => !!pieceOf(p.item)!.free;
const middle = (p: Placed) => { const cells = cellsOf(p); return [0, 1].map(i => cells.reduce((n, c) => n + c[i]!, 0) / cells.length) as [number, number]; };
const apart = (a: Placed, b: Placed) => { const [ax, ay] = middle(a), [bx, by] = middle(b); return Math.hypot(ax - bx, ay - by); };

/** A board while it is mended. Each piece keeps its number, and is null while it has no place. The pockets are those below patches and the empty ones. */
interface State { spots: (Placed | null)[]; empty: Set<number>; /** Empty pockets that need a new place. */ owed: number }
function boardOf({ spots, empty }: State, was: Board): Board {
  const pieces = spots.filter(p => p !== null), pockets = new Set([...pieces.filter(p => !isFree(p)).flatMap(keys), ...empty]), old = was.spaces.filter(c => pockets.has(keyOf(...c))), kept = new Set(old.map(c => keyOf(...c)));
  return { spaces: [...old, ...[...pockets].filter(k => !kept.has(k)).map(cellAt)], pieces };
}
/** Everything that works on a board, by the numbers that its pieces have in `ids`, and which do nothing for want of energy or because something stops them. */
function doing(board: Board, ids: readonly number[]): { on: Map<string, number>; off: number[] } {
  const { arrows, areas, chains, shines, currents, off } = work(board), on = new Map<string, number>(), to = (i: number) => wornIn(board.pieces[i]!.item) ?? ids[i]!;
  for (const a of arrows) if (a.state === 'on' && a.back !== 'pays') on.set(`${ids[a.from]}>${a.way < 0 ? '' : a.to === null ? '' : to(a.to)}`, a.back ? WORTH.sets : WORTH.helps);
  for (const a of areas) for (const f of a.feels) on.set(`${ids[a.from]}~${to(f)}`, WORTH.near);
  for (const c of chains) on.set(`${ids[c.from]}!`, WORTH.near);
  for (const s of shines) on.set(`${ids[s.from]}*${to(s.to)}`, WORTH.near);
  for (const c of currents) if (c.gear) for (const by of c.by) on.set(`${ids[by]}+${to(c.to)}`, WORTH.helps);
  return { on, off: [...off.keys()].map(i => ids[i]!) };
}

/** The patches that did something on the first board and still lie on the second, where they do nothing. */
export function loosened(before: Board, after: Board): ItemId[] {
  const count = (b: Board, working: boolean) => { const on = new Set([...doing(b, b.pieces.map((_, i) => i)).on.keys()].map(k => parseInt(k))), many = new Map<ItemId, number>(); b.pieces.forEach((p, i) => { if (!wornIn(p.item) && (!working || on.has(i))) many.set(p.item, (many.get(p.item) ?? 0) + 1); }); return many; };
  const was = count(before, true), now = count(after, true), lie = count(after, false);
  return [...was].flatMap(([item, many]) => ((now.get(item) ?? 0) < Math.min(many, lie.get(item) ?? 0) ? [item] : []));
}

/** The board with `item` in this slot, in place of what is there now. Patches that find no place are left out. */
export function refit(board: Board, slot: WearSlot, item: ItemId, from?: { /** The board as it was when everything worked, and by which rule (patch-spots.ts). */ was: SpotsOn }): Board {
  const g = board.pieces.findIndex(p => wornIn(p.item) === slot), old = board.pieces[g];
  if (!old || old.item === item && !from) return board;
  const same = { ...board, pieces: board.pieces.map((p, i) => (i === g ? { ...old, item } : p)) }, before = new Set(keys(old));
  // Most swords have the same shape, and nothing has to move.
  if (!from && String(spotsIn(old.item, !!old.rose)) === String(spotsIn(item, !!old.rose)) && keys({ ...old, item }).sort().join() === [...before].sort().join()) return same;
  const all = board.pieces.map((_, i) => i), was = withSpots(from?.was ?? SPOTS.on, () => doing(board, all)), wasOff = new Set(was.off), others = new Set(board.pieces.flatMap((p, i) => (i !== g && wornIn(p.item) ? keys(p) : [])));
  const pocketsWas = pocketsIn(board), under = new Set(board.pieces.flatMap(p => (isFree(p) ? [] : keys(p)))), emptyWas = [...pocketsWas].filter(k => !under.has(k));
  /** Where each arrow of a piece goes to, one square on. */
  const reaches = (p: Placed) => { const cells = cellsOf(p); return pieceOf(p.item)!.arrows.map(([cell, way]): number => { const [x, y] = cells[cell]!, [dx, dy] = WAYS[(way + p.turn) % 4]!, c: Cell = [x + dx, y + dy]; return inField(c) ? keyOf(...c) : -1; }); };
  /** Which arrows of a patch get into the gear at this place. With spots, only those that cross one. */
  const into = (at: Placed, own: ReadonlySet<number>) => {
    const spots = spotsAt(at), edges = spots && new Set(spots.map(s => s.edge));
    return (p: Placed, nth: number): boolean => { const k = reaches(p)[nth]!; if (!own.has(k)) return false; if (!edges) return true; const [cell, way] = pieceOf(p.item)!.arrows[nth]!, [x, y] = cellsOf(p)[cell]!; return edges.has(edgeOf(x, y, (way + p.turn) % 4)); };
  };
  const touched = board.pieces.map((p, i) => (i !== g && was.on.has(`${i}>${slot}`) ? reaches(p).flatMap((k, nth) => (before.has(k) ? [nth] : [])) : []));
  /** Element patches that lay beside the old piece and gave it their element. They have no arrow: they only have to touch it. */
  const beside = (p: Placed, own: ReadonlySet<number>) => cellsOf(p).some(([x, y]) => WAYS.some(([dx, dy]) => inField([x + dx, y + dy]) && own.has(keyOf(x + dx, y + dy)))), leans = board.pieces.map((p, i) => i !== g && was.on.has(`${i}+${slot}`) && beside(p, before));
  /** What hangs on a patch and moves along with it: whatever points at it. */
  const hangs = (i: number): number[] => { const found = [i]; for (const at of found) { const own = new Set(keys(board.pieces[at]!)); board.pieces.forEach((p, j) => { if (!isFree(p) && !found.includes(j) && !touched[j]!.length && reaches(p).some(k => own.has(k))) found.push(j); }); } return found; };

  const value = (state: State): number => {
    const now = boardOf(state, board);
    const ids = all.filter(i => state.spots[i]), { on, off } = doing(now, ids);
    let much = 0;
    for (const [what, worth] of was.on) if (on.has(what)) much += worth;
    for (const what of on.keys()) if (!was.on.has(what)) much += WORTH.extra;
    much -= off.filter(i => !wasOff.has(i)).length * WORTH.off;
    state.spots.forEach((p, i) => { const from = board.pieces[i]!; if (!p) much -= WORTH.gone; else if (p.x !== from.x || p.y !== from.y || p.turn !== from.turn) much -= (i === g ? 0 : WORTH.moved) + apart(from, p) * WORTH.far + (p.turn !== from.turn ? WORTH.turned : 0); });
    return much;
  };
  /** Lifts these from the board, each with the pockets below it. */
  const lifted = (state: State, group: readonly number[]): State => ({ ...state, spots: state.spots.map((p, i) => (group.includes(i) ? null : p)) });
  /** Lays a group down as it lay before, with its first one there. Null if there is no room. */
  function laid(state: State, group: readonly number[], first: Placed): State | null {
    const from = board.pieces[group[0]!]!, turn = first.turn - from.turn + 4 & 3, spun = ([x, y]: Cell): Cell => { for (let t = 0; t < turn; t++) [x, y] = [-y, x]; return [x, y]; };
    const a = spun(cellsOf(from)[0]!), b = cellsOf(first)[0]!, taken = new Set(state.spots.flatMap(p => (p ? keys(p) : []))), spots = [...state.spots], empty = new Set(state.empty);
    let { owed } = state;
    for (const i of group) {
      const p = board.pieces[i]!, cells = cellsOf(p).map(spun).map((c): Cell => [c[0] - a[0] + b[0], c[1] - a[1] + b[1]]);
      for (const c of cells) { const k = keyOf(...c); if (!inField(c) || taken.has(k)) return null; taken.add(k); if (empty.delete(k)) owed++; }
      spots[i] = { ...p, x: Math.min(...cells.map(c => c[0])), y: Math.min(...cells.map(c => c[1])), turn: p.turn + turn & 3 };
    }
    return { spots, empty, owed };
  }
  const everywhere = (p: Placed): Placed[] => { const list: { at: Placed; far: number }[] = []; for (let turn = 0; turn < 4; turn++) for (let y = 0; y < FIELD; y++) for (let x = 0; x < FIELD; x++) { const at = { ...p, x, y, turn }; if (cellsOf(at).every(inField)) list.push({ at, far: apart(p, at) + (turn === p.turn ? 0 : WORTH.turned) }); } return list.sort((a, b) => a.far - b.far).map(l => l.at); };
  const places = new Map<number, Placed[]>(), placesOf = (i: number) => places.get(i) ?? places.set(i, everywhere(board.pieces[i]!)).get(i)!;
  /** The best of the closest places for a group, or null if none does more than `least`. suits: a quick look at a place before it is worked out. */
  function moves(state: State, group: readonly number[], least: number, suits: (p: Placed) => boolean): { state: State; much: number } | null {
    const bare = lifted(state, group);
    let best: { state: State; much: number } | null = null, tried = 0;
    for (const at of placesOf(group[0]!)) {
      if (!suits(at)) continue;
      const next = laid(bare, group, at);
      if (!next) continue;
      const much = value(next);
      if (much > (best?.much ?? least)) best = { state: next, much };
      if (++tried >= TRIES.patch) break;
    }
    return best;
  }

  // First a rough look at every place for the new piece: how many patches it is in the way of or cuts off, and how far away it is.
  const spots = everywhere({ ...old, item }).flatMap(at => {
    const own = new Set(keys(at)), gets = into(at, own);
    if ([...own].some(k => others.has(k))) return [];
    const inWay = all.filter(i => i !== g && keys(board.pieces[i]!).some(k => own.has(k))), cut = all.filter(i => !inWay.includes(i) && (touched[i]!.length ? !touched[i]!.some(nth => gets(board.pieces[i]!, nth)) : leans[i] && !beside(board.pieces[i]!, own)));
    return [{ at, own, gets, inWay, cut, rough: inWay.length * 3 + cut.length * 2 + emptyWas.filter(k => own.has(k)).length * 0.5 + apart(old, at) + (at.turn === old.turn ? 0 : 0.3) }];
  }).sort((a, b) => a.rough - b.rough).slice(0, spotsIn(item, !!old.rose) ? TRIES.spotted : TRIES.gear);
  let best: Board | null = null, most = -Infinity;
  for (const { at, own, gets, inWay, cut } of spots) {
    let state: State = { spots: board.pieces.map((p, i) => (i === g ? at : inWay.includes(i) ? null : p)), empty: new Set(emptyWas.filter(k => !own.has(k))), owed: emptyWas.filter(k => own.has(k)).length }, much = value(state);
    const done = new Set<number>();
    for (const i of [...inWay, ...cut].sort((a, b) => touched[b]!.length - touched[a]!.length)) {
      if (done.has(i) && state.spots[i]) continue;
      const suits = (p: Placed) => (!leans[i] || beside(p, own)) && (!touched[i]!.length || touched[i]!.some(nth => gets(p, nth))), group = hangs(i).filter(j => !done.has(j));
      const found = (group.length > 1 ? moves(state, group, much, suits) : null) ?? moves(state, [i], much, suits) ?? (state.spots[i] ? null : moves(state, [i], -Infinity, () => true));
      if (found) { ({ state, much } = found); (group.length > 1 ? group : [i]).forEach(j => done.add(j)); }
    }
    // What still doesn't work, and the connectors that may help it.
    for (let round = 0; round < 2; round++) {
      const now = boardOf(state, board);
      const { on, off } = doing(now, all.filter(i => state.spots[i])), broken = [...new Set([...[...was.on.keys()].flatMap(k => (on.has(k) ? [] : [parseInt(k)])), ...off.filter(i => !wasOff.has(i))])].filter(i => i !== g);
      if (!broken.length) break;
      const start = much, near = new Set(broken.flatMap(i => (state.spots[i] ? cellsOf(state.spots[i]).flatMap(([x, y]) => WAYS.map(([dx, dy]) => keyOf(x + dx, y + dy))) : [])));
      for (const i of [...broken, ...(off.length ? all.filter(j => pieceOf(board.pieces[j]!.item)!.conducts && !broken.includes(j)) : [])]) {
        const connects = pieceOf(board.pieces[i]!.item)!.conducts, found = moves(state, [i], much, connects ? p => keys(p).some(k => near.has(k)) : p => (!leans[i] || beside(p, own)) && (!touched[i]!.length || touched[i]!.some(nth => gets(p, nth))));
        if (found) ({ state, much } = found);
      }
      if (much <= start) break;
    }
    if (much <= most) continue;
    // Empty pockets that something lies on now go beside the rest of the cloth.
    const taken = new Set([...state.spots.flatMap(p => (p ? keys(p) : [])), ...state.empty]), empty = new Set(state.empty), [mx, my] = middle(at);
    for (let n = state.owed; n > 0; n--) {
      const free = Array.from({ length: FIELD * FIELD }, (_, k) => k).filter(k => !taken.has(k)).map(k => { const [x, y] = cellAt(k); return { k, far: (pocketsWas.has(k) ? 0 : 1) + Math.hypot(x - mx, y - my) }; }).sort((a, b) => a.far - b.far)[0];
      if (free) { empty.add(free.k); taken.add(free.k); }
    }
    best = boardOf({ ...state, empty }, board); most = much;
  }
  return best ?? same;
}

/** Boards that came from one another by nothing but changing gear, The first one is as the person laid it, and the last one is the board as it is. */
export type Layouts = readonly Board[];
const MOST = 8;
const wornAs = (board: Board, worn: Worn) => WEAR_SLOTS.every(slot => (board.pieces.find(p => wornIn(p.item) === slot)?.item ?? null) === (worn[slot] && pieceOf(worn[slot]) ? worn[slot] : null));
/** Whether a board has just what someone wears. */
export const isFor = wornAs;
/** The board for other gear, and the layouts to remember. Whoever goes back to what they wore gets that board again exactly, as long as they changed nothing else since. */
export function regeared(board: Board, layouts: Layouts, worn: Worn): { board: Board; layouts: Layouts } {
  const known = layouts.length && sameBoard(layouts.at(-1)!, board) ? layouts : [board], old = known.find(b => wornAs(b, worn));
  // The first one is as the person laid it. Going on from there, nothing drifts away further with each change.
  const slots = WEAR_SLOTS.filter(slot => worn[slot] && pieceOf(worn[slot])), from = known.find(b => slots.every(slot => b.pieces.some(p => wornIn(p.item) === slot))) ?? board;
  const bare = { ...from, pieces: from.pieces.filter(p => { const slot = wornIn(p.item); return !slot || slots.includes(slot); }) };
  const next = old ?? slots.reduce((b, slot) => refit(b, slot, worn[slot]!), bare), others = known.slice(1).filter(b => !sameBoard(b, next));
  return { board: next, layouts: [known[0]!, ...others.slice(-(MOST - 2)), next] };
}
/** A board that was laid by the other rule, sewn again so that what worked still does: gear and patches move as little as they can, as when gear changes. */
export const resewn = (board: Board, was: SpotsOn): Board => WEAR_SLOTS.reduce((b, slot) => { const p = b.pieces.find(q => wornIn(q.item) === slot); return p && spotsIn(p.item, !!p.rose) ? refit(b, slot, p.item, { was }) : b; }, board);
