// The patchwork board: how its pieces look, where they may lie, and what they do for each other. It is a page of the bag in worlds with gear.
// Nothing here changes anything, so the browser and the server always agree. features/patchwork.ts keeps everyone's board, and features/build.ts
// turns what lies on it into numbers for the fight.
import { isItemId, itemInfo, takesBoth, WEAR_SLOTS, type ItemId, type Items, type WearSlot, type Worn } from './items';

/** The field is this many squares wide and tall. */
export const FIELD = 7;
/** Ways, clockwise: right, down, left, up. */
export const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
export type Cell = readonly [x: number, y: number];
/** An arrow: from which of the piece's squares, and which way, before the piece is turned. */
export type Arrow = readonly [cell: number, way: number];
/** What a charm changes. 0.2 is 20% more. */
export interface Change { stronger?: number; quicker?: number; bigger?: number; grudge?: number; twice?: true; mends?: true }
/** What a charm sees around it. empty: free pockets beside it. charms, bugs: how many others touch it. element: whether what it points at has one. */
export interface Around { empty: number; charms: number; bugs: number; element: boolean }

export interface PieceInfo {
  /** Its squares, before it is turned. */
  cells: readonly Cell[];
  arrows: readonly Arrow[];
  /** Lies on the field itself and never in a pocket. */
  free?: true;
  /** For what people wear: how many arrows can work on it. */
  links?: number;
  /** What it does for whatever its arrow touches. */
  change?: (around: Around) => Change;
  /** More health while it is on the board. */
  health?: number;
  /** More or less grudge from everything this person does. */
  grudge?: number;
  /** Can be turned over, and then builds less grudge instead of more. */
  over?: true;
  bug?: true;
  charm?: true;
  /** How many more links it gives. */
  room?: number;
  copies?: true;
  /** Passes on whatever points at it. in: only at this one of its squares. */
  passes?: { in?: number };
  /** The Buckle. */
  joins?: true;
  /** How many of it one board takes, where that isn't the usual number. */
  most?: number;
  /** Only while a draft of other rules is tried, see BETWEEN: what it does between the piece behind it and the piece in front. */
  sewn?: Sewn;
}
/** pull: the piece in front gains `change`, and the piece behind pays. free: what the front gains with nothing behind. Null for nothing.
 * moment: whenever the piece behind does its thing, the one in front gets something once. */
export type Sewn = { pull: Change; free: Change | null } | { moment: 'stronger' | 'sooner' | 'mends' } | { touching: number };
const R = 0, D = 1, L = 2, U = 3;
const one: readonly Cell[] = [[0, 0]], two: readonly Cell[] = [[0, 0], [1, 0]], three: readonly Cell[] = [[0, 0], [0, 1], [0, 2]], four: readonly Cell[] = [[0, 0], [1, 0], [0, 1], [1, 1]], both: readonly Cell[] = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 2]];
const wear = (cells: readonly Cell[], links: number, arrows: readonly Arrow[] = []): PieceInfo => ({ cells, arrows, links, free: true });
const charm = (cells: readonly Cell[], arrows: readonly Arrow[], change: PieceInfo['change'], more: Partial<PieceInfo> = {}): PieceInfo => ({ cells, arrows, change: change!, charm: true, ...more });
const heart = (health: number): PieceInfo => ({ cells: one, arrows: [], health });

