// The one answer to what somebody's patchwork board does. Everything about fighting and healing asks buildOf() and never looks at the board itself.
import type { Adventure } from '../adventure';
import { isQuiver, type ItemId, type WearSlot, type Worn } from '../items';
import { ownGrudge } from './shield';
import { cellsOf, inField, keyOf, MOST_POCKETS, NEW_BOARD, pieceOf, PIECES, work, wornIn, type Board, type Cell, type Daisy, type Element, type Link, type Moment, type Placed, type Ring, type Tag, type Tagged, type Working } from '../patchwork';
import { tagBends, type Bend } from '../elementals';
import type { Player } from '../world';
import type { Feature } from './feature';
import { FINALE } from './finale';
import { GIANT, MIRROR } from './way-numbers';
import { wornBy } from './gear';
import { threaded, threadedBy } from './golden-thread';
import { boardOf, lay, liftPockets } from './patchwork';
import { bendsOf, NEW, readPlaced } from '../new-board';
import { BLAZE } from '../element-tricks';

export type { Element };
/** The pendants that are an element. */
export const ELEMENTS: { readonly [I in ItemId]?: Element } = Object.fromEntries(Object.entries(PIECES).flatMap(([item, { turns, links }]) => (turns && links ? [[item, turns]] : [])));

/** What the board makes of the piece in one slot. 1 is as it is, and 1.2 is 20% more. */
export interface SlotBuild {
  readonly item: ItemId;
  /** Everything that it is made of, each once: from element patches that touch it, and from a pendant that is an element. The rules ask only this. */
  readonly elements: readonly Element[];
  /** The first of them, for what can show only one. */
  readonly element: Element | null;
  /** Elements that only the Finisher of a main hand has, see embers.ts. might: so many stacks for each hit, where that isn't 1. level: that of its element, see ELEMENTS in patchwork.ts. */
  readonly embers?: readonly Element[]; readonly might?: number; readonly level?: number;
  /** It is as strong as a Surge makes it already, see release.ts. */
  readonly surging?: true;
  /** What a pendant with an element adds to a main hand for a moment, see release.ts. only: of its elements, those that the main hand has from there alone. many: so many stacks more. once: whom that right click has given them already, because it gives them to each only once. */
  readonly lent?: { readonly element: Element; readonly only: boolean; readonly many: number; readonly once?: Set<object> };
  /** Multiplies everything good that this piece does. `stronger` has it already, so this is only for what goes by neither damage nor healing of its own: how long a Stun, a Taunt or a glow lasts, and the fixed extras of the pendants. Never for waits, reach or penalties. */
  readonly efficacy: number;
  /** More damage and more healing, with the Efficacy in it. */
  readonly stronger: number;
  /** Divides how long a swing or a wait takes. */
  readonly quicker: number;
  /** Reach and width. */
  readonly bigger: number;
  /** For the grudge that this piece builds. */
  readonly grudge: number;
  /** It happens again at half strength. */
  readonly twice: boolean;
  /** It also heals, see the Balm Leaf. */
  readonly mends: boolean;
  /** For a main hand, see keen.ts: Life Steal besides that of a Life Pendant, the chance of a critical hit, and how much more it does to enemies who are almost beaten. */
  readonly steals?: number; readonly crits?: number; readonly finishes?: number;
  /** So many finales end the combo of a main hand, and how much their strength is multiplied, see finale.ts. */
  readonly finales?: number; readonly grander?: number;
  /** See ways.ts. */
  readonly opens?: true; readonly mirrors?: number; readonly giant?: number;
  /** What patches do with spirit energy, see `Change` in patchwork.ts and features/energy.ts. */
  readonly holds?: number; readonly drums?: number; readonly drinks?: number; readonly brims?: number; readonly bleeds?: true;
  /** See `Change` and features/tough.ts. */
  readonly plates?: number; readonly dares?: number;
  /** On trial, see features/area-patches.ts. */
  readonly flames?: number; readonly halos?: number;
  /** See Core.cools, and the Cuckoo Clock: 1 is as usual. */
  readonly cools?: number; readonly ticks?: number;
  /** The Simmering Pot, see simmer.ts: so much more in total, but over 2 seconds. */
  readonly simmers?: number;
  /** Fully melded with a Life Pendant: a blade that does little damage and heals the friends it touches, see ETHEREAL in healing.ts. Only a test tool gives it so far. */
  readonly ethereal?: true;
}
export interface Build {
  readonly slots: Readonly<Record<WearSlot, SlotBuild | null>>;
  /** On trial, see features/ringing.ts. */
  readonly rings: readonly Ring[];
  /** Health that the hearts add. */
  readonly health: number;
  /** What their Cloth Hearts heal in a fight, a second, see CLOTH in patch-places.ts. */
  readonly knits: number;
  /** See Working. */
  readonly tends: Working['tends'];
  /** What part less damage this person takes, from their Bluebells. See SHELTER in combat.ts. */
  readonly guards: number;
  /** So much armor for each enemy close by, from their Burdocks, see features/tough.ts. */
  readonly clings: number;
  /** What part harder enemies hit this person, from the Bramble Thorns. */
  readonly pricks: number;
  /** The two slots that a Buckle joins. */
  readonly buckled: readonly [WearSlot, WearSlot] | null;
  /** What one piece does for another when it is used, see between.ts. */
  readonly moments: readonly Moment[];
  /** Daisy Chains, see between.ts. */
  readonly daisies: readonly Daisy[];
  /** Patches that set each other off, see chains.ts. It stays the same object until the board changes. */
  readonly chains: readonly Link[];
  /** What their patches and tags change about elements, see rulesFor in elementals.ts. */
  readonly bends: readonly Bend[];
  /** How many of each tag are active, see tags.ts. */
  readonly tags: Readonly<Record<Tag, Tagged>>;
}
/** Called when someone's piece in this slot has done its thing: a combo has ended, a dash is over, a spell is thrown. */
export const USED: ((adventure: Adventure, player: Player, slot: WearSlot, left?: { x: number; z: number }) => void)[] = [];
/** left: for a dash, where it began. */
export const used = (adventure: Adventure, player: Player, slot: WearSlot, left?: { x: number; z: number }) => { for (const heard of USED) heard(adventure, player, slot, left); };
/** Called when a patch has done something at one moment, for the Daisy Chain. by: its place on the board, or for a charm that is part of a piece of gear which charm it is (ACTS in patchwork.ts). */
export const ACTED: ((adventure: Adventure, player: Player, by: number | ItemId) => void)[] = [];
export const acted = (adventure: Adventure, player: Player, by: number | ItemId) => { for (const heard of ACTED) heard(adventure, player, by); };
/** Changes what someone's board does for a moment. */
export const FOR_NOW: ((adventure: Adventure, player: Player, build: Build) => Build)[] = [];

