// What makes a planter better, in worlds with gear: a frame that some plants are at home in, an arch on top of it, and the trinkets that hang from its corners. All of it is put on in place, and all planters of a garden plot or a row always have the same.
import type { CropId } from './crops';
import type { ItemId, Items } from './items';
import type { Thing } from './things';

/** Saved with every planter, so never rename one. */
export type HomeId = 'forest' | 'hollow' | 'mountain';
export interface Home { name: string; frame: ItemId; arch: ItemId; /** These grow faster in it. */ loves: readonly CropId[] }
export const HOMES: Readonly<Record<HomeId, Home>> = {
  forest: { name: 'Forest', frame: 'forest_frame', arch: 'forest_arch', loves: ['dewberry', 'starberry', 'unicorn_carrot', 'acorn_squash', 'elderberry', 'bellsquash', 'gem'] },
  hollow: { name: 'Hollow', frame: 'hollow_frame', arch: 'hollow_arch', loves: ['glowcap', 'moonmorel', 'bilberry', 'buckwheat', 'heartbeet'] },
  mountain: { name: 'Mountain', frame: 'mountain_frame', arch: 'mountain_arch', loves: ['cloudberry', 'edelweiss'] },
};
export const HOME_IDS = Object.keys(HOMES) as HomeId[];
/** How much faster what a planter loves grows in it. Whatever makes growing faster adds up. */
export const AT_HOME = 0.5;
export const homeOf = ({ state }: Thing): HomeId | null => (HOME_IDS.includes(state.home as HomeId) ? state.home as HomeId : null);
export const loves = (planter: Thing, crop: CropId): boolean => { const home = homeOf(planter); return home !== null && HOMES[home].loves.includes(crop); };
/** 0 without a frame, 1 with one, 2 with an arch too. That is also how many trinkets it holds. */
export const stepOfPlanter = (planter: Thing): 0 | 1 | 2 => (homeOf(planter) ? planter.state.arch ? 2 : 1 : 0);

/** What hangs from a corner. Two of the same do no more than one. Every number is a first guess. Saved with planters, so never rename one. */
export const TRINKETS = {
  /** Everything grows this much faster. */
  sun_catcher: { faster: 0.5 },
  /** So many times as fast at night, and as usual by day. */
  moonlight: { night: 3 },
  /** Each harvest also brings fruit of another kind that grows right beside it: the fewest that one picking of it gives. reach: how near its middle is, in tiles. */
  butterfly: { reach: 1.6 },
  /** So many times the chance of a starlit fruit. */
  falling_star: { starlit: 2 },
  /** Takes so many times as long, and gives so many times as much. */
  tortoise: { slower: 2, more: 2 },
  /** Raiders leave what grows here alone. */
  scarecrow: {},
  /** This part of all harvests gives so many times as much. */
  giant_melon: { chance: 1 / 8, more: 3 },
} as const satisfies { readonly [I in ItemId]?: object };
export type TrinketId = keyof typeof TRINKETS;
export const TRINKET_IDS = Object.keys(TRINKETS) as TrinketId[];
export const isTrinket = (value: unknown): value is TrinketId => typeof value === 'string' && Object.hasOwn(TRINKETS, value);
/** The left one first. */
export const trinketsOn = ({ state }: Thing): TrinketId[] => [state.left, state.right].filter(isTrinket);
export const hangsOn = (planter: Thing, trinket: TrinketId): boolean => planter.state.left === trinket || planter.state.right === trinket;

