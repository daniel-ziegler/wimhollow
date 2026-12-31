// The six areas around the first part of the mountain: old bridges between peaks, larches, hot springs, firs, crystals and a lake. Each is an island in the mist, painted ahead like the rest (concept/biome-*.js),
// with pictures of its own that load once you come near. Old stone bridges join them, and where people can walk is in rules/mountain-room.json with everything else.
import type { Bed } from './flowers';
import list from './areas.json';
import climb from './climb.json';
import drifts from './drifts.json';
import { PRETTIER } from '../prettier';
import type { WorldMap } from '../../../rules/map';
import type { Sheet } from './picture';
import { COS, SIN } from './picture';
import type { Forest } from './trees';

const FILES: Record<string, string> = import.meta.glob('./pictures/*/*.webp', { eager: true, query: '?url', import: 'default' });
type Listed = { at: Omit<Sheet, 'name'>; flowers: Omit<Bed, 'file'>; trees: Omit<Bed, 'file'>; water?: Water };
/** pools: right and down, half as wide and deep, and how high. falls: right, down, how high the water is they fall into, how wide, and which way that is. */
interface Water { readonly pools: readonly (readonly number[])[]; readonly falls: readonly (readonly number[])[] }
export interface MountainArea extends Sheet { readonly flowers: Bed; readonly trees: Forest; readonly water: Water | null }

export const fileOf = (sheet: string, picture: string) => FILES[`./pictures/${sheet}/${picture}.webp`];
export const AREAS: readonly MountainArea[] = Object.entries(list as unknown as Record<string, Listed>).map(([name, { at, flowers, trees, water }]) => ({
  name, ...at, flowers: { ...flowers, file: fileOf(name, 'flowers')! }, trees: { px: trees.px, pages: [{ ...trees, file: fileOf(name, 'trees')! }] }, water: water ?? null,
}));
/** What the packer of the larger mountain writes down (concept/pack-climb.py): one picture for each kind of plant, and where each stands. */
type Kinds = { px: number; wide: number; high: number; kinds: number[][]; plants: number[][] };
type Raised = { at: Omit<Sheet, 'name'> & { y: number }; flowers?: Kinds; trees?: Kinds; water?: Water };
const single = (kinds?: Kinds): Omit<Bed, 'file'> => (kinds ? { px: kinds.px, wide: kinds.wide, high: kinds.high, plants: kinds.plants.map(([u, v, y, kind]) => [u!, v!, y!, ...kinds.kinds[kind!]!]) } : { px: 64, wide: 1, high: 1, plants: [] });
/** More flowers for an area, made of the small pictures that it has already (concept/drifts.py). They stand among the others, from the back to the front. */
const withDrifts = (name: string, flowers?: Kinds): Kinds | undefined => (flowers && name === 'springs' && PRETTIER.springs ? { ...flowers, plants: [...flowers.plants, ...drifts.springs].sort((a, b) => a[1]! - b[1]!) } : flowers);
let raised: readonly MountainArea[] | null = null;
/** The areas of the larger mountain, which is one climb: they lie at different heights, and most are joined by steps. */
const climbAreas = () => raised ??= Object.entries(climb as unknown as Record<string, Raised>).map(([name, { at, flowers, trees, water }]) => {
  const sheet = `climb-${name}`, wood = single(trees);
  return { name: sheet, ...at, flowers: { ...single(withDrifts(name, flowers)), file: fileOf(sheet, 'flowers') ?? '' }, trees: { px: wood.px, pages: trees ? [{ ...wood, file: fileOf(sheet, 'trees')! }] : [] }, water: water ?? null };
});
export const areasOf = ({ mountain }: Pick<WorldMap, 'mountain'>): readonly MountainArea[] => (mountain === 'climb' ? climbAreas() : AREAS);
/** Every tree of the areas on the mountain, for the map: where it stands in the mountain's own tiles, and how wide it is. */
export const woodsOn = (map: Pick<WorldMap, 'mountain'>) => areasOf(map).map(({ name, trees }) => ({ area: name.replace('climb-', ''), trees: trees.pages.flatMap(page => page.plants.map(([u, v, , , , wide]) => ({ u: u!, v: v!, wide: wide! / trees.px }))) }));
/** How much further up the screen something looks for each tile that it is higher, in tiles along the ground. */
export const RISE = COS / SIN;

/** The lake's round parts, roughly, and the pools: for the small map. */
const LAKE = [[140.8, -6.4, 10.6, 7.3], [150.5, -1.6, 5.8, 4]] as const;
const WET = { islands: [...LAKE, ...AREAS.flatMap(({ water }) => water?.pools ?? [])], climb: null as readonly (readonly number[])[] | null };
export const waterIn = (map: WorldMap, u: number, v: number) => (map.mountain === 'climb' ? WET.climb ??= climbAreas().flatMap(({ water }) => water?.pools ?? []) : u > 50 ? WET.islands : []).some(([a, b, r, q]) => Math.hypot((u - a!) / r!, (v - b!) / q!) < 1);
