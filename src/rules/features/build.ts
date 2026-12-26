// The one answer to what somebody's patchwork board does. Everything about fighting and healing asks buildOf() and never looks at the board itself.
import type { Adventure } from '../adventure';
import type { ItemId, WearSlot, Worn } from '../items';
import { BETWEEN, cellsOf, coveredBy, keyOf, MOST_POCKETS, NEW_BOARD, PATCH, pieceOf, PIECES, unpack, work, wornIn, type Board, type Moment } from '../patchwork';
import type { Player } from '../world';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { boardOf, lay, liftPockets } from './patchwork';

export type Element = 'fire' | 'lightning' | 'life';
export const ELEMENTS: { readonly [I in ItemId]?: Element } = { fire_pendant: 'fire', lightning_pendant: 'lightning', life_pendant: 'life' };

/** What the board makes of the piece in one slot. 1 is as it is, and 1.2 is 20% more. */
export interface SlotBuild {
  readonly item: ItemId;
  /** From a pendant that touches it. For the pendant itself, its own. */
  readonly element: Element | null;
  /** More damage and more healing. */
  readonly stronger: number;
  /** Divides how long a swing or a wait takes. */
  readonly quicker: number;
  /** Reach and width. */
  readonly bigger: number;
  /** For the grudge that this one piece builds. The Bluebell's is in Build.grudge. */
  readonly grudge: number;
  /** It happens again at half strength. */
  readonly twice: boolean;
  /** It also heals, see the Balm Leaf. */
  readonly mends: boolean;
  /** Fully melded with a Life Pendant: a blade that does little damage and heals the friends it touches, see ETHEREAL in healing.ts. Only a test tool gives it so far. */
  readonly ethereal?: true;
}
export interface Build {
  readonly slots: Readonly<Record<WearSlot, SlotBuild | null>>;
  /** Health that the hearts add. */
  readonly health: number;
  /** For the grudge that anything this person does builds. */
  readonly grudge: number;
  /** The two slots that a Buckle joins. */
  readonly buckled: readonly [WearSlot, WearSlot] | null;
  /** Only while other rules are tried, see BETWEEN in patchwork.ts. */
  readonly moments: readonly Moment[];
}
/** Called when someone's piece in this slot has done its thing: a combo has ended, a shield has stopped a whole blow, a dash is over, a spell is thrown. */
export const USED: ((adventure: Adventure, player: Player, slot: WearSlot) => void)[] = [];
export const used = (adventure: Adventure, player: Player, slot: WearSlot) => { for (const heard of USED) heard(adventure, player, slot); };
/** Changes what someone's board does for a moment. */
export const FOR_NOW: ((adventure: Adventure, player: Player, build: Build) => Build)[] = [];

/** Boards for level 4 with 5 pockets, about where people meet the Wartlock, to try things with. The item list has their pictures. */
const LAID = {
  tank: { name: 'Tank', patch: [4, 2, 1], pieces: [
    ['thorn_sword', 1, 1, 1], ['acorn_shield', 2, 3, 0], ['leather_boots', 6, 3, 1], ['lightning_pendant', 3, 0, 3], ['buckle', 2, 2, 1],
    ['quick_feather', 3, 2, 1], ['acorn_rattle', 4, 1, 2], ['bluebell', 5, 1, 3], ['cloth_heart', 4, 2, 0], ['cloth_heart', 4, 3, 0]] },
  healer: { name: 'Healer', patch: [5, 2, 0], pieces: [
    ['bloom_staff', 4, 3, 3], ['glow_lantern', 4, 5, 2], ['leather_boots', 0, 2, 2], ['life_pendant', 6, 4, 3], ['buckle', 4, 4, 3],
    ['root_knot', 6, 2, 1], ['quick_feather', 5, 2, 1], ['firefly', 4, 2, 1], ['bramble_thorn', 5, 6, 3], ['bluebell', 2, 2, 3, 1]] },
  sickle: { name: 'Sickle healer', patch: [4, 2, 0], pieces: [
    ['harvest_sickle', 3, 3, 0], ['glow_lantern', 6, 2, 1], ['leather_boots', 0, 5, 0], ['life_pendant', 2, 4, 0], ['buckle', 5, 3, 0],
    ['root_knot', 2, 3, 0], ['balm_leaf', 3, 2, 1], ['bramble_thorn', 4, 2, 1], ['quick_feather', 5, 2, 0], ['cloth_heart', 3, 1, 0]] },
  damage: { name: 'Damage', patch: [5, 6, 0], pieces: [
    ['thorn_sword', 4, 5, 3], ['leather_boots', 0, 4, 0], ['lightning_pendant', 5, 4, 3],
    ['root_knot', 5, 6, 3], ['firefly', 6, 6, 3], ['bramble_thorn', 6, 4, 1], ['quick_feather', 3, 5, 0], ['cloth_heart', 4, 4, 0]] },
  fire: { name: 'Fire sword', patch: [5, 6, 0], pieces: [
    ['thorn_sword', 4, 5, 3], ['leather_boots', 0, 4, 0], ['fire_pendant', 5, 4, 1],
    ['root_knot', 5, 6, 3], ['firefly', 6, 6, 3], ['bramble_thorn', 6, 4, 1], ['quick_feather', 3, 5, 0], ['cloth_heart', 4, 4, 0]] },
  alone: { name: 'On your own', patch: [4, 3, 0], pieces: [
    ['thorn_sword', 4, 4, 1], ['acorn_shield', 1, 4, 0], ['leather_boots', 3, 5, 3], ['life_pendant', 5, 5, 3], ['buckle', 3, 4, 2],
    ['root_knot', 6, 5, 3], ['quick_feather', 4, 3, 1], ['bramble_thorn', 5, 3, 1], ['balm_leaf', 0, 4, 0], ['cloth_heart', 4, 5, 0]] },
} as const;
export type BoardId = keyof typeof LAID;
export const BOARDS: Readonly<Record<BoardId, { readonly name: string }>> = LAID;
const isBoardId = (value: unknown): value is BoardId => typeof value === 'string' && Object.hasOwn(LAID, value);
/** One of them as a board. Its pockets are where its charms are. */
export function laidBoard(id: BoardId): Board {
  const { patch: [x, y, turn], pieces } = LAID[id], board = unpack({ patch: [x, y, turn], spaces: [], pieces })!, under = coveredBy(PATCH, board.patch).map(c => keyOf(...c));
  const spaces = board.pieces.filter(p => !pieceOf(p.item)!.free).flatMap(cellsOf).filter(c => !under.includes(keyOf(...c)));
  return { ...board, spaces };
}