/** Planters in a row, all of one bed like a garden plot. Each has `long`, how many there are, and `nth`, which it is, counted toward +x or, with this `turn`, toward +z. */
export const ROWS = { planter_row: 3, long_planter: 6 } as const satisfies { readonly [I in ItemId]?: number };
export type RowId = keyof typeof ROWS;
export const ROW_IDS = Object.keys(ROWS) as RowId[];
export const isRow = (item: ItemId): item is RowId => Object.hasOwn(ROWS, item);
export const DOWN_ROW = 3;
/** The item that puts it on the ground, all of its bed. */
export const itemOf = ({ state }: Thing): ItemId => (state.long ? ROW_IDS.find(id => ROWS[id] === state.long)! : state.bed ? 'garden_plot' : 'planter');
/** Which half of its bed a square is in, for planting one half and then the other: a garden plot has two squares in each and a long planter three. Anything smaller is one piece. */
export const halfOf = ({ state }: Thing): 0 | 1 => (state.long ? (Number(state.long) > 3 && Number(state.nth) >= Number(state.long) / 2 ? 1 : 0) : state.bed && Number(state.turn) > 1 ? 1 : 0);
/** How many frames or arches it takes: one for each two squares. */
export const fitsMany = ({ state }: Thing): number => Math.ceil((state.long ? Number(state.long) : state.bed ? 4 : 1) / 2);
/** Which side of the whole planter a trinket hangs at, as people see it. */
export type Side = 'left' | 'right';
export const isSide = (value: unknown): value is Side => value === 'left' || value === 'right';
/** Whether that corner is on this square of it. */
export function hasCorner({ state }: Thing, side: Side): boolean {
  const turn = Number(state.turn);
  if (state.long) return Number(state.nth) === ((side === 'left') === (turn === 0) ? 0 : Number(state.long) - 1);
  return !state.bed || turn === (side === 'left' ? 1 : 3);
}
/** Whether a trinket can hang there: the right corner needs an arch. */
export const canHang = (planter: Thing, side: Side): boolean => stepOfPlanter(planter) > (side === 'left' ? 0 : 1);

export interface PlanterChange { home?: HomeId; arch?: 0 | 1; left?: TrinketId | ''; right?: TrinketId | '' }
/** What putting this item on changes, what comes back into the bag for it, or why it can't go on. A larger one takes more frames or arches (`fitsMany`), and still one trinket. */
export function fitting(planter: Thing, item: ItemId): { change: PlanterChange; takes: number; back: Items } | { why: string } | null {
  const plot = fitsMany(planter), home = homeOf(planter), step = stepOfPlanter(planter);
  const framed = HOME_IDS.find(id => HOMES[id].frame === item), arched = HOME_IDS.find(id => HOMES[id].arch === item);
  if (framed) {
    if (home === framed) return { why: 'it has this frame already' };
    if (step === 2) return { why: `it has a ${HOMES[home!].name} Arch` };
    return { change: { home: framed }, takes: plot, back: home ? { [HOMES[home].frame]: plot } : {} };
  }
  if (arched) return home !== arched ? { why: `it needs a ${HOMES[arched].name} Frame first` } : step === 2 ? { why: 'it has this arch already' } : { change: { arch: 1 }, takes: plot, back: {} };
  if (!isTrinket(item)) return null;
  if (!step) return { why: 'a trinket needs a planter with a frame' };
  if (hangsOn(planter, item)) return { why: 'one of these hangs here already' };
  const [left, right] = [planter.state.left, planter.state.right].map(t => (isTrinket(t) ? t : null));
  if (!left) return { change: { left: item }, takes: 1, back: {} };
  if (step === 1) return { change: { left: item }, takes: 1, back: { [left]: 1 } };
  // On an arch the one that hangs there the longest makes room.
  return right ? { change: { left: right, right: item }, takes: 1, back: { [left]: 1 } } : { change: { right: item }, takes: 1, back: {} };
}
/** Everything that is on it, for whoever packs it up. */
export function fittedOn(planter: Thing): Items {
  const plot = fitsMany(planter), home = homeOf(planter);
  return { ...(home && { [HOMES[home].frame]: plot, ...(planter.state.arch && { [HOMES[home].arch]: plot }) }), ...Object.fromEntries(trinketsOn(planter).map(t => [t, 1])) };
}
/** What goes onto a planter. */
export const FITS: readonly ItemId[] = [...HOME_IDS.flatMap(id => [HOMES[id].frame, HOMES[id].arch]), ...TRINKET_IDS];

/** Rare finds in the garden, on top of what a plant gives. A starlit fruit shows on the plant as soon as it is ripe, and an heirloom seed falls out when it is picked. */
export const STARLIT = {
  /** The chance for a plant that takes at least a day of the game. One that is faster has a smaller one. */ chance: 1 / 20,
  /** For one that was watered every day. */ watered: 1 / 12,
  /** For a golden plant. */ golden: 1 / 3,
} as const;
/** The chance of an heirloom seed by hand and with each sickle. Boots of clover make it likelier (CLOVER in mining.ts), and so does luck from food. */
export const HEIRLOOM = { hand: 1 / 400, harvest_sickle: 1 / 330, whet_amber: 1 / 260, whet_silver: 1 / 200 } as const;
