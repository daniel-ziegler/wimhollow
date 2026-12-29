// What grows in planters, in worlds with gear: how long it takes, what it gives, and what water does. The server and the browser both work with this.
import { bestTool, type ItemId, type Items } from './items';
import type { Thing, ThingKind } from './things';
import { afterBoth, nightIn, ROUND_MS } from './daytime';
import { AT_HOME, hangsOn, homeOf, HOMES, loves, STARLIT, TRINKETS, type HomeId } from './planters';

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
  /** It loves the dark, as mushrooms and truffles do: it grows day and night under a shade cover, and without one only at night. Nothing else grows under a cover. */
  shade?: true;
  /** It only grows in a planter with this frame. */
  only?: HomeId;
}
const DAY = ROUND_MS;
/** Never rename one, because planters are saved with it. The wheel for choosing a seed shows them in this order. The times are in days of the game, of 18 minutes each: from half of one to one and a half, because more felt far too slow in two playtests. None takes longer in a plain planter than its wild patch needs to come back (`wildBack`), and a better planter makes it faster still. */
export const CROPS = {
  dewberry: { seed: 'dewberry_seed', fruit: 'dewberry', grows: 0.75 * DAY, again: 0.5 * DAY, gives: [2, 4], back: 0.1 },
  bellsquash: { seed: 'bellsquash_seed', fruit: 'bellsquash', grows: 0.5 * DAY, gives: [3, 5], back: 1 },
  moonmorel: { seed: 'moonmorel_seed', fruit: 'moonmorel', shade: true, grows: 1.25 * DAY, gives: [3, 5], back: 1 },
  cloudberry: { seed: 'cloudberry_seed', fruit: 'cloudberry', grows: 1 * DAY, again: 0.75 * DAY, gives: [2, 4], back: 0.1 },
  starberry: { seed: 'starberry_seed', fruit: 'starberry', grows: 0.5 * DAY, gives: [3, 5], back: 1 },
  /** As fast and as good as in the grass, see features/plants.ts. */
  gem: { seed: 'gem_seed', fruit: 'glow_gem', grows: 120_000, again: 80_000, gives: [2, 2], back: 0.25 },
  elderberry: { seed: 'elderberry_seed', fruit: 'elderberry', grows: 1.5 * DAY, again: 0.75 * DAY, gives: [2, 4], back: 0.1 },
  lantern_gourd: { seed: 'lantern_gourd_seed', fruit: 'lantern_gourd', grows: 1.5 * DAY, gives: [2, 4], back: 1 },
  acorn_squash: { seed: 'acorn_squash_seed', fruit: 'acorn_squash', grows: 1.25 * DAY, gives: [2, 4], back: 1 },
  unicorn_carrot: { seed: 'unicorn_carrot_seed', fruit: 'unicorn_carrot', grows: 0.75 * DAY, gives: [3, 5], back: 1 },
  bilberry: { seed: 'bilberry_seed', fruit: 'bilberry', grows: 1.25 * DAY, again: 0.5 * DAY, gives: [2, 4], back: 0.1 },
  buckwheat: { seed: 'buckwheat_seed', fruit: 'buckwheat', grows: 0.75 * DAY, gives: [3, 5], back: 1 },
  button_squash: { seed: 'button_squash_seed', fruit: 'button_squash', grows: 1 * DAY, gives: [2, 4], back: 1 },
  heartbeet: { seed: 'heartbeet_seed', fruit: 'heartbeet', grows: 1 * DAY, gives: [3, 5], back: 1 },
  moon_truffle: { seed: 'moon_truffle_seed', fruit: 'moon_truffle', shade: true, grows: 1.5 * DAY, gives: [2, 3], back: 1 },
  // These two lie in the Hollow anyway. Taking one there gives a spore the first time, and then now and again, see features/gathering.ts.
  glowcap: { seed: 'glowcap_seed', fruit: 'glowcap', shade: true, grows: 0.5 * DAY, gives: [3, 5], back: 1 },
  rose_truffle: { seed: 'rose_truffle_seed', fruit: 'rose_truffle', shade: true, grows: 1.5 * DAY, gives: [2, 3], back: 1 },
  /** From the mountain, and at home only in a Mountain Planter. Its seeds come as those spores do. */
  edelweiss: { seed: 'edelweiss_seed', fruit: 'edelweiss', only: 'mountain', grows: 1.5 * DAY, gives: [2, 3], back: 1 },
} as const satisfies Record<string, Crop>;
export type CropId = keyof typeof CROPS;
export const CROP_IDS = Object.keys(CROPS) as CropId[];
/** What only goes into planters. A gem seed goes into the grass too. */
export const PLANTER_SEEDS: readonly ItemId[] = CROP_IDS.filter(id => id !== 'gem').map(id => CROPS[id].seed);
export const isCropId = (value: unknown): value is CropId => typeof value === 'string' && Object.hasOwn(CROPS, value);
export const cropInfo = (id: CropId): Crop => CROPS[id];
/** What loves the dark grows so many times as fast in the nights of an open planter, the only time when it grows there. So it takes about half again as long as under a cover, and not three times. */
export const OPEN_NIGHT = 2;
export const lovesShade = (id: CropId): boolean => !!cropInfo(id).shade;
export const isCovered = ({ state }: Thing): boolean => !!state.cover;
/** Whether this could be planted here: under a shade cover only what loves the dark, and what needs a certain frame only there. */
export const growsHere = (planter: Thing, crop: CropId): boolean => whyNotGrows(planter, crop) === null;
export function whyNotGrows(planter: Thing, crop: CropId): string | null {
  const { only } = cropInfo(crop);
  return isCovered(planter) && !lovesShade(crop) ? 'only mushrooms and truffles grow under a cover' : only && homeOf(planter) !== only ? `it only grows in a planter with a ${HOMES[only].name} Frame` : null;
}
export const cropOf = ({ kind, state }: Thing): CropId | null => (kind === 'planter' && isCropId(state.crop) ? state.crop : null);
export const cropFrom = (seed: ItemId): CropId | null => CROP_IDS.find(id => CROPS[id].seed === seed) ?? null;
/** The kinds of seeds in a bag that grow in this planter. */
export const seedsIn = (bag: Readonly<Items>, planter: Thing): ItemId[] => CROP_IDS.filter(id => growsHere(planter, id)).map(id => CROPS[id].seed).filter(seed => bag[seed]);

