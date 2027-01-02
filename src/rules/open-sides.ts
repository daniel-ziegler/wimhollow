// On trial, only on the page /?test=rest&item=open-sides: some patches connect only on certain sides. Two things that touch are sewn together where both have an open side, and a folded side connects to nothing.
// The normal patchwork knows nothing of this: these pieces have sizes and sides of their own here, and nothing of it is saved or fought with.
import type { ItemId } from './items';
import { WAYS, type Cell } from './patchwork';

/** What a side of a patch does. takes, gives: the two ends of one that has a direction. open: it connects, and it doesn't matter which side it is. */
export type Side = 'open' | 'takes' | 'gives' | 'closed';
type Sides = readonly [right: Side, down: Side, left: Side, up: Side];
/** says: what it does for whatever it is sewn to, by the kind of side. */
export interface SidedInfo { readonly name: string; readonly cells: readonly Cell[]; readonly sides: Sides; readonly gear?: true; readonly says: { readonly [S in Side]?: string } }
const one: readonly Cell[] = [[0, 0]], corner: readonly Cell[] = [[0, 0], [1, 0], [0, 1]], long: readonly Cell[] = [[0, 0], [1, 0]], tall: readonly Cell[] = [[0, 0], [0, 1], [0, 2]], ALL: Sides = ['open', 'open', 'open', 'open'], THROUGH: Sides = ['gives', 'closed', 'takes', 'closed'];
/** Before they are turned, whatever has a direction points to the right. */
export const SIDED = {
  moonsliver: { name: 'Silver Sword', cells: tall, sides: ALL, gear: true, says: { open: 'is sewn to' } },
  leather_boots: { name: 'Woven Boots', cells: long, sides: ALL, gear: true, says: { open: 'are sewn to' } },
  blue_pendant: { name: 'Blue Spirit Pendant', cells: one, sides: ALL, gear: true, says: { open: 'is sewn to' } },
  quick_feather: { name: 'Quick Feather', cells: long, sides: THROUGH, says: { gives: 'its tip speeds up', takes: 'its frayed end slows down' } },
  firecracker: { name: 'Seed Pod', cells: one, sides: THROUGH, says: { takes: 'its fuse is lit by', gives: 'its seeds set off' } },
  woodpecker: { name: 'Woodpecker', cells: one, sides: THROUGH, says: { takes: 'its tail counts the hits of', gives: 'its beak sets off' } },
  echo_shell: { name: 'Echo Shell', cells: one, sides: ['gives', 'closed', 'closed', 'closed'], says: { gives: 'its mouth repeats' } },
  spirit_bolt: { name: 'Spirit Bolt', cells: one, sides: ['open', 'closed', 'open', 'closed'], says: { open: 'is cast by' } },
  ladybird: { name: 'Ladybird', cells: one, sides: ALL, says: { open: 'strengthens' } },
  cloth_heart: { name: 'Cloth Heart', cells: one, sides: ALL, says: { open: 'grows with' } },
  fire_patch: { name: 'Lesser Fire Patch', cells: one, sides: ALL, says: { open: 'sets fire to' } },
  lucky_penny: { name: 'Lucky Penny', cells: one, sides: ALL, says: { open: 'brings luck to' } },
} as const satisfies { readonly [I in ItemId]?: SidedInfo };
/** More of them for the board that people fight with (new-board.ts). The page with the open sides doesn't have these. */
export const MORE = {
  cloud_staff: { name: 'Silver Wand', cells: tall, sides: ALL, gear: true, says: {} },
  silver_shield: { name: 'Silver Shield', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], sides: ALL, gear: true, says: {} },
  healing_patch: { name: 'Healing Light', cells: one, sides: ALL, says: {} },
  turtle: { name: 'Turtle', cells: one, sides: ALL, says: {} },
  black_cat: { name: 'Black Cat', cells: one, sides: ALL, says: {} },
  queen_bee: { name: 'Queen Bee', cells: one, sides: ALL, says: {} },
  mosquito: { name: 'Mosquito', cells: one, sides: ALL, says: {} },
  candle: { name: 'Candle', cells: one, sides: ALL, says: {} },
  crow_feather: { name: 'Crow Feather', cells: one, sides: ALL, says: {} },
  shadow_patch: { name: 'Lesser Shadow Patch', cells: one, sides: ALL, says: {} },
  radiance_patch: { name: 'Lesser Radiance Patch', cells: one, sides: ALL, says: {} },
  siphon: { name: 'Siphon', cells: one, sides: THROUGH, says: {} },
  twin_cherry: { name: 'Twin Cherry', cells: long, sides: THROUGH, says: {} },
  beehive: { name: 'Beehive', cells: corner, sides: ALL, says: {} },
  frog: { name: 'Frog', cells: one, sides: ALL, says: {} },
  magpie_nest: { name: 'Magpie Nest', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], sides: ALL, says: {} },
  hot_coal: { name: 'Hot Coal', cells: corner, sides: ALL, says: {} },
  night_owl: { name: 'Night Owl', cells: one, sides: ALL, says: {} },
  sunflower: { name: 'Sunflower', cells: long, sides: ALL, says: {} },
  bird_bath: { name: 'Bird Bath', cells: one, sides: ALL, says: {} },
  star_lantern: { name: 'Star Lantern', cells: one, sides: ALL, says: {} },
  clover_heart: { name: 'Clover Heart', cells: one, sides: ALL, says: {} },
  firefly_heart: { name: 'Firefly Heart', cells: one, sides: ALL, says: {} },
  dove_heart: { name: 'Dove Heart', cells: one, sides: ALL, says: {} },
  heavy_heart: { name: 'Heavy Heart', cells: one, sides: ALL, says: {} },
  thorn_heart: { name: 'Thorn Heart', cells: one, sides: ALL, says: {} },
  raven_heart: { name: 'Raven Heart', cells: one, sides: ALL, says: {} },
} as const satisfies { readonly [I in ItemId]?: SidedInfo };
export type SidedId = keyof typeof SIDED | keyof typeof MORE;
const ALL_OF: Readonly<Record<SidedId, SidedInfo>> = { ...SIDED, ...MORE };
export const isSidedId = (id: ItemId): id is SidedId => Object.hasOwn(ALL_OF, id);
export const infoOf = (id: SidedId): SidedInfo => ALL_OF[id];
/** Whether any of its sides is folded. */
export const isSided = (id: SidedId) => infoOf(id).sides.includes('closed');

