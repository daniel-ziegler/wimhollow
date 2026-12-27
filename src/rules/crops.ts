// What grows in planters, in worlds with gear: how long it takes, what it gives, and what water does. The server and the browser both work with this.
import type { ItemId } from './items';
import type { Thing, ThingKind } from './things';
import { ROUND_MS } from './daytime';

export interface Crop {
  seed: ItemId; fruit: ItemId;
  /** From seed to ready, in milliseconds, without water. */
  grows: number;
  /** For one that stays after it was picked: until it is ready again. Without this it is used up. */
  again?: number;
  /** The fewest and most that one picking gives. */
  gives: readonly [number, number];
  /** How often there is a seed too, from 0 to 1. */
  back: number;
}
const MINUTE = 60_000;
/** Never rename one, because planters are saved with it. Planting without a seed in hand takes the first of these that someone has. The times are whole days in the game, of 18 minutes. */
export const CROPS = {
  dewberry: { seed: 'dewberry_seed', fruit: 'dewberry', grows: 54 * MINUTE, again: 36 * MINUTE, gives: [2, 4], back: 0.1 },
  bellsquash: { seed: 'bellsquash_seed', fruit: 'bellsquash', grows: 36 * MINUTE, gives: [3, 5], back: 1 },
  moonmorel: { seed: 'moonmorel_seed', fruit: 'moonmorel', grows: 108 * MINUTE, gives: [3, 5], back: 1 },
  cloudberry: { seed: 'cloudberry_seed', fruit: 'cloudberry', grows: 72 * MINUTE, again: 54 * MINUTE, gives: [2, 4], back: 0.1 },
  starberry: { seed: 'starberry_seed', fruit: 'starberry', grows: 36 * MINUTE, gives: [3, 5], back: 1 },
  /** As fast and as good as in the grass, see features/plants.ts. */
  gem: { seed: 'gem_seed', fruit: 'glow_gem', grows: 120_000, again: 80_000, gives: [2, 2], back: 0.25 },
} as const satisfies Record<string, Crop>;
export type CropId = keyof typeof CROPS;
export const CROP_IDS = Object.keys(CROPS) as CropId[];
export const isCropId = (value: unknown): value is CropId => typeof value === 'string' && Object.hasOwn(CROPS, value);
export const cropInfo = (id: CropId): Crop => CROPS[id];
export const cropOf = ({ kind, state }: Thing): CropId | null => (kind === 'planter' && isCropId(state.crop) ? state.crop : null);
export const cropFrom = (seed: ItemId): CropId | null => CROP_IDS.find(id => CROPS[id].seed === seed) ?? null;

/** The crops that also grow wild, by the kind of thing. Picking one gives `fruit`, and a seed the first time and then this often. It is back after a day. */
export const WILD = { fruit: 2, seed: 0.25, back: ROUND_MS } as const;
export const WILD_CROPS = { wild_dewberry: 'dewberry', wild_bellsquash: 'bellsquash', wild_moonmorel: 'moonmorel', wild_cloudberry: 'cloudberry', wild_starberry: 'starberry' } as const satisfies Partial<Record<ThingKind, CropId>>;
export type WildKind = keyof typeof WILD_CROPS;
export const WILD_KINDS = Object.keys(WILD_CROPS) as WildKind[];
export const wildCrop = ({ kind }: Thing): CropId | null => (Object.hasOwn(WILD_CROPS, kind) ? WILD_CROPS[kind as WildKind] : null);

/** A crop is ready at this stage. Each stage before it takes a third of `grows`. */
export const RIPE = 3;
export const isRipe = (planter: Thing) => cropOf(planter) !== null && Number(planter.state.stage) >= RIPE;

/** One watering keeps the soil wet for one day in the game. Each day of watering makes a plant this much quicker while its soil is wet, up to `most` days. Without water it grows at its usual pace. */
export const WATER = { lasts: ROUND_MS, quicker: 0.25, most: 4 } as const;
/** How often a full pail waters, and how near the water's edge it fills, in tiles. */
export const PAIL = { pours: 5, reach: 1.2 } as const;

export interface Wet { /** When the soil dries. */ wet: number; /** Days of watering so far. */ days: number }
export const isWet = ({ state }: Thing, now: number) => Number(state.wet) > now;
export const wetOf = ({ state }: Thing): Wet => ({ wet: Number(state.wet), days: Number(state.days) });
const pace = ({ days }: Wet) => 1 + WATER.quicker * Math.min(WATER.most, days);
/** How much a plant grows between two times, in milliseconds of growing without water. */
export function grownIn(from: number, to: number, soil: Wet): number {
  const dries = Math.min(to, Math.max(from, soil.wet));
  return (dries - from) * pace(soil) + (to - dries);
}
/** When it will have grown this much. */
export function grownAt(from: number, much: number, soil: Wet): number {
  const wet = Math.max(0, soil.wet - from), most = wet * pace(soil);
  return much <= most ? from + much / pace(soil) : from + wet + much - most;
}
/** How many times faster than usual it grows, as on the longer first trail. */
export const fasterOf = ({ state }: Thing) => Number(state.faster) || 1;
/** When a growing plant will be ready, if nobody waters it again. */
export function ripeAt(planter: Thing): number {
  const crop = cropOf(planter), { stage, until } = planter.state;
  return crop ? grownAt(Number(until), Math.max(0, RIPE - 1 - Number(stage)) * CROPS[crop].grows / RIPE / fasterOf(planter), wetOf(planter)) : Infinity;
}

/** The planters that belong together: the four of a garden plot, or one by itself. */
export function bedOf(things: Iterable<Thing>, planter: Thing): Thing[] {
  const { bed } = planter.state;
  return bed ? [...things].filter(t => t.kind === 'planter' && t.state.bed === bed) : [planter];
}
