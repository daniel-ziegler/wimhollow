// The waterfall at the pond by the start: a bank where the water comes down over ledges, the stream that feeds it, and the spring where that begins.
// People walk up beside it and can go around the spring. The bank is steep, so nobody walks on it. Behind its crest the ground sinks back to the height of
// everything else, which the slanted camera hides, so the rest of the land stays flat.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { CHUNK, noise, type Wild } from './forest';
import type { Scenery, Tile, WorldMap } from './map';

/** Everything here is measured in tiles right and down on the screen, from this place. On newer land all of it stands somewhere else, `Wild.falls` away. */
const MIDDLE = { x: 50.4, z: 68.38 }, RIGHT = { x: 0.7431, z: -0.6691 }, DOWN = { x: 0.6691, z: 0.7431 };
export const fallsAt = (u: number, v: number) => ({ x: MIDDLE.x + RIGHT.x * u + DOWN.x * v, z: MIDDLE.z + RIGHT.z * u + DOWN.z * v });
export const fromFalls = (x: number, z: number) => ({ u: (x - MIDDLE.x) * RIGHT.x + (z - MIDDLE.z) * RIGHT.z, v: (x - MIDDLE.x) * DOWN.x + (z - MIDDLE.z) * DOWN.z });

const length = (x: number, z: number) => Math.sqrt(x * x + z * z), within = (n: number) => Math.min(1, Math.max(0, n)), ease = (n: number) => { const t = within(n); return t * t * (3 - 2 * t); };
const uneven = (x: number, z: number, k: number) => (noise(x * k, z * k, 3) - 0.5) + (noise(x * k * 2.7, z * k * 2.7, 4) - 0.5) * 0.4;

/** How high the water falls. */
export const TALL = 2.15;
/** The spring's pool: its middle, and how far it reaches across and down. */
export const SPRING = { u: -1.7, v: -18.1, wide: 3.1, deep: 2.15 } as const;
/** The middle of the water from the spring down to the pond, and half its width. */
export const STREAM: readonly (readonly [u: number, v: number, half: number])[] = [
  [-1.4, -17.3, 0.6], [-1.25, -15.8, 0.64], [-1.05, -14.4, 0.68], [-0.3, -12.8, 0.68], [0.75, -11.4, 0.68], [1.25, -9.9, 0.7], [0.9, -8.2, 0.74], [0.5, -6.8, 0.8], [0.35, -5.2, 0.88],
  [0.05, -4.2, 0.95], [0.3, -3.7, 1.07], [0.72, -3.2, 1.28], [1.31, -2.3, 1.41], [1.05, -1.4, 1.5], [0.6, -0.6, 1.5], [0.6, 0.1, 1.6],
];
/** How far a spot is from the edge of the running water. Below 0 is in it. */
function beside(u: number, v: number): number {
  let near = 99;
  for (let i = 1; i < STREAM.length; i++) {
    const [a, b, r] = STREAM[i - 1]!, [c, d, s] = STREAM[i]!, t = within(((u - a) * (c - a) + (v - b) * (d - b)) / ((c - a) * (c - a) + (d - b) * (d - b)));
    near = Math.min(near, length(u - a - (c - a) * t, v - b - (d - b) * t) - r - (s - r) * t);
  }
  return near;
}
export const besideStream = (x: number, z: number) => { const { u, v } = fromFalls(x, z); return beside(u, v); };
const toSpring = (u: number, v: number) => (length((u - SPRING.u) / SPRING.wide, (v - SPRING.v) / SPRING.deep) - 1) * SPRING.deep;