const PLAIN = { element: null, stronger: 1, quicker: 1, bigger: 1, grudge: 1, twice: false, mends: false } as const;
/** What a board comes to with this on. */
export function buildFrom(board: Board, worn: Worn): Build {
  const { cores, health, grudge, buckled, moments } = work(board), passes = worn.pendant ? ELEMENTS[worn.pendant] ?? null : null;
  const slot = (id: WearSlot): SlotBuild | null => {
    const item = worn[id], core = cores[id];
    if (!item) return null;
    if (core?.item !== item) return { ...PLAIN, item, element: ELEMENTS[item] ?? null };
    const { stronger, quicker, bigger, twice, mends } = core;
    return { item, element: core.element ? passes : null, stronger, quicker, bigger, grudge: core.grudge, twice, mends };
  };
  return { slots: { weapon: slot('weapon'), offhand: slot('offhand'), boots: slot('boots'), pendant: slot('pendant') }, health, grudge, buckled, moments };
}
/** Whose Life Pendant is melded into their main hand, to try that. */
const melded = new WeakSet<Player>();
const BLADES: ReadonlySet<ItemId> = new Set<ItemId>(['thorn_sword', 'moonsliver', 'harvest_sickle', 'acorn_maul', 'bellringer', 'edelweiss_spear']);
const made = new WeakMap<Player, { board: Board; worn: Worn; meld: boolean; version: number; build: Build }>();
/** What someone's gear and board do right now. */
export function buildOf(adventure: Adventure, player: Player): Build {
  const worn = wornBy(adventure, player), board = boardOf(adventure, player), meld = melded.has(player), last = made.get(player), now = (build: Build) => FOR_NOW.reduce((b, change) => change(adventure, player, b), build);
  if (last && last.board === board && last.worn === worn && last.meld === meld && last.version === BETWEEN.version) return now(last.build);
  const plain = buildFrom(board, worn), { weapon } = plain.slots;
  const build = meld && weapon?.element === 'life' && BLADES.has(weapon.item) ? { ...plain, slots: { ...plain.slots, weapon: { ...weapon, ethereal: true as const } } } : plain;
  made.set(player, { board, worn, meld, version: BETWEEN.version, build });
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
      adventure.say(player, 'You have every piece, and 11 pockets.');
      return;
    }
    if (board === null) { liftPockets(adventure, player, null); lay(adventure, player, { ...NEW_BOARD, pieces: boardOf(adventure, player).pieces.filter(p => wornIn(p.item)) }); adventure.say(player, 'Your patchwork is empty again.'); return; }
    if (!isBoardId(board)) return;
    const laid = laidBoard(board), missing: Partial<Record<ItemId, number>> = bag.needle ? {} : { needle: 1 };
    for (const { item } of laid.pieces) { const wanted = laid.pieces.filter(p => p.item === item).length, have = bag[item] ?? 0; if (wanted > have) missing[item] = wanted - have; }
    if (Object.keys(missing).length) adventure.give(player, missing);
    liftPockets(adventure, player, PATCH.length + laid.spaces.length);
    lay(adventure, player, laid);
    adventure.say(player, meld === true ? 'Your sword is ethereal. Swing it at your friends to heal them.' : `Your patchwork: ${BOARDS[board].name}.`);
  },
};