/** Everything that can lie on the board. When a number changes here, change it in client/ui/tips.ts too. */
export const PIECES: { readonly [I in ItemId]?: PieceInfo } = {
  // It takes as many squares as a main hand and an off-hand together, and as many arrows.
  greatsword: wear(both, 6), frostfang: wear(both, 6),
  thorn_sword: wear(three, 3), moonsliver: wear(three, 3), ramhorn_bow: wear(three, 3), cloud_staff: wear(three, 3), edelweiss_spear: wear(three, 3), bloom_staff: wear(three, 3), harvest_sickle: wear([[0, 0], [1, 0], [0, 1]], 3), acorn_maul: wear(four, 4), bellringer: wear(four, 4),
  acorn_shield: wear(two, 2), glow_lantern: wear(two, 3), pincushion: wear(two, 3), swallowtail: wear(two, 3), fiddlehead: wear(two, 3), willow_bow: wear(three, 3), spool_quiver: wear(two, 3),
  leather_boots: wear(two, 2), clover_boots: wear(two, 2),
  fire_pendant: wear(one, 3, [[0, R]]), lightning_pendant: wear(one, 3, [[0, R], [0, L]]), life_pendant: wear(one, 3, [[0, R], [0, U]]),

  buckle: { cells: one, arrows: [[0, L], [0, R]], joins: true, free: true },
  forked_twig: { cells: [[0, 0], [1, 0], [2, 0], [1, 1]], arrows: [[0, L], [2, R]], passes: { in: 3 } },
  root_knot: { cells: one, arrows: [[0, R]], room: 2 },
  raindrop: { cells: one, arrows: [[0, R]], copies: true },
  twine: { cells: two, arrows: [[1, R]], passes: {} },

  bramble_thorn: charm(one, [[0, R]], () => ({ stronger: 0.2 })),
  quick_feather: charm(one, [[0, R]], () => ({ quicker: 0.2 })),
  puffcap: charm(two, [[0, D], [1, R]], () => ({ bigger: 0.3 })),
  twin_cherry: charm([[0, 0], [1, 0], [1, 1]], [[2, R]], () => ({ twice: true })),
  grumpy_stone: charm(two, [[0, L]], () => ({ stronger: 0.45, quicker: -0.2 })),
  magpie_nest: charm([[0, 0], [1, 0], [0, 1], [1, 1]], [[3, R]], ({ charms }) => ({ stronger: 0.07 * charms, bigger: 0.07 * charms })),
  ladybird: charm(one, [[0, R], [0, L]], () => ({ stronger: 0.1 }), { bug: true }),
  shy_snail: charm(one, [[0, R]], ({ empty }) => ({ stronger: 0.1 * empty }), { bug: true }),
  queen_bee: charm(two, [[1, R]], ({ bugs }) => ({ quicker: 0.12 * bugs }), { bug: true }),
  firefly: charm(one, [[0, R]], ({ element }) => ({ stronger: element ? 0.3 : 0 }), { bug: true }),
  balm_leaf: charm(one, [[0, R]], () => ({ mends: true })),
  acorn_rattle: charm(one, [[0, R]], () => ({ grudge: 0.2 }), { over: true }),
  bluebell: charm(one, [], undefined, { grudge: 0.2, over: true }),
  cloth_heart: heart(20), quilted_heart: heart(40), gem_heart: heart(60),
};
export const pieceOf = (item: ItemId): PieceInfo | null => PIECES[item] ?? null;
/** One of each, except for hearts. */
export const mostOf = (item: ItemId) => PIECES[item]?.most ?? (PIECES[item]?.health ? Infinity : 1);
/** A draft of other rules for patches, which between.ts turns on in a page made for trying. Everywhere else `on` stays false, and nothing changes. version: goes up with each change of the rules. */
export const BETWEEN = { on: false, version: 0 };
/** What the piece behind a patch pays: a main hand this much of its strength, and anything else waits this many times as long. */
export const PRICE = { stronger: -0.25, wait: 1.5 } as const;
/** How many pockets it takes. */
export const roomOf = (item: ItemId) => { const piece = PIECES[item]; return !piece || piece.free ? 0 : piece.cells.length; };
export const wornIn = (item: ItemId): WearSlot | null => itemInfo(item).wear ?? null;

export interface Spot { x: number; y: number; /** Quarter turns, clockwise. */ turn: number }
export interface Placed extends Spot { item: ItemId; /** Turned over. */ over?: true }
/** patch: the Small Patch with its two pockets. spaces: the single pockets that levels gave, and that have been put somewhere. */
export interface Board { patch: Spot; spaces: Cell[]; pieces: Placed[] }
export const PATCH = two;
/** Two from the start, and one for each level after the first. */
export const MOST_POCKETS = 11;
/** The Small Patch is somebody's from the start. Its pockets touch the main hand, the off-hand and the boots in their HOMES, so the first patch in one works at once. */
export const NEW_BOARD: Board = { patch: { x: 3, y: 2, turn: 0 }, spaces: [], pieces: [] };
/** Where something goes when it is put on by itself. */
const HOMES: Record<WearSlot, Spot> = { weapon: { x: 2, y: 1, turn: 0 }, offhand: { x: 3, y: 1, turn: 0 }, pendant: { x: 1, y: 2, turn: 0 }, boots: { x: 5, y: 2, turn: 0 } };