/** Nothing of the bank is outside this. */
export const BANK = { left: -6.4, right: 7, top: -11.6, bottom: 0.5 } as const;
/** How high the ground of the bank is drawn. A little below 0 in the bed of the stream. */
export function raised(x: number, z: number): number {
  const { u, v } = fromFalls(x, z);
  if (u < BANK.left || u > BANK.right || v < BANK.top || v > BANK.bottom) return 0;
  const n = uneven(x, z, 0.6), off = Math.abs(u - 0.6), sides = 1 - ease((Math.abs(u - 0.3) + n * 0.5 - 4.3) / 1.9), back = 1 - ease((-v - 4.4) / 6.6);
  const front = ease((-1.75 - v - 0.055 * (u - 0.6) * (u - 0.6) + n * 0.7) / (0.55 + 0.5 * Math.max(0, off - 2.4) + 1.5 * Math.max(0, off - 5.4))), bank = TALL * front * sides;
  // The water comes down over three ledges that lean different ways.
  const bed = 0.66 * ease((-3.95 - v + 0.22 * (u - 0.4) + n * 0.3) / 0.4) + 0.62 * ease((-2.75 - v - 0.24 * (u - 0.5) + n * 0.3) / 0.4) + 0.87 * ease((-1.45 - v + 0.13 * (u - 0.6) + n * 0.3) / 0.45);
  // On the right an arm of it runs around the back of a rock, and feeds what falls beside that.
  const arm = u > 0.55 ? 0.8 * ease((v + 4.3) / 0.7) * (1 - ease((v + 2.05) / 0.4)) : 0;
  const inside = 1 - ease((Math.abs(u - 0.55) - 1.15 - 0.16 * Math.max(0, v + 4) - arm) / (0.8 - arm * 0.4)), sunk = v < -3.8 ? 0.17 * (1 - ease((beside(u, v) + 0.02) / 0.24)) * ease((-v - 4.2) / 0.8) : 0;
  return (bank + (Math.min(bed, TALL) - bank) * inside - sunk) * back;
}

/** A rock: its middle, half its width, its height, and half its depth. */
export interface Boulder { readonly u: number; readonly v: number; readonly wide: number; readonly high: number; readonly deep: number; readonly flat?: number; readonly moss?: false; /** Without steps broken out of it. */ readonly whole?: true; /** Water runs over its top, which is as high as the ground here. */ readonly sill?: readonly [u: number, v: number]; /** Where it stood when people began to live on this land, if it is drawn elsewhere now. What stops people stays there, because a saved land never changes. */ readonly stood?: readonly [u: number, v: number] }
const rock = (u: number, v: number, wide: number, high: number, deep: number, more: Partial<Boulder> = {}): Boulder => ({ u, v, wide, high, deep, ...more });
/** The rocks of the waterfall. */
export const FALLS: readonly Boulder[] = [
  rock(0, -4.2, 1.25, 1, 0.56, { flat: 1, moss: false, sill: [0.3, -4.7] }), rock(0.85, -2.95, 1.45, 1, 0.6, { flat: 1, moss: false, sill: [0.45, -3.45] }), rock(0.8, -1.7, 1.6, 1, 0.7, { flat: 1, moss: false, sill: [0.7, -2.2] }),
  // These part the water.
  rock(-0.72, -3.05, 0.74, 1.75, 0.66, { whole: true }), rock(1.55, -2.3, 0.64, 1.25, 0.58, { whole: true, stood: [1.62, -2.25] }), rock(0.45, -0.95, 0.84, 1.15, 0.72, { whole: true }),
  // Its banks.
  rock(-1.25, -4.15, 0.72, 1.75, 0.66, { whole: true }), rock(2.2, -4.25, 0.7, 1.15, 0.6, { whole: true, stood: [1.95, -4.1] }), rock(-1.95, -2.3, 1.25, 2.5, 1.05, { flat: 0.6 }), rock(3.55, -2.5, 1.1, 2.35, 0.95, { flat: 0.4, stood: [2.95, -2.45] }), rock(2.35, -1.3, 0.62, 1.05, 0.56), rock(-1.35, -1.25, 0.68, 1.15, 0.62),
  rock(-3.95, -2.45, 1.15, 1.95, 1), rock(5, -2.7, 1.05, 1.75, 0.95), rock(-2.75, -0.95, 0.8, 0.95, 0.7), rock(3.3, -0.95, 0.8, 0.95, 0.7), rock(-5.4, -3.6, 0.85, 1.1, 0.8), rock(6.1, -4.1, 0.8, 1, 0.75),
  rock(-1.9, 1.7, 0.62, 0.48, 0.52, { flat: 0.9 }), rock(3.9, 1.5, 0.85, 0.68, 0.7, { flat: 0.9 }),
];
/** The rocks around the spring. */
export const AROUND_SPRING: readonly Boulder[] = ([
  [-2.75, -1.35, 1.35, 1.6, 1.15, 0.5], [-3.5, -0.2, 0.7, 0.65, 0.62], [-1.35, -2.1, 0.75, 0.7, 0.65], [-1.9, -2.5, 0.6, 1.05, 0.55], [2.35, -1.75, 1.2, 1.95, 1.05, 0.3], [1.15, -2.2, 0.7, 0.75, 0.6],
  [3.35, -0.9, 0.75, 0.9, 0.7], [3.3, 1.2, 0.95, 0.75, 0.8], [-2.6, 1.75, 0.85, 0.62, 0.7], [-1.75, 0.95, 0.42, 0.28, 0.36, 0.9], [1.35, 2.55, 0.45, 0.42, 0.42],
] as const).map(([u, v, wide, high, deep, flat]) => rock(u + SPRING.u, v + SPRING.v - 0.2, wide, high, deep, flat === undefined ? {} : { flat }));

