// The patchwork board: how its pieces look, where they may lie, and what they do for each other. It is a page of the bag in worlds with gear.
// Nothing here changes anything, so the browser and the server always agree. features/patchwork.ts keeps everyone's board, and features/build.ts
// turns what lies on it into numbers for the fight.
import { SHADOWS, type Bend } from './elementals';
import { SPIRIT } from './spirit';
import { energyIn, isItemId, takesBoth, wearOf, WEAR_SLOTS, type ItemId, type Items, type WearSlot, type Worn } from './items';

/** The field is this many squares wide and tall. */
export const FIELD = 7;
/** Ways, clockwise: right, down, left, up. */
export const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
export type Cell = readonly [x: number, y: number];
/** An arrow: from which of the piece's squares, and which way, before the piece is turned. */
export type Arrow = readonly [cell: number, way: number];
/** What a charm changes. 0.2 is 20% more. */
export interface Change { /** Multiplies everything good that the piece does, see EFFICACY in features/build.ts. */ efficacy?: number; stronger?: number; quicker?: number; bigger?: number; grudge?: number; twice?: true; mends?: true;
  /** Only for a main hand, see features/keen.ts: the part of its damage that it steals as life, its chance of a critical hit, and how much more it does to enemies who are almost beaten. */ steals?: number; crits?: number; finishes?: number;
  /** Also only for a main hand, see features/finale.ts: so many more blows at the end of its combo. grander: 1 for each of them, and more with Efficacy. */ finales?: number; grander?: number;
  /** The same, see features/ways.ts. opens: the first hit out of a dash is the last one of the combo. mirrors: this part of each blow also lands behind them. giant: how much bigger the weapon itself is. */ opens?: true; mirrors?: number; giant?: number }
/** What a charm sees around it. empty: free pockets beside it. charms: how many others touch it. */
export interface Around { empty: number; charms: number; /** How many of each tag are active, see TAGS. */ tags?: Readonly<Record<Tag, number>> }
/** Every element. What a thing has of them is in one place only: `elements` of its Core or Link here, and of its SlotBuild in features/build.ts. */
export const ELEMENT_IDS = ['fire', 'lightning', 'life', 'wind', 'shadow', 'radiance'] as const;
export type Element = (typeof ELEMENT_IDS)[number];
/** What a piece belongs to. For now these are the elements, and any other word can join them. */
export const TAG_IDS = ELEMENT_IDS;
export type Tag = (typeof TAG_IDS)[number];
/** With so many of one tag, everyone gets its bonuses, see BONUS. They add to each other. */
export const TAG_STEPS = [2, 4, 8] as const;
/** How the bonuses are in numbers. features/tags.ts does them, but for `quicker` and `steals`, which work() adds. Distances in tiles, times in milliseconds. */
export const BONUS = {
  fire: { burns: 0.1, bursts: { damage: 12, reach: 2.2 }, erupts: { part: 0.5, reach: 2 } },
  lightning: { quicker: 0.1, bolt: { hits: 4, damage: 12 }, storm: { every: 900, damage: 9, reach: 6 } },
  /** What these change about their element's stacks, see Bend in elementals.ts. */
  wind: { mixes: 0.25, stacks: 2, more: 0.75 }, shadow: { stronger: 0.25, stacks: 2, more: 0.6 }, radiance: { further: 0.2, stacks: 2, more: 0.6 },
  life: { steals: 0.05, blooms: { health: 12, damage: 14, reach: 2.6 }, garden: { every: 1000, heals: 2, damage: 6, reach: 3.5 } },
  /** A fight lasts this long after the last hit, on either side. */
  fight: 4000,
} as const;
/** How many of one tag a board has. from: the pieces that count, by their places in board.pieces. much: how many times as strong its bonuses are, from the Efficacy of the patches that count: the average of all that count. */
export interface Tagged { count: number; from: readonly number[]; much: number }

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
  /** So much more health for each active tag of this kind. */
  grows?: { tag: Tag; health: number };
  /** The Bluebell: this person and friends close by take this part less damage. */
  guards?: number;
  /** The Pocket Watch: everything but the main hand waits this part less. */
  cools?: number;
  /** Can be turned over, and then builds less grudge instead of more. */
  over?: true;
  bug?: true;
  charm?: true;
  /** How many more links it gives. */
  room?: number;
  copies?: true;
  /** Turns whatever its arrow points at into this element, besides those that it has already: gear, or a patch that does something by itself. */
  turns?: Element;
  /** Changes what the elements of whoever has it on their board do, wherever it lies. */
  bends?: Bend;
  /** Passes on whatever points at it. in: only at this one of its squares. */
  passes?: { in?: number };
  /** The Buckle. */
  joins?: true;
  /** How many of it one board takes, where that isn't the usual number. */
  most?: number;
  /** For patches that lie between two pieces, or do something for everything near them. */
  sewn?: Sewn;
  /** For patches that set each other off, see features/chains.ts. */
  chain?: ChainPart;
}
/** pull: the piece in front gains `change`, and the piece behind pays. free: what the front gains with nothing behind. Null for nothing.
 * moment: whenever the piece behind does its thing, the one in front gets something once.
 * push: the piece in front gains it, and whatever lies on its left, seen along its arrow, is hurt: gear pays, and a patch stops working.
 * spread: health, less `near` for each other heart within reach. area: what it does for everything within reach. smothers: patches that touch it stop working. touching: Efficacy for whatever touches it, patches and gear. */
export type Sewn = { pull: Change; free: Change | null } | { moment: 'stronger' | 'sooner' | 'mends' } | { push: Change } | { spread: number; near: number; least: number } | { area: 'bugs' } | { area: 'touching'; efficacy: number } | { area: 'gear'; change: Change; smothers: boolean };
/** starts: what in a fight begins a chain with it, which is every CHAIN.hits hits of a main hand, an enemy defeated, or getting hurt.
 * does: what it does once something sets it off, which is another patch that points at it, or gear at its back when it is used. Then it sets off whatever its own arrows point at.
 * uses: the gear in front, for free. Then whatever has that gear at its back goes on. passes: only passes it on. grows: and makes the rest stronger. stores: only every CHAIN.jar times, but much stronger. bursts, echoes: harm of its own. casts: a spell. */
