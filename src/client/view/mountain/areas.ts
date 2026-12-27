// The six areas around the first part of the mountain: old bridges between peaks, larches, hot springs, firs, crystals and a lake. Each is an island in the mist, painted ahead like the rest (concept/biome-*.js),
// with pictures of its own that load once you come near. Old stone bridges join them, and where people can walk is in rules/mountain-room.json with everything else.
import type { Bed } from './flowers';
import list from './areas.json';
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
/** How much further up the screen something looks for each tile that it is higher, in tiles along the ground. */
export const RISE = COS / SIN;

/** The lake's round parts, roughly, and the pools: for the small map. */
const LAKE = [[140.8, -6.4, 10.6, 7.3], [150.5, -1.6, 5.8, 4]] as const;
const WET = [...LAKE, ...AREAS.flatMap(({ water }) => water?.pools ?? [])];
export const waterIn = (u: number, v: number) => u > 50 && WET.some(([a, b, r, q]) => Math.hypot((u - a!) / r!, (v - b!) / q!) < 1);