/** Bushes on the bank and beside the spring. */
const BUSHES: readonly (readonly [u: number, v: number, size: number])[] = [[-4.5, -4.7, 0.95], [5.0, -5.0, 0.95], [-3, -6.3, 0.9], [3.6, -6.7, 0.9], [-4.6, -7.3, 0.85], [2.9, -8.6, 0.8], [-1.6, -8.1, 0.85], [4.9, -7.7, 0.85], [-6.6, -20.6, 0.85], [2.6, -21, 0.85]];
/** Numbers of the bushes begin this far after those of the rocks, which come after those in shore-rocks.ts. Saves hold them. */
const BUSH = 1000;
/** How far the pond and the waterfall moved to the left on the screen, away from the ruin. */
export const FURTHER_LEFT = { x: -4, z: 4 } as const;
type Shift = NonNullable<Wild['falls']>;
/** Ground this high stops people. */
export const STEEP = 0.1;

/** What stops people in place of one rock: a wide one is several circles. */
function solidsOf({ u, v, wide, deep }: Boulder) {
  const r = Math.min(0.55, wide * 0.9, deep * 0.9), a = wide * 0.92 - r, b = deep * 0.92 - r, spots = wide > 0.72 ? [[0, 0], [-a, 0], [a, 0], [0, -b], [0, b], [-a * 0.7, -b * 0.7], [a * 0.7, -b * 0.7], [-a * 0.7, b * 0.7], [a * 0.7, b * 0.7]] as const : [[0, 0]] as const;
  return spots.map(([du, dv]) => ({ ...fallsAt(u + du, v + dv), radius: spots.length > 1 ? r : Math.max(wide, deep) * 0.88 }));
}

/** On the grass right beside the rocks at the foot of the falling water. */
const ARRIVAL = { u: 4.48, v: -0.72 };
/** What newcomers walk down to, and close to where people wake up after a defeat (`revivedOn`): beside the waterfall, on land that has one. `spawn` on the map stays the middle of the start, which older saves and places are measured from. */
export function arrivalOn({ spawn, wild }: Pick<WorldMap, 'spawn' | 'wild'>): { x: number; z: number } {
  if (!wild?.falls) return spawn;
  const { x, z } = fallsAt(ARRIVAL.u, ARRIVAL.v);
  return { x: x + wild.falls.x, z: z + wild.falls.z };
}

/** Where Wim brings people back after a defeat: a little further out on that grass, so that there is room to lie beside the rocks. aside: so many tiles further to the right. */
export function revivedOn(map: Pick<WorldMap, 'spawn' | 'wild'>, aside = 0): { x: number; z: number } {
  const { x, z } = arrivalOn(map), here = fallsAt(0, 0), there = fallsAt((map.wild?.falls ? 1.7 : 0) + aside, 0);
  return { x: x + there.x - here.x, z: z + there.z - here.z };
}