export interface ChainPart { starts?: 'hits' | 'kills' | 'hurt'; does?: 'uses' | 'bursts' | 'passes' | 'grows' | 'stores' | 'echoes' | 'casts'; /** The spell of whatever casts one, see features/casts.ts. */ spell?: Spell }
/** What patches throw or heal by themselves. */
export type Spell = 'fireball' | 'bolt' | 'heals' | 'knives';
/** One patch of a chain on a board. next: which patches it sets off, by their places in board.pieces. fronts: the gear that it uses. */
export interface Link extends ChainPart { from: number; item: ItemId; much: number; back: WearSlot | null; fronts: readonly WearSlot[]; next: readonly number[]; /** From element patches that point at it. */ elements: readonly Element[] }
/** Milliseconds and tiles. step: from one patch to the next. rests: how long each waits before it does something again. grows, stored: the Efficacy that the rest of a chain gets from a Snowball and a full Jam Jar, and `most` is all it can pick up on its way. */
export const CHAIN = {
  step: 130, sees: 9, hits: 4, jar: 3, grows: 0.5, stored: 2, most: 3,
  rests: { uses: 3000, bursts: 1500, echoes: 1500, casts: 1500, passes: 0, grows: 0, stores: 0, hurt: 1500 },
  burst: { damage: 10, reach: 2.6 }, echo: { part: 0.5, lasts: 3000 },
} as const;
/** How many steps an area reaches, in the shape of a diamond, and the Efficacy that a bug gets in the area of a Beehive: 1 is +100%. */
export const REACH = 2, SWARM = 1;
/** Bonuses of one kind add up, and what goes over +100% counts half. Nothing gets more than twice as fast, and Pocket Watches take off no more than `cools` together. */
export const SOFT = { from: 1, part: 0.5, quickest: 2, least: 0.25, cools: 0.5 } as const;
const soft = (n: number) => (n > 1 + SOFT.from ? 1 + SOFT.from + (n - 1 - SOFT.from) * SOFT.part : n), tidy = (n: number) => Math.round(n * 1000) / 1000;
/** What a patch with this much Efficacy changes. Its penalties stay as they are. */
export function scaled(change: Change, much: number): Change {
  if (much === 1) return change;
  const more = (n: number | undefined) => (n && n > 0 ? tidy(n * much) : n), { efficacy, stronger, quicker, bigger, grudge, steals, crits, finishes, grander, mirrors } = change;
  return { ...change, ...(efficacy && { efficacy: more(efficacy)! }), ...(stronger && { stronger: more(stronger)! }), ...(quicker && { quicker: more(quicker)! }), ...(bigger && { bigger: more(bigger)! }), ...(grudge && { grudge: tidy(grudge * much) }), ...(steals && { steals: tidy(steals * much) }), ...(crits && { crits: tidy(crits * much) }), ...(finishes && { finishes: tidy(finishes * much) }), ...(mirrors && { mirrors: tidy(mirrors * much) }), ...(grander && { grander: tidy(grander * much) }) };
}
const R = 0, D = 1, L = 2, U = 3;
const one: readonly Cell[] = [[0, 0]], two: readonly Cell[] = [[0, 0], [1, 0]], three: readonly Cell[] = [[0, 0], [0, 1], [0, 2]], four: readonly Cell[] = [[0, 0], [1, 0], [0, 1], [1, 1]], both: readonly Cell[] = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 2]];
const wear = (cells: readonly Cell[], links: number, arrows: readonly Arrow[] = []): PieceInfo => ({ cells, arrows, links, free: true });
const charm = (cells: readonly Cell[], arrows: readonly Arrow[], change: PieceInfo['change'], more: Partial<PieceInfo> = {}): PieceInfo => ({ cells, arrows, change: change!, charm: true, ...more });
/** Hearts close together give less, by a quarter for each other one in reach. */
const heart = (health: number): PieceInfo => ({ cells: one, arrows: [], health, sewn: { spread: health, near: health / 4, least: 5 } });
/** One small patch for each element. */
const elemental = (turns: Element): PieceInfo => ({ cells: one, arrows: [[0, R]], charm: true, turns });
/** Changes what elements do. It has no arrow. */
const bending = (bends: Bend): PieceInfo => ({ cells: one, arrows: [], charm: true, bends });
/** A patch between two pieces of gear: its back lies at the left of its first square, and its front at the right of its last one. */
const between = (cells: readonly Cell[], sewn: Sewn, more: Partial<PieceInfo> = {}): PieceInfo => ({ cells, arrows: [[cells.length - 1, R]], charm: true, sewn, ...more });
const starter = (starts: ChainPart['starts']): PieceInfo => ({ cells: one, arrows: [[0, R]], charm: true, chain: { starts: starts! } });
const answer = (does: ChainPart['does'], cells: readonly Cell[] = one, arrows: readonly Arrow[] = [[cells.length - 1, R]]): PieceInfo => ({ cells, arrows, charm: true, chain: { does: does! } });
const caster = (spell: Spell): PieceInfo => ({ ...answer('casts'), chain: { does: 'casts', spell } });
const area = (sewn: Sewn): PieceInfo => ({ cells: [[0, 0], [1, 0], [0, 1]], arrows: [], charm: true, sewn });

