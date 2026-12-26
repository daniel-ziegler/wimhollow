// The one answer to what somebody's patchwork board does. Everything about fighting and healing asks buildOf() and never looks at the board itself.
// Until there is a real board, people choose one of the ready-made ones with the test tools. They are only kept until the world restarts.
import type { Adventure } from '../adventure';
import { itemInfo, type ItemId, type WearSlot } from '../items';
import type { Player } from '../world';
import type { Feature } from './feature';
import { wearAll, wornBy } from './gear';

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
}
export interface Build {
  readonly slots: Readonly<Record<WearSlot, SlotBuild | null>>;
  /** Health that the hearts add. */
  readonly health: number;
  /** For the grudge that anything this person does builds. */
  readonly grudge: number;
  /** The two slots that a Buckle joins. */
  readonly buckled: readonly [WearSlot, WearSlot] | null;
}

type Links = Partial<Omit<SlotBuild, 'item'>>;
interface Board { name: string; wears: Partial<Record<WearSlot, ItemId>>; links: Partial<Record<WearSlot, Links>>; health?: number; grudge?: number; buckled?: Build['buckled'] }
/** The boards for level 4 with 5 pockets, about where people meet the Wartlock. The item list has their pictures. */
export const BOARDS = {
  tank: {
    name: 'Tank', wears: { weapon: 'thorn_sword', offhand: 'acorn_shield', boots: 'leather_boots', pendant: 'lightning_pendant' },
    links: { weapon: { element: 'lightning', grudge: 1.2 }, offhand: { quicker: 1.2 } }, health: 40, grudge: 1.2, buckled: ['weapon', 'offhand'],
  },
  healer: {
    name: 'Healer', wears: { weapon: 'bloom_staff', offhand: 'glow_lantern', boots: 'leather_boots', pendant: 'life_pendant' },
    links: { weapon: { element: 'life', stronger: 1.3, quicker: 1.2 }, offhand: { stronger: 1.2 } }, grudge: 0.8, buckled: ['weapon', 'offhand'],
  },
  sickle: {
    name: 'Sickle healer', wears: { weapon: 'harvest_sickle', offhand: 'glow_lantern', boots: 'leather_boots', pendant: 'life_pendant' },
    links: { weapon: { element: 'life', stronger: 1.2, mends: true }, offhand: { quicker: 1.2 } }, health: 20, buckled: ['weapon', 'offhand'],
  },
  damage: {
    name: 'Damage', wears: { weapon: 'thorn_sword', boots: 'leather_boots', pendant: 'lightning_pendant' },
    links: { weapon: { element: 'lightning', stronger: 1.5, quicker: 1.2 } }, health: 20,
  },
  fire: {
    name: 'Fire sword', wears: { weapon: 'thorn_sword', boots: 'leather_boots', pendant: 'fire_pendant' },
    links: { weapon: { element: 'fire', stronger: 1.5, quicker: 1.2 } }, health: 20,
  },
  alone: {
    name: 'On your own', wears: { weapon: 'thorn_sword', offhand: 'acorn_shield', boots: 'leather_boots', pendant: 'life_pendant' },
    links: { weapon: { element: 'life', stronger: 1.2, quicker: 1.2 }, offhand: { mends: true } }, health: 20, buckled: ['weapon', 'offhand'],
  },
} as const satisfies Record<string, Board>;
export type BoardId = keyof typeof BOARDS;
const isBoardId = (value: unknown): value is BoardId => typeof value === 'string' && Object.hasOwn(BOARDS, value);

const chosen = new WeakMap<Adventure, Map<string, Board>>();
const boardOf = (adventure: Adventure, player: Player) => chosen.get(adventure)?.get(adventure.key(player));

/** What someone's gear and board do right now. */
export function buildOf(adventure: Adventure, player: Player): Build {
  const worn = wornBy(adventure, player), board = boardOf(adventure, player);
  const slot = (id: WearSlot): SlotBuild | null => {
    const item = worn[id];
    // The links of a ready-made board only count for the pieces it was made for.
    return item && { item, element: ELEMENTS[item] ?? null, stronger: 1, quicker: 1, bigger: 1, grudge: 1, twice: false, mends: false, ...(board?.wears[id] === item && fits(board, worn) && board.links[id]) };
  };
  const { buckled } = board ?? {};
  return {
    slots: { weapon: slot('weapon'), offhand: slot('offhand'), boots: slot('boots'), pendant: slot('pendant') },
    health: board?.health ?? 0, grudge: board?.grudge ?? 1,
    buckled: buckled?.every(id => worn[id] && worn[id] === board!.wears[id]) ? buckled : null,
  };
}
/** Without its pendant a board has no element to pass on. */
const fits = (board: Board, worn: Readonly<Record<WearSlot, ItemId | null>>) => worn.pendant === (board.wears.pendant ?? null);

export const build: Feature = {
  gear: true,
  /** board: a ready-made one, with everything on it. null: none. */
  ask(adventure, player, { board }) {
    if (!adventure.testing) return;
    const mine = chosen.get(adventure) ?? chosen.set(adventure, new Map()).get(adventure)!;
    if (board === null) { mine.delete(adventure.key(player)); adventure.say(player, 'Your board is empty again.'); return; }
    if (!isBoardId(board)) return;
    const { name, wears }: Board = BOARDS[board], bag = adventure.bag(player);
    mine.set(adventure.key(player), BOARDS[board]);
    for (const item of Object.values(wears)) if (!bag[item]) adventure.give(player, { [item]: 1 });
    wearAll(adventure, player, wears);
    adventure.say(player, `Your board: ${name}. ${Object.values(wears).map(item => itemInfo(item).name).join(', ')}.`);
  },
};