/** x, y: where its first square lies. turn: quarter turns clockwise. */
export interface Lying { readonly id: SidedId; readonly x: number; readonly y: number; readonly turn: number }
const turned = ([x, y]: Cell, turn: number): Cell => (turn % 4 ? turned([-y, x], turn % 4 - 1) : [x, y]);
export const squaresOf = ({ id, x, y, turn }: Lying): Cell[] => infoOf(id).cells.map(c => { const [dx, dy] = turned(c, turn); return [x + dx, y + dy]; });
/** What its side that looks this way on the board does. */
export const sideOf = ({ id, turn }: Lying, way: number): Side => infoOf(id).sides[(way - turn + 4) % 4]!;
/** Turned once around the square with this number, which stays where it is. */
export function turnedOnce(p: Lying, square = 0): Lying {
  const [px, py] = squaresOf(p)[square]!, next = { ...p, turn: (p.turn + 1) % 4 }, [nx, ny] = squaresOf(next)[square]!;
  return { ...next, x: next.x + px - nx, y: next.y + py - ny };
}
/** Every stretch of edge where two pieces touch, once. x, y and way: from the square of the first. sewn: whether both sides are open there. */
export interface Touch { readonly from: number; readonly to: number; readonly x: number; readonly y: number; readonly way: number; readonly sewn: boolean }
export function touches(pieces: readonly Lying[]): Touch[] {
  const at = new Map(pieces.flatMap((p, i) => squaresOf(p).map(([x, y]) => [`${x} ${y}`, i] as const)));
  return pieces.flatMap((p, from) => squaresOf(p).flatMap(([x, y]) => WAYS.flatMap(([dx, dy], way) => {
    const to = at.get(`${x + dx} ${y + dy}`);
    return to === undefined || to <= from ? [] : [{ from, to, x, y, way, sewn: sideOf(p, way) !== 'closed' && sideOf(pieces[to]!, (way + 2) % 4) !== 'closed' }];
  })));
}