/** Everything that can lie on the board. When a number changes here, change it in client/ui/tips.ts too. */
export const PIECES: { readonly [I in ItemId]?: PieceInfo } = {
  // It takes as many squares as a main hand and an off-hand together, and as many arrows.
  greatsword: wear(both, 6), frostfang: wear(both, 6), storm_staff: wear(both, 6), edelweiss_spear: wear(both, 6),
  thorn_sword: wear(three, 3), moonsliver: wear(three, 3), ramhorn_bow: wear(three, 3), cloud_staff: wear(three, 3), bloom_staff: wear(three, 3), harvest_sickle: wear([[0, 0], [1, 0], [0, 1]], 3), acorn_maul: wear(four, 4), bellringer: wear(four, 4),
  acorn_shield: wear(two, 2), silver_shield: wear(four, 4), silver_knives: wear(two, 3), willow_bow: wear(three, 3),
  // No patch works on a quiver, and none takes it for a piece behind that could pay, because it does nothing by itself.
  wooden_quiver: wear(two, 0),
  leather_boots: wear(two, 2), clover_boots: wear(two, 2),
  fire_pendant: { ...wear(one, 3, [[0, R]]), turns: 'fire' }, lightning_pendant: { ...wear(one, 3, [[0, R], [0, L]]), turns: 'lightning' }, life_pendant: { ...wear(one, 3, [[0, R], [0, U]]), turns: 'life' },
  yellow_pendant: wear(one, 3), blue_pendant: wear(one, 3),
  fire_patch: elemental('fire'), lightning_patch: elemental('lightning'), life_patch: elemental('life'), wind_patch: elemental('wind'), shadow_patch: elemental('shadow'), radiance_patch: elemental('radiance'),
  acorn_cup: bending({ most: 3 }), honey_drop: bending({ on: 'life', plus: { 'heals.friends': 1 } }), night_owl: bending({ on: 'shadow', hold: SHADOWS.hunt.hold }), tinderbox: bending({ on: 'fire', hold: { deepens: { part: 0.1, hits: 1 } } }),

  buckle: { cells: one, arrows: [[0, L], [0, R]], joins: true, free: true, most: 1 },
  forked_twig: { cells: [[0, 0], [1, 0], [2, 0], [1, 1]], arrows: [[0, L], [2, R]], passes: { in: 3 } },
  root_knot: { cells: one, arrows: [[0, R]], room: 2 },
  raindrop: { cells: one, arrows: [[0, R]], copies: true },
  twine: { cells: two, arrows: [[1, R]], passes: {} },

  bramble_thorn: between(one, { push: { stronger: 0.35 } }),
  quick_feather: between(one, { pull: { quicker: 0.35 }, free: { quicker: 0.12 } }),
  puffcap: charm(two, [[0, D], [1, R]], () => ({ bigger: 0.3 })),
  twin_cherry: between(two, { pull: { twice: true }, free: null }),
  grumpy_stone: charm(two, [[0, L]], () => ({ stronger: 0.45, quicker: -0.2 })),
  magpie_nest: charm([[0, 0], [1, 0], [0, 1], [1, 1]], [[3, R]], ({ charms }) => ({ stronger: 0.07 * charms, bigger: 0.07 * charms })),
  ladybird: charm(one, [[0, R], [0, L]], () => ({ stronger: 0.1 }), { bug: true }),
  shy_snail: charm(one, [[0, R]], ({ empty }) => ({ stronger: 0.1 * empty }), { bug: true }),
  queen_bee: between(one, { moment: 'sooner' }, { bug: true }),
  firefly: between(one, { moment: 'stronger' }, { bug: true }),
  balm_leaf: between(one, { moment: 'mends' }),
  beehive: area({ area: 'bugs' }),
  mosquito: charm(one, [[0, R]], () => ({ steals: 0.1 }), { bug: true }),
  stag_beetle: charm(one, [[0, R]], () => ({ finishes: 0.4 }), { bug: true }),
  lucky_penny: charm(one, [[0, R]], () => ({ crits: 0.15 })),
  spinning_top: charm(two, [[1, R]], () => ({ finales: 1, grander: 1 })),
  grasshopper: charm(one, [[0, R]], () => ({ opens: true }), { bug: true }),
  hand_mirror: charm(two, [[1, R]], () => ({ mirrors: 0.5 })),
  prize_pumpkin: charm(four, [[1, R]], () => ({ giant: 0.7, bigger: 0.5, stronger: 0.25, quicker: -0.2 })),
  dragonfly: charm(two, [[1, R], [0, L]], () => ({ quicker: 0.12 }), { bug: true }),
  pocket_watch: charm([[0, 0], [1, 0], [0, 1]], [], undefined, { cools: 0.15 }),
  woodpecker: starter('hits'), crow_feather: starter('kills'), hedgehog: starter('hurt'),
  slingshot: answer('uses'), firecracker: answer('bursts'), snowball: answer('grows'), echo_shell: answer('echoes'), jam_jar: answer('stores', two),
  fireball_patch: caster('fireball'), bolt_patch: caster('bolt'), healing_patch: caster('heals'), knife_patch: caster('knives'),
  // Tall, with an arrow at its top, at its bottom and at both squares of its front.
  domino: answer('passes', [[0, 0], [0, 1]], [[0, U], [0, R], [1, R], [1, D]]),
  hot_coal: area({ area: 'gear', change: { stronger: 0.3 }, smothers: true }),
  sun_button: charm(one, [[0, R]], () => ({ efficacy: 0.2 })),
  sunflower: { cells: one, arrows: [], charm: true, sewn: { area: 'touching', efficacy: 0.15 } },
  acorn_rattle: charm(one, [[0, R]], () => ({ grudge: 0.4 }), { over: true }),
  bluebell: charm(one, [], undefined, { guards: 0.1 }),
  candle: charm(one, [[0, R]], ({ tags }) => ({ stronger: 0.06 * (tags?.fire ?? 0) })),
  storm_kite: charm(two, [[1, R]], ({ tags }) => ({ quicker: 0.04 * (tags?.lightning ?? 0) })),
  seedling: charm(one, [], undefined, { grows: { tag: 'life', health: 4 } }),
  rainbow_ribbon: charm(two, [], undefined),
  cloth_heart: heart(20), quilted_heart: heart(40), gem_heart: heart(60),
};
/** Which tags a piece has. Weapons and boots have none by themselves: they get those of the pendant and the element patches that are attached to them. */
export const TAGS: { readonly [I in ItemId]?: readonly Tag[] } = {
  fire_pendant: ['fire'], lightning_pendant: ['lightning'], life_pendant: ['life'],
  fire_patch: ['fire'], lightning_patch: ['lightning'], life_patch: ['life'], wind_patch: ['wind'], shadow_patch: ['shadow'], radiance_patch: ['radiance'],
  fireball_patch: ['fire'], bolt_patch: ['lightning'], healing_patch: ['life'],
  candle: ['fire'], hot_coal: ['fire'], firecracker: ['fire'], sun_button: ['fire'], bramble_thorn: ['fire'], firefly: ['fire', 'lightning'],
  storm_kite: ['lightning'], quick_feather: ['lightning'], dragonfly: ['lightning'], woodpecker: ['lightning'], slingshot: ['lightning'],
  seedling: ['life'], balm_leaf: ['life'], mosquito: ['life'], queen_bee: ['life'], bluebell: ['life'], sunflower: ['life'], cloth_heart: ['life'], quilted_heart: ['life'], gem_heart: ['life'],
  rainbow_ribbon: TAG_IDS,
};
/** The bonuses that this many bring: 0, 2, 4 or 8. */
export const stepOf = (count: number): 0 | (typeof TAG_STEPS)[number] => TAG_STEPS.findLast(s => count >= s) ?? 0;
export const pieceOf = (item: ItemId): PieceInfo | null => PIECES[item] ?? null;
/** As many as people have. Only one Buckle works, though. */
export const mostOf = (item: ItemId) => PIECES[item]?.most ?? Infinity;
/** What the piece behind a patch pays: a main hand this much of its strength, and anything else waits this many times as long. */
export const PRICE = { stronger: -0.25, wait: 1.5 } as const;
/** How many pockets it takes. */
export const roomOf = (item: ItemId) => { const piece = PIECES[item]; return !piece || piece.free ? 0 : piece.cells.length; };
export const wornIn = (item: ItemId): WearSlot | null => wearOf(item) ?? null;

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
export const inField = ([x, y]: Cell) => x >= 0 && y >= 0 && x < FIELD && y < FIELD;
function turned(cells: readonly Cell[], turn: number): Cell[] {
  let now = [...cells];
  for (let i = 0; i < turn; i++) now = now.map(([x, y]) => [-y, x] as const);
  const left = Math.min(...now.map(c => c[0])), top = Math.min(...now.map(c => c[1]));
  return now.map(([x, y]) => [x - left, y - top] as const);
}
/** The squares that these cover, in the order of `cells`. */
export const coveredBy = (cells: readonly Cell[], { x, y, turn }: Spot): Cell[] => turned(cells, turn).map(c => [c[0] + x, c[1] + y] as const);
export const cellsOf = (placed: Placed): Cell[] => coveredBy(PIECES[placed.item]!.cells, placed);
/** The squares around a piece within so many steps, which is a diamond around a single square. */
export function within(placed: Placed, steps: number = REACH): Cell[] {
  const own = cellsOf(placed), out: Cell[] = [];
  for (let y = 0; y < FIELD; y++) for (let x = 0; x < FIELD; x++) { const far = Math.min(...own.map(c => Math.abs(c[0] - x) + Math.abs(c[1] - y))); if (far > 0 && far <= steps) out.push([x, y]); }
  return out;
}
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
export const isPatch = (item: ItemId): boolean => !!pieceOf(item) && !pieceOf(item)!.free;