/** The top of the mossy rock beside there, where newcomers stand. `PERCH` is as far as they can go on it, up to `off`, where they step down to the grass. Nobody climbs back up. */
const PERCH = { u: 3.4, v: -0.92, left: 3, off: 4.2, back: -1.2, front: -0.65 } as const;
const onRock = (falls: Shift, x: number, z: number) => fromFalls(x - falls.x, z - falls.z);
/** Where newcomers first stand: on that rock, on land that has it. */
export function landingOn(map: Pick<WorldMap, 'spawn' | 'wild'>): { x: number; z: number } {
  const falls = map.wild?.falls;
  if (!falls) return arrivalOn(map);
  const { x, z } = fallsAt(PERCH.u, PERCH.v);
  return { x: x + falls.x, z: z + falls.z };
}
/** Where else on the rock the next ones stand while the first are still up there. */
const BESIDE = [[3.76, -0.76], [3.02, -1.17], [3.02, -0.72], [3.74, -1.17]] as const;
/** Where the next newcomer stands, so that friends who come at once don't stand inside each other. */
export function freeLanding(map: Pick<WorldMap, 'spawn' | 'wild'>, others: Iterable<{ x: number; z: number }>): { x: number; z: number } {
  const falls = map.wild?.falls, first = landingOn(map);
  if (!falls) return first;
  const there = [...others], spots = [first, ...BESIDE.map(([u, v]) => { const { x, z } = fallsAt(u, v); return { x: x + falls.x, z: z + falls.z }; })];
  return spots.find(spot => there.every(o => Math.hypot(o.x - spot.x, o.z - spot.z) > 0.3)) ?? first;
}
/** Whether someone here stands on the rock. From the grass nobody gets this far, because the rock is solid. */
export function isPerched({ wild }: Pick<WorldMap, 'wild'>, x: number, z: number): boolean {
  if (!wild?.falls) return false;
  const { u, v } = onRock(wild.falls, x, z);
  return u > PERCH.left - 0.01 && u < PERCH.off && v > PERCH.back - 0.01 && v < PERCH.front + 0.01;
}
/** Where a step from the rock leads: along its edges, and down only on the side of the grass. */
export function alongPerch({ falls }: Pick<Wild, 'falls'>, x: number, z: number): { x: number; z: number } {
  const { u, v } = onRock(falls!, x, z), at = fallsAt(Math.max(PERCH.left, u), Math.min(PERCH.front, Math.max(PERCH.back, v)));
  return { x: at.x + falls!.x, z: at.z + falls!.z };
}
/** How high the rock is drawn there, as its picture has it. Only for looks. */
export function perchHigh({ wild }: Pick<WorldMap, 'wild'>, x: number, z: number): number {
  if (!wild?.falls) return 0;
  const { u, v } = onRock(wild.falls, x, z);
  if (u < PERCH.left - 0.1 || u > 4.2 || v < PERCH.back - 0.1 || v > PERCH.front + 0.1) return 0;
  return (0.66 - 0.13 * ease((v + 0.9) / 0.5)) * (1 - ease((u - 3.7) / 0.5));
}