export const keyOf = (x: number, y: number) => y * FIELD + x;
const inField = ([x, y]: Cell) => x >= 0 && y >= 0 && x < FIELD && y < FIELD;
function turned(cells: readonly Cell[], turn: number): Cell[] {
  let now = [...cells];
  for (let i = 0; i < turn; i++) now = now.map(([x, y]) => [-y, x] as const);
  const left = Math.min(...now.map(c => c[0])), top = Math.min(...now.map(c => c[1]));
  return now.map(([x, y]) => [x - left, y - top] as const);
}
/** The squares that these cover, in the order of `cells`. */
export const coveredBy = (cells: readonly Cell[], { x, y, turn }: Spot): Cell[] => turned(cells, turn).map(c => [c[0] + x, c[1] + y] as const);
export const cellsOf = (placed: Placed): Cell[] => coveredBy(PIECES[placed.item]!.cells, placed);
/** Every pocket on the field. */
export const pocketsIn = (board: Board): Set<number> => new Set([...coveredBy(PATCH, board.patch), ...board.spaces].map(c => keyOf(...c)));

/** Whether a piece may lie there. The board must not have it anywhere else. */
export function fits(board: Board, placed: Placed): boolean {
  const cells = cellsOf(placed), pockets = pocketsIn(board), taken = new Set(board.pieces.flatMap(cellsOf).map(c => keyOf(...c))), { free } = PIECES[placed.item]!;
  return cells.every(c => inField(c) && !taken.has(keyOf(...c)) && pockets.has(keyOf(...c)) !== !!free);
}
/** Whether pockets may lie on these squares: not on others, and not under what people wear. */
export function pocketsFit(board: Board, cells: readonly Cell[], others: ReadonlySet<number>): boolean {
  const under = new Set(board.pieces.filter(p => PIECES[p.item]!.free).flatMap(cellsOf).map(c => keyOf(...c)));
  return cells.every(c => inField(c) && !others.has(keyOf(...c)) && !under.has(keyOf(...c)));
}
/** The free spot closest to this one, in any turn, but as it is if that works. */
export function nearest(board: Board, placed: Placed): Placed | null {
  let best: Placed | null = null, least = Infinity;
  for (let turn = 0; turn < 4; turn++) for (let y = 0; y < FIELD; y++) for (let x = 0; x < FIELD; x++) {
    const far = Math.hypot(x - placed.x, y - placed.y) + (turn === placed.turn ? 0 : 0.5), there = { ...placed, x, y, turn };
    if (far < least && fits(board, there)) { best = there; least = far; }
  }
  return best;
}

/**
 * The board as it can be: only what the person has, everything they wear, no more pockets than they earned, and nothing on top of anything else.
 * What doesn't fit goes back in the bag.
 */
export function settle(board: Board, bag: Readonly<Items>, worn: Worn, pockets: number): Board {
  const now: Board = { patch: board.patch, spaces: [], pieces: [] };
  const wears = board.pieces.filter(p => wornIn(p.item));
  const lay = (placed: Placed) => { if (fits(now, placed)) now.pieces.push(placed); };
  // What people wear comes first. Another piece in the same slot takes the place of the one before.
  const homeless: Placed[] = [];
  for (const slot of WEAR_SLOTS) {
    const item = worn[slot];
    if (!item || !PIECES[item]) continue;
    const old = wears.find(p => wornIn(p.item) === slot), placed = { ...(old ?? HOMES[slot]), item };
    if (old && fits(now, placed)) now.pieces.push(placed); else homeless.push(placed);
  }
  if (!pocketsFit(now, coveredBy(PATCH, now.patch), new Set())) now.patch = NEW_BOARD.patch;
  for (const space of board.spaces) if (now.spaces.length < pockets - PATCH.length && pocketsFit(now, [space], pocketsIn(now))) now.spaces.push(space);
  const left: Items = { ...bag };
  for (const placed of board.pieces) {
    if (wornIn(placed.item) || !left[placed.item] || !PIECES[placed.item]) continue;
    if (now.pieces.filter(p => p.item === placed.item).length >= mostOf(placed.item)) continue;
    const before = now.pieces.length;
    lay(placed);
    if (now.pieces.length > before) left[placed.item]!--;
  }
  // Something new looks for room last, so that it moves nothing that lies well.
  for (const placed of homeless) { const there = nearest(now, placed); if (there) now.pieces.push(there); }
  return now;
}