/** on: it works. full: what it points at takes no more, or the Twine or Forked Twig carries something else already. off: it touches nothing it could help. */
export type ArrowState = 'on' | 'full' | 'off';
export interface Shown { /** Its place in board.pieces. */ from: number; x: number; y: number; way: number; state: ArrowState; /** It carries this element. */ element: Element | null; /** The worn piece that it points at in the end, by its place in board.pieces, also where it does nothing for it. For a Sun Button, it may be a patch. */ to: number | null; /** The end behind a patch, or the sharp side of a Bramble Thorn. */ back?: 'pays' | 'sets' }
/** What one patch, or the pendant, does for the piece it is attached to. does: whose work it does, which for a Raindrop is that of the charm it copies. */
export interface Added { from: number; does: ItemId; change?: Change; room?: number; element?: true; joins?: WearSlot; /** This piece pays for that slot, sets something off in it, or has it set off by it. */ pays?: WearSlot; sets?: WearSlot; setBy?: WearSlot | 'patch'; /** This piece begins a chain with it, or a chain uses it. */ starts?: true; uses?: true; /** How many times as much it does, with its Efficacy. */ much?: number }
/** When the piece in `back` does its thing, the one in `front` gets `gives`. */
export interface Moment { from: number; item: ItemId; gives: 'stronger' | 'sooner' | 'mends'; /** Null if only other patches set it off. */ back: WearSlot | null; front: WearSlot; /** How many times as much. */ much: number }
/** A patch with an area, and which pieces in it feel it. */
export interface Area { from: number; cells: Cell[]; feels: number[] }
export interface Core { placed: number; item: ItemId; links: number; used: number; /** Whether it has any. */ element: boolean; elements: Element[]; efficacy: number; stronger: number; quicker: number; bigger: number; grudge: number; twice: boolean; mends: boolean; steals: number; crits: number; finishes: number; finales: number; grander: number; opens: boolean; mirrors: number; giant: number; added: Added[] }
export interface Working { cores: { readonly [S in WearSlot]?: Core }; arrows: Shown[]; health: number; /** Which patches the health comes from. */ healths: ReadonlyMap<number, number>; /** See PieceInfo.guards. */ guards: number; /** The part that all cooldowns are shorter. */ cools: number; /** What patches change about elements. */ bends: readonly Bend[]; buckled: readonly [WearSlot, WearSlot] | null; moments: readonly Moment[]; /** Only those that something can set off. */ chains: readonly Link[]; /** off: patches that something stops, and what does. */ areas: readonly Area[]; off: ReadonlyMap<number, number>; /** How many times as much each patch does, with its Efficacy. Those that aren't in it do as much as always. */ much: ReadonlyMap<number, number>; /** How many of each tag are active, and what they come from. */ tags: Readonly<Record<Tag, Tagged>>; /** What gives a patch its Efficacy: from which piece to which patch, and how much. What gear gets is in its core. */ shines: readonly Shine[] }
export interface Shine { from: number; to: number; adds: number }

interface Reach { from: number; nth: number; x: number; y: number; way: number; to: number | null; via: number[] }