/** The same land with the waterfall, its stream and its spring. Everything that stays keeps its place and number. */
export function withWaterfall(land: WorldMap, by: Shift = { x: 0, z: 0 }, first = 140_000): WorldMap {
  const old = land.wild!, { size } = land, from = (x: number, z: number) => fromFalls(x - by.x, z - by.z), at = (u: number, v: number) => { const { x, z } = fallsAt(u, v); return { x: x + by.x, z: z + by.z }; };
  const near = (x: number, z: number) => { const { u, v } = from(x, z); return Math.abs(u) < 11 && v > -27 && v < 6; };
  const shore = (x: number, z: number) => {
    const was = old.shore(x, z);
    if (!near(x, z)) return was;
    const { u, v } = from(x, z), running = beside(u, v), X = x - by.x, Z = z - by.z, high = raised(X, Z);
    // The water on the bank is drawn by itself. No pond reaches up there.
    if (Math.abs(high) > 0.012 || (v > -9 && v < -1.9 && running < 0.3)) return Math.max(0.07, Math.min(was, running < 0.5 ? running * 1.1 + uneven(X, Z, 2.2) * 0.22 : 9));
    const pool = toSpring(u, v) + uneven(X, Z, 0.5) * 0.8, stream = running + 0.12 + uneven(X, Z, 1.6) * 0.1;
    // Where the stream leaves the pool, their shores round into each other.
    const mix = within(0.5 + 0.5 * (stream - pool) / 0.7), joined = stream + (pool - stream) * mix - 0.7 * mix * (1 - mix);
    return Math.min(was, v < -9 ? joined : 9);
  };
  const path = (of: (x: number, z: number) => number) => (x: number, z: number) => (near(x, z) && shore(x, z) < 0.9 ? 99 : of(x, z));

  const rocks = [...FALLS, ...AROUND_SPRING], solid = (b: Boulder) => { const { x, z } = fallsAt(b.u, b.v); return raised(x, z) <= STEEP; };
  const added: Scenery[] = [
    ...rocks.filter(solid).flatMap(solidsOf).map((s, i): Scenery => ({ id: first + i, kind: 'boulder', size: s.radius / 0.55, ...s, x: s.x + by.x, z: s.z + by.z })),
    ...BUSHES.map(([u, v, bush], i): Scenery => ({ id: first + BUSH + i, kind: 'bush', ...at(u, v), radius: bush * 0.45, size: bush })),
  ];
  const stays = (s: Scenery) => {
    if (!near(s.x, s.z)) return true;
    const { u, v } = from(s.x, s.z), room = s.kind === 'oak' ? 1.5 : 1;
    return !(beside(u, v) < room || toSpring(u, v) < room + 0.6 || (u > BANK.left - 0.4 && u < BANK.right + 0.4 && v > BANK.top + 1 && v < -1.4) || rocks.some(b => length(b.u - u, b.v - v) < Math.max(b.wide, b.deep) + 0.8));
  };
  const byChunk = new Map<string, Scenery[]>();
  for (const s of added) { const key = `${Math.floor(s.x / CHUNK)},${Math.floor(s.z / CHUNK)}`; byChunk.set(key, [...(byChunk.get(key) ?? []), s]); }
  const wild: Wild = {
    ...old, shore, raised: (x, z) => raised(x - by.x, z - by.z), falls: by, path: path(old.path), ...(old.earthen && { earthen: path(old.earthen) }),
    scenery: (cx, cz) => [...old.scenery(cx, cz).filter(stays), ...(byChunk.get(`${cx},${cz}`) ?? [])],
  };
  const tiles = land.tiles.map((was, i): Tile => {
    const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5;
    return !near(x, z) ? was : shore(x, z) < -0.1 ? 'water' : was === 'water' ? 'grass' : was;
  });
  return { ...land, wild, tiles, scenery: [...land.scenery.filter(stays), ...added] };
}

/** The same land with the pond by the start and the little one beside it further left, just as they were, with the rocks around them. `land` is without them, and `was` is the land that has them. */
export function withPondsMoved(land: WorldMap, was: WorldMap, by: Shift = FURTHER_LEFT, first = 152_000): WorldMap {
  const old = land.wild!, before = was.wild!, { size } = land;
  // All of both ponds, and nothing of another.
  const around = (x: number, z: number) => { const { u, v } = fromFalls(x - by.x, z - by.z); return u > -14 && u < 11 && v > -5 && v < 12; };
  const shore = (x: number, z: number) => (around(x, z) ? Math.min(old.shore(x, z), before.shore(x - by.x, z - by.z)) : old.shore(x, z));
  const path = (of: (x: number, z: number) => number) => (x: number, z: number) => (around(x, z) && shore(x, z) < 0.9 ? 99 : of(x, z));
  // A rock that lay at one of these ponds goes along.
  const goes = (s: Scenery) => s.kind === 'rock' && around(s.x + by.x, s.z + by.z) && before.shore(s.x, s.z) < 1.4 && old.shore(s.x, s.z) > 1.4;
  const stones = was.scenery.filter(goes).map((s, i): Scenery => ({ ...s, id: first + i, x: s.x + by.x, z: s.z + by.z }));
  const stays = (s: Scenery) => !goes(s) && (!around(s.x, s.z) || shore(s.x, s.z) > (s.kind === 'oak' ? 1.3 : 0.7)) && stones.every(o => length(o.x - s.x, o.z - s.z) > o.radius + s.radius + 0.5);
  const wild: Wild = {
    ...old, shore, path: path(old.path), ...(old.earthen && { earthen: path(old.earthen) }),
    scenery: (cx, cz) => [...old.scenery(cx, cz).filter(stays), ...stones.filter(s => Math.floor(s.x / CHUNK) === cx && Math.floor(s.z / CHUNK) === cz)],
  };
  const tiles = land.tiles.map((tile, i): Tile => { const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5; return around(x, z) && shore(x, z) < -0.1 ? 'water' : tile; });
  return { ...land, wild, tiles, scenery: [...land.scenery.filter(stays), ...stones] };
}