/** A piece of a ready board: the item, its square, and quarter turns. */
export type Row = readonly [item: ItemId, x: number, y: number, turn: number];
/** Boards for level 4 with 5 pockets, about where people meet the Wartlock, to try things with. The item list has their pictures. */
const LAID = {
  tank: { name: 'Tank', pieces: [['thorn_sword', 2, 1, 0], ['acorn_shield', 6, 1, 3], ['leather_boots', 4, 1, 3], ['lightning_pendant', 2, 0, 3], ['buckle', 3, 2, 2], ['queen_bee', 5, 2, 0], ['balm_leaf', 5, 1, 0], ['firefly', 3, 1, 2], ['acorn_rattle', 3, 0, 2], ['cloth_heart', 6, 6, 3]] },
  healer: { name: 'Healer', pieces: [['bloom_staff', 4, 3, 2], ['leather_boots', 6, 3, 3], ['life_pendant', 2, 5, 3], ['buckle', 3, 3, 0], ['quick_feather', 5, 4, 2], ['queen_bee', 3, 5, 2], ['firefly', 3, 4, 0], ['ladybird', 1, 5, 2], ['cloth_heart', 5, 5, 1]] },
  sickle: { name: 'Sickle healer', pieces: [['harvest_sickle', 0, 4, 1], ['leather_boots', 0, 2, 0], ['life_pendant', 0, 0, 3], ['buckle', 2, 2, 2], ['quick_feather', 1, 3, 1], ['balm_leaf', 0, 3, 1], ['bramble_thorn', 1, 6, 3], ['queen_bee', 0, 1, 3], ['cloth_heart', 4, 4, 2]] },
  damage: { name: 'Damage', pieces: [['thorn_sword', 2, 1, 0], ['leather_boots', 4, 1, 3], ['lightning_pendant', 1, 3, 2], ['bramble_thorn', 2, 0, 1], ['bramble_thorn', 1, 2, 0], ['quick_feather', 3, 1, 2], ['firefly', 3, 2, 2]] },
  fire: { name: 'Fire sword', pieces: [['thorn_sword', 3, 3, 3], ['leather_boots', 3, 5, 1], ['fire_pendant', 4, 4, 3], ['hot_coal', 5, 5, 3], ['bramble_thorn', 2, 3, 0], ['firefly', 3, 4, 3]] },
  alone: { name: 'On your own', pieces: [['thorn_sword', 0, 5, 1], ['acorn_shield', 4, 3, 1], ['leather_boots', 1, 3, 2], ['life_pendant', 4, 5, 0], ['buckle', 3, 3, 0], ['firefly', 1, 4, 1], ['queen_bee', 3, 5, 0], ['balm_leaf', 2, 4, 1], ['bramble_thorn', 1, 6, 3], ['cloth_heart', 0, 4, 2]] },
} as const satisfies Record<string, { name: string; pieces: readonly Row[] }>;
export type BoardId = keyof typeof LAID;
export const BOARDS: Readonly<Record<BoardId, { readonly name: string }>> = LAID;
const isBoardId = (value: unknown): value is BoardId => typeof value === 'string' && Object.hasOwn(LAID, value);
/** A board of these, with pockets under its patches and no more, but never fewer than everyone begins with. */
export function boardWith(rows: readonly Row[], pockets = NEW_BOARD.spaces.length): Board {
  const pieces = rows.map(([item, x, y, turn]): Placed => ({ item, x, y, turn })), under = pieces.filter(p => !pieceOf(p.item)!.free).flatMap(cellsOf), keys = new Set(under.map(c => keyOf(...c)));
  const worn = new Set(pieces.filter(p => pieceOf(p.item)!.free).flatMap(cellsOf).map(c => keyOf(...c))), spaces = [...under];
  // What is missing lies beside those, or else where it does for everyone. It can't lie under gear.
  for (const c of [...under.flatMap(([x, y]): Cell[] => [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]]), ...NEW_BOARD.spaces]) {
    if (spaces.length >= pockets) break;
    if (inField(c) && !worn.has(keyOf(...c)) && !keys.has(keyOf(...c))) { keys.add(keyOf(...c)); spaces.push(c); }
  }
  return { spaces, pieces };
}
export const laidBoard = (id: BoardId): Board => boardWith(LAID[id].pieces);