/** Whether a charm does anything for this piece. If not, it isn't attached. Boots only dash: without a pendant they have no damage, no healing and no reach. */
function helps({ item, element }: Core, { efficacy = 0, stronger = 0, quicker = 0, bigger = 0, grudge = 0, twice, mends, steals, crits, finishes, finales, opens, mirrors, giant }: Change): boolean {
  if (steals || crits || finishes || finales || opens || mirrors || giant) return wearOf(item) === 'weapon';
  return quicker > 0 || !!twice || !!mends || ((wearOf(item) !== 'boots' || element) && (efficacy > 0 || stronger > 0 || bigger > 0 || grudge !== 0));
}
/** Everything that the pieces on a board do for each other. */
export function work(board: Board): Working {
  const { pieces } = board, infos = pieces.map(p => PIECES[p.item]!), cells = pieces.map(cellsOf), pockets = pocketsIn(board), owner = new Map<number, number>();
  cells.forEach((all, id) => { for (const c of all) owner.set(keyOf(...c), id); });
  const pointsAt = (id: number, [cell, way]: Arrow) => {
    const w = (way + pieces[id]!.turn) % 4, [x, y] = cells[id]![cell]!, next: Cell = [x + WAYS[w]![0], y + WAYS[w]![1]];
    return { x, y, way: w, next, to: inField(next) ? owner.get(keyOf(...next)) ?? null : null };
  };
  const off = new Map<number, number>();
  /** Which piece's work it does: its own, or for a Raindrop that of the charm behind it. */
  const does = (id: number, seen: number[] = []): number | null => {
    if (!infos[id]!.copies) return id;
    const behind = pointsAt(id, [0, L]).to;
    if (behind === null || seen.includes(behind) || off.has(behind)) return null;
    const { charm: isCharm, room, copies } = infos[behind]!;
    return isCharm || room || copies ? does(behind, [...seen, id]) : null;
  };
  /** Follows an arrow through Twine and the Forked Twig, to everything it reaches in the end. */
  const follow = ({ x, y, way, next, to }: ReturnType<typeof pointsAt>, from: number, nth: number, via: number[] = [], patches = false): Reach[] => {
    const end = (at: number | null): Reach[] => [{ from, nth, x, y, way, to: at, via }];
    const passes = to === null ? undefined : infos[to]!.passes;
    if (to === null || !passes) return end(to !== null && (infos[to]!.links || (patches && !infos[to]!.free)) ? to : null);
    if (via.includes(to) || to === from || off.has(to)) return end(null);
    if (passes.in !== undefined && keyOf(...next) !== keyOf(...cells[to]![passes.in]!)) return end(null);
    return infos[to]!.arrows.flatMap(a => follow(pointsAt(to, a), from, nth, [...via, to], patches).map(r => ({ ...r, x, y, way })));
  };
  const reaches = (ids: number[], arrows = (id: number) => infos[id]!.arrows) =>
    ids.flatMap(id => arrows(id).flatMap((a, nth) => follow(pointsAt(id, a), id, nth))).sort((a, b) => a.y - b.y || a.x - b.x || a.way - b.way);

  const cores = new Map<number, Core>(), shown = new Map<string, Shown>(), carries = new Map<number, string>();
  pieces.forEach(({ item }, id) => { const { links } = infos[id]!; if (links) cores.set(id, { placed: id, item, links, used: 0, element: false, elements: [], efficacy: 1, stronger: 1, quicker: 1, bigger: 1, grudge: 1, twice: false, mends: false, steals: 0, crits: 0, finishes: 0, finales: 0, grander: 0, opens: false, mirrors: 0, giant: 0, added: [] }); });
  /** Arrows that end at a patch: those of Sun Buttons. */
  const beams = new Set<string>();
  const show = (r: Reach, state: ArrowState, element: Element | null) => {
    const key = `${r.from}:${r.nth}`, old = shown.get(key), better = old && (old.state === 'on' || (old.state === 'full' && state === 'off'));
    if (!better) shown.set(key, { from: r.from, x: r.x, y: r.y, way: r.way, state, element, to: r.to !== null && r.to !== r.from && (cores.has(r.to) || beams.has(key)) ? r.to : null });
  };
  /** The Twine and Forked Twig on its way are taken by this arrow from now on. */
  const carry = (r: Reach, element: Element | null) => {
    for (const v of r.via) carries.set(v, `${r.from}:${r.nth}`);
    r.via.forEach((v, i) => { const next = r.via[i + 1] ?? r.to!; infos[v]!.arrows.forEach((a, nth) => { const p = pointsAt(v, a); if (p.to === next) show({ from: v, nth, x: p.x, y: p.y, way: p.way, to: next, via: [] }, 'on', element); }); });
  };
  const taken = (r: Reach) => r.via.some(v => carries.has(v) && carries.get(v) !== `${r.from}:${r.nth}`);
  /** Lets arrows work one after another. links: whether each needs one. then: returns false if it can do nothing there. */
  const run = (list: Reach[], links: boolean, element: Element | null, then: (core: Core, from: number) => boolean) => {
    for (const r of list) {
      const core = r.to === null || r.to === r.from ? undefined : cores.get(r.to);
      if (!core) { show(r, 'off', element); continue; }
      if (taken(r) || (links && core.used >= core.links)) { show(r, 'full', element); continue; }
      if (!then(core, r.from)) { show(r, 'off', element); continue; }
      if (links) core.used++;
      show(r, 'on', element);
      carry(r, element);
    }
  };

  // What stops patches comes first and goes by where they lie alone, so that nothing goes round in circles: Waking Coals, then the Bramble Thorns that still work.
  const sewnOf = (id: number) => { const by = does(id); return by === null ? undefined : infos[by]!.sewn; }, sharp = (id: number) => pointsAt(id, [0, U]).to, inside = (id: number, steps: number = REACH) => [...new Set(within(pieces[id]!, steps).flatMap(c => owner.get(keyOf(...c)) ?? []))];
  infos.forEach(({ sewn }, id) => { if (sewn && 'area' in sewn && sewn.area === 'gear' && sewn.smothers) for (const o of inside(id, 1)) if (!infos[o]!.free && pieces[o]!.item !== pieces[id]!.item) off.set(o, id); });
  const stopped = new Set(off.keys());
  infos.forEach((_, id) => { const sewn = sewnOf(id), o = sewn && 'push' in sewn && !stopped.has(id) ? sharp(id) : null; if (o !== null && !infos[o]!.free && pieces[o]!.item !== pieces[id]!.item && !off.has(o)) off.set(o, id); });
  const hives = infos.flatMap(({ sewn }, id) => (sewn && 'area' in sewn && sewn.area === 'bugs' && !off.has(id) ? [id] : [])), swarm = new Set(hives.flatMap(id => inside(id)).filter(id => infos[id]!.bug));
  /** How much Efficacy a patch gives to whatever its arrow points at: a Sun Button, or a Raindrop that copies one. */
  const raysOf = (id: number) => { const by = off.has(id) ? null : does(id); return by === null ? 0 : infos[by]!.change?.({ empty: 0, charms: 0 }).efficacy ?? 0; };
  /** Whether Efficacy does anything for a patch. Not for one that only works or doesn't. */
  const scales = (id: number) => { const by = does(id), info = by === null ? null : infos[by]!, sewn = info?.sewn; return !off.has(id) && !!info && !info.free && (!!info.change || !!info.chain || !!info.guards || !!info.cools || !!info.grows || (!!sewn && !('pull' in sewn && sewn.pull.twice))); };
  // First where all Efficacy goes. A patch that gives it gives more with Efficacy of its own, so Sun Buttons can stand in a row. In a circle nobody counts twice.
  const rays: { from: number; to: number; plain: number }[] = [], kin = (id: number) => { const sewn = infos[id]!.sewn; return !!sewn && 'area' in sewn && sewn.area === 'touching'; };
  // However many hives there are, a bug feels one.
  for (const id of swarm) if (scales(id)) rays.push({ from: hives.find(h => inside(h).includes(id))!, to: id, plain: SWARM });
  infos.forEach(({ sewn }, id) => { if (sewn && 'area' in sewn && sewn.area === 'touching' && !off.has(id)) for (const o of inside(id, 1)) if (scales(o) && !kin(o)) rays.push({ from: id, to: o, plain: sewn.efficacy }); });
  for (const id of pieces.keys()) if (raysOf(id)) infos[id]!.arrows.forEach((a, nth) => {
    for (const ray of follow(pointsAt(id, a), id, nth, [], true)) {
      if (ray.to === null || infos[ray.to]!.free || ray.to === id) continue;
      beams.add(`${id}:${nth}`);
      if (taken(ray) || !scales(ray.to)) { show(ray, taken(ray) ? 'full' : 'off', null); continue; }
      rays.push({ from: id, to: ray.to, plain: raysOf(id) }); show(ray, 'on', null); carry(ray, null);
    }
  });
  const muchWith = (id: number, seen: readonly number[] = []): number => soft(rays.reduce((n, g) => n + (g.to === id ? g.plain * (seen.includes(g.from) ? 1 : muchWith(g.from, [...seen, id])) : 0), 1));
  const efficacy = new Map([...new Set(rays.map(g => g.to))].map(id => [id, tidy(muchWith(id))]));
  const muchOf = (id: number) => efficacy.get(id) ?? 1;
  const all = pieces.map((_, id) => id), pendant = all.find(id => wornIn(pieces[id]!.item) === 'pendant') ?? null;
  const shines = rays.map(({ from, to, plain }): Shine => ({ from, to, adds: tidy(plain * muchOf(from)) }));
  /** The element of a patch for one, or of the one that a Raindrop copies. */
  const turnsOf = (id: number): Element | null => { const by = off.has(id) || infos[id]!.links ? null : does(id); return by === null ? null : infos[by]!.turns ?? null; };
  const helpers = all.filter(id => !sewnOf(id) && !infos[id]!.chain && !off.has(id) && !turnsOf(id) && (infos[id]!.charm || infos[id]!.room || infos[id]!.copies)), knots = helpers.filter(id => { const d = does(id); return d !== null && infos[d]!.room; });
  // Root Knots first, since they make room. Then the pendant's element, the Buckle, and the charms from top to bottom.
  let around = false;
  run(reaches(knots), false, null, (core, from) => { const room = infos[does(from)!]!.room!; core.links += room; core.added.push({ from, does: pieces[does(from)!]!.item, room }); if (core.placed === pendant) around = true; return true; });
  const turn = (core: Core, from: number, element: Element) => { if (core.elements.includes(element)) return false; core.added.push({ from, does: pieces[does(from)!]!.item, element: true }); core.elements.push(element); return core.element = true; };
  const own = pendant === null ? null : infos[pendant]!.turns ?? null;
  if (pendant !== null && own) {
    Object.assign(cores.get(pendant)!, { element: true, elements: [own] });
    run(reaches([pendant], id => (around ? [[0, R], [0, D], [0, L], [0, U]] : infos[id]!.arrows)), true, own, (core, from) => turn(core, from, own));
  }
  // Then the element patches. One can point at gear, or at a patch that does something by itself. A pendant has nothing to turn.
  const imbued = new Map<number, Element[]>(), acts = (id: number) => { const { does, spell } = infos[id]!.chain ?? {}; return !off.has(id) && (does === 'uses' || does === 'bursts' || does === 'echoes' || (does === 'casts' && spell !== 'heals')); };
  for (const id of all) {
    const element = turnsOf(id);
    if (element) for (const r of infos[id]!.arrows.flatMap((a, nth) => follow(pointsAt(id, a), id, nth, [], true))) {
      if (r.to === null || infos[r.to]!.links || r.to === id) { run([r], true, element, (core, from) => core.placed !== pendant && turn(core, from, element)); continue; }
      beams.add(`${r.from}:${r.nth}`);
      const has = imbued.get(r.to) ?? [], ok = acts(r.to) && !has.includes(element);
      show(r, !ok ? 'off' : taken(r) ? 'full' : 'on', element);
      if (ok && !taken(r)) { imbued.set(r.to, [...has, element]); carry(r, element); }
    }
  }
  // Everything on the board counts for its tags, as long as nothing stops it, and whatever an element was put into counts for that too. A Raindrop has the tags of what it copies.
  const tagged = (tag: Tag): Tagged => {
    const from = all.filter(id => { const by = off.has(id) ? null : does(id); return by !== null && (TAGS[pieces[by]!.item]?.includes(tag) || cores.get(id)?.elements.includes(tag) || imbued.get(id)?.includes(tag)); });
    return { count: from.length, from, much: from.length ? tidy(from.reduce((n, id) => n + muchOf(id), 0) / from.length) : 1 };
  };
  const tags = Object.fromEntries(TAG_IDS.map(tag => [tag, tagged(tag)])) as Record<Tag, Tagged>, counts = Object.fromEntries(TAG_IDS.map(tag => [tag, tags[tag].count])) as Record<Tag, number>;
  // The newer kind of gear has no Buckle: one that is there does nothing.
  let buckled: Working['buckled'] = null;
  for (const id of all.filter(i => infos[i]!.joins)) {
    const ends = infos[id]!.arrows.map(a => pointsAt(id, a)), two = ends.map(e => (e.to !== null && e.to !== pendant ? cores.get(e.to) : undefined)), [a, b] = two;
    const ok = !SPIRIT.on && !!a && !!b && a !== b, room = ok && a.used < a.links && b.used < b.links;
    if (room) { a.used++; b.used++; const slots = WEAR_SLOTS.filter(s => s === wornIn(a.item) || s === wornIn(b.item)); buckled = [slots[0]!, slots[1]!]; for (const [one, other] of [[a, b], [b, a]] as const) one.added.push({ from: id, does: 'buckle', joins: wornIn(other.item)! }); }
    ends.forEach((e, nth) => show({ from: id, nth, x: e.x, y: e.y, way: e.way, to: e.to, via: [] }, room ? 'on' : ok ? 'full' : 'off', null));
  }
  const beside = (id: number) => {
    const mine = new Set(cells[id]!.map(c => keyOf(...c))), next = new Set<number>();
    for (const [x, y] of cells[id]!) for (const [dx, dy] of WAYS) if (inField([x + dx, y + dy]) && !mine.has(keyOf(x + dx, y + dy))) next.add(keyOf(x + dx, y + dy));
    const touching = [...new Set([...next].flatMap(k => owner.get(k) ?? []))].map(o => infos[o]!);
    // Whatever takes pockets and isn't a heart is a charm or a connector.
    return { tags: counts, empty: [...next].filter(k => pockets.has(k) && !owner.has(k)).length, charms: touching.filter(i => i.joins || (!i.free && !i.health)).length };
  };
  run(reaches(helpers.filter(id => !knots.includes(id))).filter(({ from, nth, to }) => to !== null || !beams.has(`${from}:${nth}`)), true, null, (core, from) => {
    const by = does(from), once = by === null ? undefined : infos[by]!.change?.(beside(from)), much = muchOf(from), change = once && scaled(once, much);
    if (!change || !helps(core, change)) return false;
    core.efficacy += change.efficacy ?? 0; core.stronger += change.stronger ?? 0; core.quicker += change.quicker ?? 0; core.bigger += change.bigger ?? 0;
    core.grudge += (change.grudge ?? 0) * (pieces[by!]!.over ? -1 : 1);
    core.steals += change.steals ?? 0; core.crits += change.crits ?? 0; core.finishes += change.finishes ?? 0; core.finales += change.finales ?? 0; core.grander += change.grander ?? 0; core.opens ||= !!change.opens; core.mirrors += change.mirrors ?? 0; core.giant += change.giant ?? 0;
    core.twice ||= !!change.twice; core.mends ||= !!change.mends;
    core.added.push({ from, does: pieces[by!]!.item, change: { ...change, ...(change.grudge && { grudge: change.grudge * (pieces[by!]!.over ? -1 : 1) }) }, ...(much > 1 && { much }) });
    return true;
  });
  const moments: Moment[] = [], spread = new Map<number, number>(), areas: Area[] = [], waits = new Map<Core, number>();
  const paid = new Set<number>(), slotOf = (id: number) => wornIn(pieces[id]!.item)!;
  // Chains. A patch in one works if something can set it off: a fight, gear at its back, or a patch that works and points at it.
  const chained = all.filter(id => infos[id]!.chain && !off.has(id)), takes = (id: number) => { const { chain, sewn } = infos[id]!; return !off.has(id) && (!!chain?.does || (!!sewn && 'moment' in sewn)); };
  const outs = new Map(chained.map(id => [id, infos[id]!.arrows.flatMap((a, nth) => follow(pointsAt(id, a), id, nth, [], true))])), backs = new Map(chained.filter(id => infos[id]!.chain!.does).map(id => [id, follow(pointsAt(id, [0, L]), id, 9).find(r => r.to !== null && cores.has(r.to)) ?? null]));
  const onTo = (id: number) => (infos[id]!.chain!.does === 'uses' ? [] : outs.get(id)!.filter(r => r.to !== null && r.to !== id && takes(r.to))), alive = new Set(chained.filter(id => infos[id]!.chain!.starts || backs.get(id))), fed = new Set<number>();
  for (const id of alive) for (const { to } of onTo(id)) { fed.add(to!); if (infos[to!]!.chain) alive.add(to!); }
  const chains: Link[] = [];
  for (const id of chained) {
    const chain = infos[id]!.chain!, { item } = pieces[id]!, back = backs.get(id), lives = alive.has(id), fronts: WearSlot[] = [], next = new Set<number>();
    for (const r of outs.get(id)!) {
      const front = r.to === null ? undefined : cores.get(r.to);
      if (chain.does === 'uses') {
        const ok = lives && !!front && r.to !== back?.to && !energyIn(front.item), room = ok && front.used < front.links && !taken(r);
        show(r, room ? 'on' : ok ? 'full' : 'off', null);
        if (!room) continue;
        front.used++; fronts.push(slotOf(front.placed)); front.added.push({ from: id, does: item, uses: true, much: muchOf(id) }); carry(r, null);
        continue;
      }
      const ok = r.to !== null && r.to !== id && takes(r.to);
      if (r.to !== null && !front) beams.add(`${r.from}:${r.nth}`);
      show(r, !ok || !lives ? 'off' : taken(r) ? 'full' : 'on', null);
      if (ok && lives && !taken(r)) { next.add(r.to!); carry(r, null); }
    }
    const works = lives && (fronts.length > 0 || next.size > 0 || chain.does === 'bursts' || chain.does === 'echoes' || chain.does === 'casts');
    if (works) chains.push({ ...chain, from: id, item, much: muchOf(id), back: back ? slotOf(back.to!) : null, fronts, next: [...next], elements: imbued.get(id) ?? [] });
    if (works && back) { cores.get(back.to!)!.added.push({ from: id, does: item, starts: true }); carry(back, null); }
    // Its green arrow stays away where another patch sets it off instead.
    const at = pointsAt(id, [0, L]);
    if (chain.does && (back || !fed.has(id))) shown.set(`${id}:back`, { from: id, x: at.x, y: at.y, way: at.way, state: works && back ? 'on' : 'off', element: null, to: back?.to ?? null, back: 'sets' });
  }
  for (const id of all.filter(i => sewnOf(i) && !off.has(i)).sort((a, b) => cells[a]![0]![1] - cells[b]![0]![1] || cells[a]![0]![0] - cells[b]![0]![0])) {
    // A Raindrop does the work of the patch behind it for the piece in front of itself, and with that patch's back.
    const by = does(id)!, copy = by !== id, sewn = infos[by]!.sewn!, item = pieces[by]!.item;
    if ('spread' in sewn) { const near = inside(id).filter(o => { const other = infos[o]!.sewn; return !!other && 'spread' in other; }); spread.set(id, Math.round(Math.max(sewn.least, sewn.spread - sewn.near * near.length) * muchOf(id))); areas.push({ from: id, cells: within(pieces[id]!), feels: near }); continue; }
    if ('area' in sewn && sewn.area === 'touching') {
      if (copy) continue;
      const adds = tidy(sewn.efficacy * muchOf(id)), gear = inside(id, 1).filter(o => cores.has(o) && helps(cores.get(o)!, { efficacy: adds }));
      for (const o of gear) { const c = cores.get(o)!; c.efficacy += adds; c.added.push({ from: id, does: item, change: { efficacy: adds } }); }
      areas.push({ from: id, cells: within(pieces[id]!, 1), feels: [...gear, ...rays.filter(g => g.from === id).map(g => g.to)] });
      continue;
    }
    if ('area' in sewn) {
      const feels = inside(id).filter(o => (sewn.area === 'bugs' ? swarm.has(o) : cores.has(o) && helps(cores.get(o)!, sewn.change)));
      areas.push({ from: id, cells: within(pieces[id]!), feels });
      if (sewn.area === 'gear') { const change = scaled(sewn.change, muchOf(id)); for (const o of feels) { const c = cores.get(o)!; c.stronger += change.stronger ?? 0; c.added.push({ from: id, does: item, change }); } }
      continue;
    }
    const reachOf = (arrow: ReturnType<typeof pointsAt>, nth: number) => follow(arrow, id, nth), coreOf = (r: Reach | undefined) => (r && r.to !== null ? cores.get(r.to) : undefined);
    const ahead = reachOf(pointsAt(id, [infos[id]!.cells.length - 1, R]), 0), behindAt = pointsAt(by, [0, L]), behind = reachOf(behindAt, 1).find(r => coreOf(r)), carried = behind && taken(behind);
    const hurt = (c: Core, front: Core | undefined) => { if (slotOf(c.placed) === 'weapon') c.stronger += PRICE.stronger; else waits.set(c, (waits.get(c) ?? 1) * PRICE.wait); c.added.push({ from: id, does: item, pays: slotOf((front ?? c).placed) }); };
    if ('push' in sewn) {
      const left = pointsAt(id, [0, U]), victim = left.to === null || ahead.some(r => r.to === left.to) ? undefined : cores.get(left.to);
      const change = scaled(sewn.push, muchOf(id));
      let first: Core | undefined;
      for (const r of ahead) {
        const front = coreOf(r), fits = !!front && helps(front, sewn.push), on = fits && front.used < front.links && !taken(r);
        show(r, on ? 'on' : fits ? 'full' : 'off', null);
        if (!on) continue;
        front.used++; front.stronger += change.stronger ?? 0; front.quicker += change.quicker ?? 0; front.added.push({ from: id, does: item, change }); carry(r, null); first ??= front;
      }
      shown.set(`${id}:1`, { from: id, x: left.x, y: left.y, way: left.way, state: victim || (left.to !== null && off.get(left.to) === id) ? 'on' : 'off', element: null, to: victim?.placed ?? null, back: 'pays' });
      if (victim) hurt(victim, first);
      continue;
    }
    const back = carried ? undefined : coreOf(behind), pulls = 'pull' in sewn, gives = pulls ? back ? sewn.pull : sewn.free : null, change = gives && scaled(gives, muchOf(id));
    // One piece pays for one patch at most. A Raindrop makes it pay again.
    const canPay = !back || !pulls || copy || !paid.has(back.placed);
    let works = false, full = false, pays = false;
    for (const r of ahead) {
      const front = coreOf(r), useful = !!front && front !== back && canPay && (pulls ? !!change && helps(front, change) : (!!back || fed.has(id)) && helps(front, sewn.moment === 'stronger' ? { stronger: 1 } : sewn.moment === 'sooner' ? (slotOf(front.placed) === 'weapon' ? {} : { quicker: 1 }) : { mends: true }));
      // Two that give the same for the same piece wouldn't add up.
      const again = useful && !pulls && sewn.moment !== 'sooner' && moments.some(m => m.gives === sewn.moment && m.front === slotOf(front.placed) && m.back === (back ? slotOf(back.placed) : null));
      if (!useful || again) { show(r, 'off', null); continue; }
      if (front.used >= front.links || taken(r)) { show(r, 'full', null); full = true; continue; }
      front.used++; works = true; show(r, 'on', null); carry(r, null);
      if (!pulls) {
        moments.push({ from: id, item, gives: sewn.moment, back: back ? slotOf(back.placed) : null, front: slotOf(front.placed), much: muchOf(id) });
        front.added.push({ from: id, does: item, setBy: back ? slotOf(back.placed) : 'patch', much: muchOf(id) }); back?.added.push({ from: id, does: item, sets: slotOf(front.placed) });
        continue;
      }
      front.stronger += change!.stronger ?? 0; front.quicker += change!.quicker ?? 0; front.twice ||= !!change!.twice;
      front.added.push({ from: id, does: item, change: change! });
      if (back && !pays) { pays = true; paid.add(back.placed); hurt(back, front); }
    }
    if (!copy && (!pulls || back || !sewn.free) && (back || !fed.has(id))) shown.set(`${id}:1`, { from: id, x: behindAt.x, y: behindAt.y, way: behindAt.way, state: back ? works ? 'on' : full ? 'full' : 'off' : 'off', element: null, to: back?.placed ?? null, back: pulls ? 'pays' : 'sets' });
    if (works && !copy && behind) carry(behind, null);
  }
  for (const id of off.keys()) if (!infos[id]!.passes) infos[id]!.arrows.forEach((a, nth) => { const p = pointsAt(id, a); show({ from: id, nth, x: p.x, y: p.y, way: p.way, to: p.to, via: [] }, 'off', null); });
  const cools = Math.min(SOFT.cools, all.reduce((n, id) => n + (off.has(id) ? 0 : (infos[id]!.cools ?? 0) * muchOf(id)), 0));
  for (const core of cores.values()) if (cools && slotOf(core.placed) !== 'weapon') waits.set(core, (waits.get(core) ?? 1) * (1 - cools));
  if (stepOf(counts.lightning)) for (const core of cores.values()) core.quicker += BONUS.lightning.quicker * tags.lightning.much;
  if (stepOf(counts.life)) for (const core of cores.values()) if (slotOf(core.placed) === 'weapon') core.steals = tidy(core.steals + BONUS.life.steals * tags.life.much);
  for (const core of cores.values()) { core.efficacy = soft(core.efficacy); core.grudge = Math.max(SOFT.least, core.grudge); core.stronger = Math.max(SOFT.least, soft(core.stronger)); core.quicker = Math.min(SOFT.quickest, Math.max(SOFT.least, core.quicker) / (waits.get(core) ?? 1)); }
  for (const id of all) if (infos[id]!.passes) infos[id]!.arrows.forEach((a, nth) => { const p = pointsAt(id, a); if (!shown.has(`${id}:${nth}`)) show({ from: id, nth, x: p.x, y: p.y, way: p.way, to: null, via: [] }, 'off', null); });

  const healths = new Map<number, number>();
  let health = 0, guards = 0;
  for (const id of all) if (!off.has(id)) { const { grows } = infos[id]!, gives = spread.get(id) ?? (grows ? Math.round(grows.health * counts[grows.tag] * muchOf(id)) : 0); if (gives) healths.set(id, gives); health += gives; guards += (infos[id]!.guards ?? 0) * muchOf(id); }
  const out: { [S in WearSlot]?: Core } = {};
  for (const core of cores.values()) out[wornIn(core.item)!] = { ...core, efficacy: tidy(core.efficacy), stronger: tidy(core.stronger), quicker: tidy(core.quicker), bigger: tidy(core.bigger), grudge: tidy(core.grudge) };
  return { cores: out, arrows: [...shown.values()], health, guards: tidy(guards), cools: tidy(cools), buckled, moments, chains, areas, off, healths, much: efficacy, tags, shines, bends: all.flatMap(id => { const by = off.has(id) ? null : does(id), bend = by === null ? undefined : infos[by]!.bends; return bend ? [bend] : []; }) };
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