// ---- what the arrows do ----

/** Whatever people sew on: a charm, a connector or a heart, and not what they wear. */
export const isPatch = (item: ItemId): boolean => !!pieceOf(item) && !wornIn(item);

/** on: it works. full: what it points at takes no more, or the Twine or Forked Twig carries something else already. off: it touches nothing it could help. */
export type ArrowState = 'on' | 'full' | 'off';
export interface Shown { /** Its place in board.pieces. */ from: number; x: number; y: number; way: number; state: ArrowState; /** Carries the pendant's element. */ element: boolean; /** The worn piece that it points at in the end, by its place in board.pieces, also where it does nothing for it. */ to: number | null; /** The end behind a patch, see BETWEEN. */ back?: 'pays' | 'sets' }
/** What one patch, or the pendant, does for the piece it is attached to. does: whose work it does, which for a Raindrop is that of the charm it copies. */
export interface Added { from: number; does: ItemId; change?: Change; room?: number; element?: true; joins?: WearSlot; /** See BETWEEN: this piece pays for that slot, sets something off in it, or has it set off by it. */ pays?: WearSlot; sets?: WearSlot; setBy?: WearSlot }
/** While it is tried: when the piece in `back` does its thing, the one in `front` gets `gives`. */
export interface Moment { from: number; item: ItemId; gives: 'stronger' | 'sooner' | 'mends'; back: WearSlot; front: WearSlot }
export interface Core { placed: number; item: ItemId; links: number; used: number; element: boolean; stronger: number; quicker: number; bigger: number; grudge: number; twice: boolean; mends: boolean; added: Added[] }
export interface Working { cores: { readonly [S in WearSlot]?: Core }; arrows: Shown[]; health: number; grudge: number; buckled: readonly [WearSlot, WearSlot] | null; moments: readonly Moment[] }

interface Reach { from: number; nth: number; x: number; y: number; way: number; to: number | null; via: number[] }