const PLAIN = {  efficacy: 1, stronger: 1, quicker: 1, bigger: 1, grudge: 1, twice: false, mends: false } as const;
/** The same for the board on trial (rules/new-board.ts). What goes off there is in features/new-board.ts, so nothing of it is here. */
function newBuildFrom({ pieces }: Board, worn: Worn): Build {
  const read = readPlaced(pieces), { rings, knits, tends, pricks, guards, clings, buckled, moments, daisies, chains, tags } = work({ spaces: [], pieces: [] }), { health } = read;
  const slot = (id: WearSlot): SlotBuild | null => {
    const item = worn[id], at = read.gear[id]; if (!item || isQuiver(item)) return null;
    const has = at !== undefined && read.pieces[at]!.id === item, { quicker, crits, wider } = has ? read.helped[at]! : { quicker: 0, crits: 0, wider: 0 }, elements = has ? read.elements[at]! : [];
    return { ...PLAIN, item, grudge: ownGrudge(item), elements, element: elements[0] ?? null, stronger: has ? Math.round(read.strength[at]! * 1000) / 1000 : 1, quicker: 1 + quicker + (has ? read.faster[at]! : 0), bigger: 1 + wider, ...(crits && { crits }) };
  };
  return { slots: { weapon: slot('weapon'), offhand: slot('offhand'), boots: slot('boots'), pendant: slot('pendant') }, rings, health, knits, tends, pricks, guards, clings, buckled, moments, daisies, chains, tags, bends: bendsOf(read, BLAZE.most) };
}
/** What a board comes to with this on. */
export function buildFrom(board: Board, worn: Worn): Build {
  if (NEW.on) return newBuildFrom(board, worn);
  const { rings, cores, health, knits, tends, pricks, guards, clings, buckled, moments, daisies, chains, tags, bends } = work(board);
  const slot = (id: WearSlot): SlotBuild | null => {
    const item = worn[id], core = cores[id];
    // A quiver does nothing by itself, so there is nothing to build up.
    if (!item || isQuiver(item)) return null;
    if (core?.item !== item) { const own = ELEMENTS[item]; return { ...PLAIN, item, grudge: ownGrudge(item), elements: own ? [own] : [], element: own ?? null }; }
    const { efficacy, stronger, quicker, bigger, twice, mends, steals, crits, finishes, finales, grander, opens, mirrors, giant, holds, drums, drinks, brims, bleeds, cools, ticks, plates, dares, simmers } = core;
    return { item, elements: core.elements, element: core.elements[0] ?? null, ...(core.embers && { embers: core.embers }), ...(core.might && core.might !== 1 && { might: core.might }), ...(core.level && { level: core.level }), efficacy, stronger: Math.round(stronger * efficacy * 1000) / 1000, quicker, bigger, grudge: Math.round((core.grudge + ownGrudge(item) - 1) * 1000) / 1000, twice, mends, ...(steals && { steals }), ...(crits && { crits }), ...(finishes && { finishes }), ...(finales && { finales: Math.min(FINALE.most, finales), grander: grander / finales }), ...(opens && { opens }), ...(mirrors && { mirrors: Math.min(MIRROR.most, mirrors) }), ...(giant && { giant: Math.min(GIANT.most, giant) }), ...(holds && { holds }), ...(drums && { drums }), ...(drinks && { drinks }), ...(brims && { brims }), ...(plates && { plates }), ...(dares && { dares }), ...(core.flames && { flames: core.flames }), ...(core.halos && { halos: core.halos }), ...(bleeds && { bleeds }), ...(cools && { cools }), ...(ticks && { ticks }), ...(simmers && { simmers }) };
  };
  return { slots: { weapon: slot('weapon'), offhand: slot('offhand'), boots: slot('boots'), pendant: slot('pendant') }, rings, health, knits, tends, pricks, guards, clings, buckled, moments, daisies, chains, tags, bends: [...bends, ...tagBends(tags)] };
}
/** Whose Life Pendant is melded into their main hand, to try that. */
const melded = new WeakSet<Player>();
const BLADES: ReadonlySet<ItemId> = new Set<ItemId>(['thorn_sword', 'moonsliver', 'nightglass_daggers', 'harvest_sickle', 'acorn_maul', 'bellringer', 'edelweiss_spear']);
const made = new WeakMap<Player, { board: Board; worn: Worn; meld: boolean; by: number; build: Build }>();
/** What someone's gear and board do right now. */
export function buildOf(adventure: Adventure, player: Player): Build {
  const worn = wornBy(adventure, player), board = boardOf(adventure, player), meld = melded.has(player), by = threadedBy(adventure, player), last = made.get(player), now = (build: Build) => FOR_NOW.reduce((b, change) => change(adventure, player, b), build);
  if (last && last.board === board && last.worn === worn && last.meld === meld && last.by === by) return now(last.build);
  const plain = threaded(buildFrom(board, worn), by), { weapon } = plain.slots;
  const build = meld && weapon?.elements.includes('life') && BLADES.has(weapon.item) ? { ...plain, slots: { ...plain.slots, weapon: { ...weapon, ethereal: true as const } } } : plain;
  made.set(player, { board, worn, meld, by, build });
  return now(build);
}