/** What a sickle adds to a harvest, for whoever carries one: how often a crop with a single harvest stays and grows on, how often there is one more seed, and how many more fruits each plant gives. By hand such a plant is always used up. A better sickle, as a weapon too, goes to the end of this list with what makes it better. */
export const SICKLES = {
  harvest_sickle: { stays: 0.3, seed: 0.15, more: 1 },
  whet_amber: { stays: 0.55, seed: 0.3, more: 2 },
  whet_silver: { stays: 0.75, seed: 0.45, more: 3 },
} as const satisfies { readonly [I in ItemId]?: { readonly stays: number; readonly seed: number; readonly more: number } };
export type SickleId = keyof typeof SICKLES;
/** The best that someone has. A whetstone is of no use without the sickle. */
export const bestSickle = (bag: Readonly<Items>): SickleId | null => (bag.harvest_sickle ? (Object.keys(SICKLES) as SickleId[]).findLast(id => bag[id])! : null);
/** A plant that stays has only its leaves left: it goes back to this stage. */
export const CUT_TO = 1;

/** The crops that also grow wild, by the kind of thing. Picking one gives `fruit`, and a seed the first time and then this often. back: how soon it is there again at the earliest, see `wildBack`. */
export const WILD = { fruit: 2, seed: 0.25, back: 1.25 * ROUND_MS } as const;
/** How long a wild patch is gone after somebody picked it: a day and a quarter, or as long as the plant takes in a plain planter if that is more, so that growing it at home is always worth it. */
export const wildBack = (crop: CropId) => Math.max(WILD.back, CROPS[crop].grows);
export const WILD_CROPS = {
  wild_dewberry: 'dewberry', wild_bellsquash: 'bellsquash', wild_moonmorel: 'moonmorel', wild_cloudberry: 'cloudberry', wild_starberry: 'starberry',
  wild_elderberry: 'elderberry', wild_lantern_gourd: 'lantern_gourd', wild_acorn_squash: 'acorn_squash', wild_unicorn_carrot: 'unicorn_carrot',
  wild_bilberry: 'bilberry', wild_buckwheat: 'buckwheat', wild_button_squash: 'button_squash', wild_heartbeet: 'heartbeet', wild_moon_truffle: 'moon_truffle',
} as const satisfies Partial<Record<ThingKind, CropId>>;
export type WildKind = keyof typeof WILD_CROPS;
export const WILD_KINDS = Object.keys(WILD_CROPS) as WildKind[];
export const wildCrop = ({ kind }: Thing): CropId | null => (Object.hasOwn(WILD_CROPS, kind) ? WILD_CROPS[kind as WildKind] : null);