/** Whether a charm does anything for this piece. If not, it isn't attached. Leather Boots only dash: without a pendant they have no damage, no healing and no reach. */
function helps({ item, element }: Core, { stronger = 0, quicker = 0, bigger = 0, grudge = 0, twice, mends }: Change): boolean {
  return quicker > 0 || !!twice || !!mends || ((item !== 'leather_boots' || element) && (stronger > 0 || bigger > 0 || grudge !== 0));
}
/** Everything that the pieces on a board do for each other. */
export function work(board: Board): Working {
  const { pieces } = board, infos = pieces.map(p => PIECES[p.item]!), cells = pieces.map(cellsOf), pockets = pocketsIn(board), owner = new Map<number, number>();
  cells.forEach((all, id) => { for (const c of all) owner.set(keyOf(...c), id); });
  const pointsAt = (id: number, [cell, way]: Arrow) => {
    const w = (way + pieces[id]!.turn) % 4, [x, y] = cells[id]![cell]!, next: Cell = [x + WAYS[w]![0], y + WAYS[w]![1]];
    return { x, y, way: w, next, to: inField(next) ? owner.get(keyOf(...next)) ?? null : null };
  };
  /** Which piece's work it does: its own, or for a Raindrop that of the charm behind it. */
  const does = (id: number, seen: number[] = []): number | null => {
    if (!infos[id]!.copies) return id;
    const behind = pointsAt(id, [0, L]).to;
    if (behind === null || seen.includes(behind)) return null;
    const { charm: isCharm, room, copies } = infos[behind]!;
    return isCharm || room || copies ? does(behind, [...seen, id]) : null;
  };
  /** Follows an arrow through Twine and the Forked Twig, to everything it reaches in the end. */
  const follow = ({ x, y, way, next, to }: ReturnType<typeof pointsAt>, from: number, nth: number, via: number[] = []): Reach[] => {
    const end = (at: number | null): Reach[] => [{ from, nth, x, y, way, to: at, via }];
    const passes = to === null ? undefined : infos[to]!.passes;
    if (to === null || !passes) return end(to !== null && infos[to]!.links ? to : null);
    if (via.includes(to) || to === from) return end(null);
    if (passes.in !== undefined && keyOf(...next) !== keyOf(...cells[to]![passes.in]!)) return end(null);
    return infos[to]!.arrows.flatMap(a => follow(pointsAt(to, a), from, nth, [...via, to]).map(r => ({ ...r, x, y, way })));
  };
  const reaches = (ids: number[], arrows = (id: number) => infos[id]!.arrows) =>
    ids.flatMap(id => arrows(id).flatMap((a, nth) => follow(pointsAt(id, a), id, nth))).sort((a, b) => a.y - b.y || a.x - b.x || a.way - b.way);

  const cores = new Map<number, Core>(), shown = new Map<string, Shown>(), carries = new Map<number, string>(), fed = new Set<string>();
  pieces.forEach(({ item }, id) => { const { links } = infos[id]!; if (links) cores.set(id, { placed: id, item, links, used: 0, element: false, stronger: 1, quicker: 1, bigger: 1, grudge: 1, twice: false, mends: false, added: [] }); });
  const show = (r: Reach, state: ArrowState, element: boolean) => {
    const key = `${r.from}:${r.nth}`, old = shown.get(key), better = old && (old.state === 'on' || (old.state === 'full' && state === 'off'));
    if (!better) shown.set(key, { from: r.from, x: r.x, y: r.y, way: r.way, state, element, to: r.to !== null && r.to !== r.from && cores.has(r.to) ? r.to : null });
  };
  /** Lets arrows work one after another. links: whether each needs one. then: returns false if it can do nothing there. */
  const run = (list: Reach[], links: boolean, element: boolean, then: (core: Core, from: number) => boolean) => {
    for (const r of list) {
      const core = r.to === null || r.to === r.from ? undefined : cores.get(r.to), arrow = `${r.from}:${r.nth}`;
      if (!core) { show(r, 'off', element); continue; }
      if (r.via.some(v => carries.has(v) && carries.get(v) !== arrow) || (links && core.used >= core.links)) { show(r, 'full', element); continue; }
      if (!then(core, r.from)) { show(r, 'off', element); continue; }
      if (links) core.used++;
      show(r, 'on', element);
      for (const v of r.via) { carries.set(v, arrow); if (element) fed.add(String(v)); }
      r.via.forEach((v, i) => { const next = r.via[i + 1] ?? r.to!; infos[v]!.arrows.forEach((a, nth) => { const p = pointsAt(v, a); if (p.to === next) show({ from: v, nth, x: p.x, y: p.y, way: p.way, to: next, via: [] }, 'on', element); }); });
    }
  };

  const all = pieces.map((_, id) => id), pendant = all.find(id => wornIn(pieces[id]!.item) === 'pendant') ?? null;
  const helpers = all.filter(id => !infos[id]!.sewn && (infos[id]!.charm || infos[id]!.room || infos[id]!.copies)), knots = helpers.filter(id => { const d = does(id); return d !== null && infos[d]!.room; });
  // Root Knots first, since they make room. Then the pendant's element, the Buckle, and the charms from top to bottom.
  let around = false;
  run(reaches(knots), false, false, (core, from) => { const room = infos[does(from)!]!.room!; core.links += room; core.added.push({ from, does: pieces[does(from)!]!.item, room }); if (core.placed === pendant) around = true; return true; });
  if (pendant !== null) {
    cores.get(pendant)!.element = true;
    run(reaches([pendant], id => (around ? [[0, R], [0, D], [0, L], [0, U]] : infos[id]!.arrows)), true, true, (core, from) => { if (core.element) return false; core.added.push({ from, does: pieces[from]!.item, element: true }); return core.element = true; });
  }
  let buckled: Working['buckled'] = null;
  for (const id of all.filter(i => infos[i]!.joins)) {
    const ends = infos[id]!.arrows.map(a => pointsAt(id, a)), two = ends.map(e => (e.to !== null && e.to !== pendant ? cores.get(e.to) : undefined)), [a, b] = two;
    const ok = !!a && !!b && a !== b, room = ok && a.used < a.links && b.used < b.links;
    if (room) { a.used++; b.used++; const slots = WEAR_SLOTS.filter(s => s === wornIn(a.item) || s === wornIn(b.item)); buckled = [slots[0]!, slots[1]!]; for (const [one, other] of [[a, b], [b, a]] as const) one.added.push({ from: id, does: 'buckle', joins: wornIn(other.item)! }); }
    ends.forEach((e, nth) => show({ from: id, nth, x: e.x, y: e.y, way: e.way, to: e.to, via: [] }, room ? 'on' : ok ? 'full' : 'off', false));
  }
  const beside = (id: number) => {
    const mine = new Set(cells[id]!.map(c => keyOf(...c))), next = new Set<number>();
    for (const [x, y] of cells[id]!) for (const [dx, dy] of WAYS) if (inField([x + dx, y + dy]) && !mine.has(keyOf(x + dx, y + dy))) next.add(keyOf(x + dx, y + dy));
    const touching = [...new Set([...next].flatMap(k => owner.get(k) ?? []))].map(o => infos[o]!);
    // Whatever takes pockets and isn't a heart is a charm or a connector.
    return { empty: [...next].filter(k => pockets.has(k) && !owner.has(k)).length, charms: touching.filter(i => i.joins || (!i.free && !i.health)).length, bugs: touching.filter(i => i.bug).length };
  };
  run(reaches(helpers.filter(id => !knots.includes(id))), true, false, (core, from) => {
    const by = does(from), change = by === null ? undefined : infos[by]!.change?.({ ...beside(from), element: core.element });
    if (!change || !helps(core, change)) return false;
    core.stronger += change.stronger ?? 0; core.quicker += change.quicker ?? 0; core.bigger += change.bigger ?? 0;
    core.grudge += (change.grudge ?? 0) * (pieces[by!]!.over ? -1 : 1);
    core.twice ||= !!change.twice; core.mends ||= !!change.mends;
    core.added.push({ from, does: pieces[by!]!.item, change: { ...change, ...(change.grudge && { grudge: change.grudge * (pieces[by!]!.over ? -1 : 1) }) } });
    return true;
  });
  const moments: Moment[] = [], touched = new Map<number, number>();
  if (BETWEEN.on) {
    const paid = new Set<number>(), slotOf = (id: number) => wornIn(pieces[id]!.item)!;
    for (const id of all.filter(i => infos[i]!.sewn).sort((a, b) => cells[a]![0]![1] - cells[b]![0]![1] || cells[a]![0]![0] - cells[b]![0]![0])) {
      const sewn = infos[id]!.sewn!, does = pieces[id]!.item, ahead = pointsAt(id, [infos[id]!.cells.length - 1, R]), behind = pointsAt(id, [0, L]);
      const reach = (p: typeof ahead, nth: number): Reach => ({ from: id, nth, x: p.x, y: p.y, way: p.way, to: p.to, via: [] }), core = (at: number | null) => (at === null ? undefined : cores.get(at));
      if ('touching' in sewn) { touched.set(id, new Set(WAYS.map((_, w) => pointsAt(id, [0, w]).to).filter(to => core(to))).size * sewn.touching); continue; }
      const front = core(ahead.to), back = behind.to === ahead.to ? undefined : core(behind.to), change = 'pull' in sewn ? back ? sewn.pull : sewn.free : null;
      const canPay = !back || !('pull' in sewn) || !paid.has(back.placed), works = front && canPay && ('pull' in sewn ? change && helps(front, change) : back && helps(front, sewn.moment === 'stronger' ? { stronger: 1 } : sewn.moment === 'sooner' ? (slotOf(front.placed) === 'weapon' ? {} : { quicker: 1 }) : { mends: true }));
      const kind = 'pull' in sewn ? 'pays' : 'sets', end = (state: ArrowState) => { show(reach(ahead, 0), state, false); if (!('pull' in sewn) || back || !sewn.free) shown.set(`${id}:1`, { from: id, x: behind.x, y: behind.y, way: behind.way, state: back ? state : 'off', element: false, to: back?.placed ?? null, back: kind }); };
      if (!works) { end('off'); continue; }
      if (front.used >= front.links) { end('full'); continue; }
      front.used++; end('on');
      if (!('pull' in sewn)) {
        moments.push({ from: id, item: does, gives: sewn.moment, back: slotOf(back!.placed), front: slotOf(front.placed) });
        front.added.push({ from: id, does, setBy: slotOf(back!.placed) }); back!.added.push({ from: id, does, sets: slotOf(front.placed) });
        continue;
      }
      front.stronger += change!.stronger ?? 0; front.quicker *= 1 + (change!.quicker ?? 0); front.twice ||= !!change!.twice;
      front.added.push({ from: id, does, change: change! });
      if (!back) continue;
      paid.add(back.placed);
      if (slotOf(back.placed) === 'weapon') back.stronger += PRICE.stronger; else back.quicker /= PRICE.wait;
      back.added.push({ from: id, does, pays: slotOf(front.placed) });
    }
  }
  for (const id of all) if (infos[id]!.passes) infos[id]!.arrows.forEach((a, nth) => { const p = pointsAt(id, a); if (!shown.has(`${id}:${nth}`)) show({ from: id, nth, x: p.x, y: p.y, way: p.way, to: null, via: [] }, 'off', false); });

  let health = 0, grudge = 1;
  for (const id of all) { const by = does(id); health += touched.get(id) ?? infos[id]!.health ?? 0; if (by !== null) grudge += (infos[by]!.grudge ?? 0) * (pieces[by]!.over ? -1 : 1); }
  const tidy = (n: number) => Math.round(n * 1000) / 1000, out: { [S in WearSlot]?: Core } = {};
  for (const core of cores.values()) out[wornIn(core.item)!] = { ...core, stronger: tidy(core.stronger), quicker: tidy(core.quicker), bigger: tidy(core.bigger), grudge: tidy(core.grudge) };
  return { cores: out, arrows: [...shown.values()], health, grudge: tidy(grudge), buckled, moments };
}