/** Test tools. */
export const build: Feature = {
  gear: true,
  /** board: a ready-made one, with everything on it. meld: its Life Pendant is melded into the main hand. null: only what they wear. all: one of every piece, and every pocket. */
  ask(adventure, player, { board, all, meld }) {
    if (!adventure.testing) return;
    if (meld === true) melded.add(player); else melded.delete(player);
    const bag = adventure.bag(player);
    if (all === true) {
      liftPockets(adventure, player, MOST_POCKETS);
      const missing = (['needle', ...Object.keys(PIECES)] as ItemId[]).filter(item => !bag[item]);
      if (missing.length) adventure.give(player, Object.fromEntries(missing.map(item => [item, 1])));
      adventure.say(player, `You have every piece, and ${MOST_POCKETS} pockets.`);
      return;
    }
    if (board === null) { liftPockets(adventure, player, null); lay(adventure, player, { ...NEW_BOARD, pieces: boardOf(adventure, player).pieces.filter(p => wornIn(p.item)) }); adventure.say(player, 'Your patchwork is empty again.'); return; }
    if (!isBoardId(board)) return;
    const laid = laidBoard(board), missing: Partial<Record<ItemId, number>> = bag.needle ? {} : { needle: 1 };
    for (const { item } of laid.pieces) { const wanted = laid.pieces.filter(p => p.item === item).length, have = bag[item] ?? 0; if (wanted > have) missing[item] = wanted - have; }
    if (Object.keys(missing).length) adventure.give(player, missing);
    liftPockets(adventure, player, laid.spaces.length);
    lay(adventure, player, laid);
    adventure.say(player, meld === true ? 'Your sword is ethereal. Swing it at your friends to heal them.' : `Your patchwork: ${BOARDS[board].name}.`);
  },
};