/** A crop is ready at this stage. Each stage before it takes a third of `grows`. */
export const RIPE = 3;
export const isRipe = (planter: Thing) => cropOf(planter) !== null && Number(planter.state.stage) >= RIPE;

/** One watering keeps the soil wet for one day in the game. Each day of watering makes a plant this much quicker while its soil is wet, up to `most` days. Without water it grows at its usual pace. */
export const WATER = { lasts: ROUND_MS, quicker: 0.25, most: 4 } as const;
/** How often each pail waters when it is full, and how near the water's edge they fill, in tiles. */
export const PAILS = { pail: 5, pail_lily: 10 } as const, PAIL = { reach: 1.2 } as const;
export type PailId = keyof typeof PAILS;
/** The pail that someone uses, which is the best one they have. */
export const pailOf = (bag: Readonly<Items>) => bestTool(bag, 'pail') as PailId | null;
/** A rain chain: how many mornings it waters its plot after a rainy day, how long after dawn begins, and how near to a plot's middle it has to be put. */
export const RAIN_CHAIN = { mornings: 3, at: 30_000, near: 1.3 } as const;

export interface Wet { /** When the soil dries. */ wet: number; /** Days of watering so far. */ days: number }
/** What decides how fast something grows here: how many times as fast as usual by day and at night. What only grows at night has 0 by day. */
export interface Soil extends Wet { day: number; night: number }
export const isWet = ({ state }: Thing, now: number) => Number(state.wet) > now;
/** For what grows in a planter, or for a crop that would. */
export function soilOf(planter: Thing, crop = cropOf(planter)): Soil {
  const open = crop !== null && lovesShade(crop) && !isCovered(planter), usual = (1 + (crop && loves(planter, crop) ? AT_HOME : 0) + (hangsOn(planter, 'sun_catcher') ? TRINKETS.sun_catcher.faster : 0)) / (hangsOn(planter, 'tortoise') ? TRINKETS.tortoise.slower : 1);
  return { wet: Number(planter.state.wet), days: Number(planter.state.days), day: open ? 0 : usual, night: usual * (open ? OPEN_NIGHT : 1) * (hangsOn(planter, 'moonlight') ? TRINKETS.moonlight.night : 1) };
}
export const isNightly = (soil: Soil) => soil.day === 0;
const pace = ({ days }: Wet) => 1 + WATER.quicker * Math.min(WATER.most, days);
/** How much a plant grows between two times, in milliseconds of growing without water. */
export function grownIn(from: number, to: number, soil: Soil): number {
  const dries = Math.min(to, Math.max(from, soil.wet)), counts = (a: number, b: number) => { const night = nightIn(a, b); return soil.day * (b - a - night) + soil.night * night; };
  return counts(from, dries) * pace(soil) + counts(dries, to);
}
/** When it will have grown this much. */
export function grownAt(from: number, much: number, soil: Soil): number {
  const dries = Math.max(from, soil.wet), most = grownIn(from, dries, soil), after = (start: number, long: number) => afterBoth(start, long, soil.day, soil.night);
  return much <= most ? after(from, much / pace(soil)) : after(dries, much - most);
}
/** How many times faster than usual it grows, as on the longer first trail. */
export const fasterOf = ({ state }: Thing) => Number(state.faster) || 1;
/** When a growing plant will be ready, if nobody waters it again. */
export function ripeAt(planter: Thing): number {
  const crop = cropOf(planter), { stage, until } = planter.state;
  return crop ? grownAt(Number(until), Math.max(0, RIPE - 1 - Number(stage)) * CROPS[crop].grows / RIPE / fasterOf(planter), soilOf(planter)) : Infinity;
}

/** The chance that this plant shines with a starlit fruit when it gets ripe. */
export function starlitChance(planter: Thing): number {
  const crop = cropOf(planter);
  if (!crop) return 0;
  const { grows, again = grows } = cropInfo(crop), whole = Math.min(1, again / DAY), cared = Number(planter.state.days) >= Math.max(1, Math.min(WATER.most, Math.floor(again / DAY)));
  if (planter.state.golden) return STARLIT.golden * whole;
  return (cared ? STARLIT.watered : STARLIT.chance) * whole * (hangsOn(planter, 'falling_star') ? TRINKETS.falling_star.starlit : 1);
}

/** The planters that belong together: the four of a garden plot, or one by itself. */
export function bedOf(things: Iterable<Thing>, planter: Thing): Thing[] {
  const { bed } = planter.state;
  return bed ? [...things].filter(t => t.kind === 'planter' && t.state.bed === bed) : [planter];
}