// ---- as a message and in the save ----

/** Short, because a message holds 1,024 characters at most: [item, x, y, turn], and 1 at the end of what is turned over. */
export type Packed = { patch: number[]; spaces: number[][]; pieces: (string | number)[][] };
export const pack = ({ patch, spaces, pieces }: Board): Packed => ({
  patch: [patch.x, patch.y, patch.turn], spaces: spaces.map(s => [...s]), pieces: pieces.map(p => [p.item, p.x, p.y, p.turn, ...(p.over ? [1] : [])]),
});
/** Reads what a browser or an older save says. Null if it isn't a board. Items that this version doesn't know are left out. */
export function unpack(value: unknown): Board | null {
  const { patch, spaces, pieces } = (value ?? {}) as Record<string, unknown>;
  const near = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < FIELD, turn = (n: unknown): n is number => near(n) && n < 4;
  if (!Array.isArray(patch) || !near(patch[0]) || !near(patch[1]) || !turn(patch[2]) || !Array.isArray(spaces) || !Array.isArray(pieces) || spaces.length + pieces.length > 2 * FIELD * FIELD) return null;
  const board: Board = { patch: { x: patch[0], y: patch[1], turn: patch[2] }, spaces: [], pieces: [] };
  for (const s of spaces as unknown[]) { if (!Array.isArray(s) || !near(s[0]) || !near(s[1])) return null; board.spaces.push([s[0], s[1]]); }
  for (const p of pieces as unknown[]) {
    if (!Array.isArray(p) || !near(p[1]) || !near(p[2]) || !turn(p[3])) return null;
    const item: unknown = p[0];
    if (isItemId(item) && PIECES[item]) board.pieces.push({ item, x: p[1], y: p[2], turn: p[3], ...(p[4] === 1 && PIECES[item].over && { over: true as const }) });
  }
  return board;
}
/** The four slots as this board fills them. */
export const wornOn = (board: Board): Worn => {
  const at = (slot: WearSlot) => board.pieces.findIndex(p => wornIn(p.item) === slot), worn = Object.fromEntries(WEAR_SLOTS.map(slot => [slot, board.pieces[at(slot)]?.item ?? null])) as Record<WearSlot, ItemId | null>;
  // Beside a weapon for both hands there is no off-hand. The one that was put there last stays.
  if (worn.offhand && takesBoth(worn.weapon)) worn[at('offhand') > at('weapon') ? 'weapon' : 'offhand'] = null;
  return worn;
};
export const sameBoard = (a: Board, b: Board) => JSON.stringify(pack(a)) === JSON.stringify(pack(b));
