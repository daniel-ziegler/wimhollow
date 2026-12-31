// The island's edge: where the land ends in the sea. Most of it is cliffs, with a sandy beach in a few places. Near the mountain there is mist instead, as on older lands.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must get the same.
import { filled } from './ahead';
import { WADE } from './config';
import { noise, type Wild } from './forest';
import type { Scenery, Tile, WorldMap } from './map';
import { onMountain } from './mountain';

const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
const held = (n: number) => Math.min(1, Math.max(0, n)), smooth = (n: number) => { const t = held(n); return t * t * (3 - 2 * t); };

/** The short beaches: beside the sea west of the start, at the mouth of the Boulder Brook, and below the Giant Flowers. `wide` is how far the sand reaches from there. */
export interface Beach { readonly x: number; readonly z: number; readonly wide: number }
export const BEACHES: readonly Beach[] = [{ x: 6, z: 206, wide: 13 }, { x: 281, z: 711, wide: 15 }, { x: 712, z: 252, wide: 12 }];
/** An island with a shape of its own: its outline, corner by corner, clockwise from the mountain, and its beaches. Bays and headlands are drawn here, and `coastOf` roughens what lies between two corners. Once people play there, never change it: a newer one needs a new list and a new name in lands.ts. */
export interface Outline { readonly corners: readonly (readonly [x: number, z: number])[]; readonly beaches: readonly Beach[]; /** Where a river runs out into the sea, if not at the second beach. */ readonly mouth?: { readonly x: number; readonly z: number }; /** How far to one side of the first beach's middle its driftwood lies. */ readonly wood?: number;
  /** More sand, without driftwood. `inland`: how many tiles it reaches from the water. */ readonly sands?: readonly (Beach & { readonly inland?: number })[];
  /** Tiles to an arm of the sea that cuts through the land, below 0 in it. */ readonly gorge?: (x: number, z: number) => number;
  /** Where rivers run out into the sea, with their middle there and how far their water reaches to each side. The corners of the land beside them are round. */ readonly mouths?: readonly Mouth[];
  /** The sea goes on along the coast that faces the mountain, also past the edge of the map, up to the clouds (`CLOUDS`). */ readonly clouds?: true;
  /** From 0 to 1: how closely the coast keeps to the corners there. Elsewhere it is pushed to and fro by many tiles. */ readonly close?: (x: number, z: number) => number;
  /** Where a place lay on an older land. The coast is as rough as it was there, so that its bends stay the same when a part of the land has moved. */ readonly older?: (x: number, z: number) => readonly [x: number, z: number] }
export interface Mouth { readonly x: number; readonly z: number; readonly course: readonly (readonly [x: number, z: number])[]; readonly half: number }
export const RAGGED: Outline = {
  corners: [
    // Under the mist beside the mountain, and past the edge of the map there.
    [-60, 96], [-60, -60], [120, -60],
    // Up the screen and to the right: a narrow inlet before Honeywood, a point, a wide bay, and the long cape of the birches.
    [154, 4], [172, 20], [196, 26], [222, 44], [238, 70], [248, 86], [257, 70], [256, 46], [270, 26], [296, 16], [318, 24], [334, 40], [336, 62], [352, 84], [376, 94], [398, 80], [404, 58], [418, 48], [424, 26], [442, 6], [458, 12], [466, 34], [482, 48], [504, 46], [516, 60], [536, 62], [548, 44], [572, 38], [590, 52], [596, 72], [618, 86], [640, 92], [652, 112], [648, 132], [664, 150],
    // Down along the flowers, a gulf with a spit in it, and the puffballs.
    [688, 158], [698, 176], [688, 196], [700, 224], [712, 240], [706, 253], [711, 268], [698, 284], [680, 290], [668, 312], [640, 318], [626, 338], [632, 362], [656, 372], [694, 378], [700, 392], [676, 400], [650, 402], [634, 420], [642, 444], [668, 458], [690, 456], [708, 482], [706, 520], [690, 540], [694, 566], [688, 588], [672, 602], [650, 606], [646, 620], [662, 636], [650, 652],
    // Under the Hollow and the mouth of the brook.
    [622, 668], [592, 678], [572, 666], [560, 680], [554, 704], [536, 711], [518, 694], [494, 690], [482, 672], [456, 664], [436, 672], [420, 694], [400, 690], [388, 668], [364, 648], [342, 646], [330, 664], [326, 690], [306, 706], [281, 712], [254, 702], [246, 676], [232, 646], [222, 612], [212, 604], [208, 622], [212, 654], [204, 690], [186, 706], [164, 700], [152, 676], [128, 668], [112, 648], [90, 640],
    // Back up along the giant trees.
    [72, 616], [70, 586], [52, 570], [34, 574], [20, 558], [22, 530], [40, 508], [34, 486], [44, 466], [42, 446], [20, 432], [6, 408], [12, 386], [30, 374], [26, 356], [44, 340], [46, 322], [30, 312], [24, 290], [34, 270], [30, 248], [14, 232], [6, 218], [9, 206], [6, 194], [8, 182], [6, 164], [18, 150], [38, 140], [36, 120], [10, 106],
  ],
  beaches: [{ x: 9, z: 206, wide: 15 }, { x: 281, z: 711, wide: 15 }, { x: 706, z: 253, wide: 14 }],
};
/** The same with the river's mouth at the beach in the west. */
export const RIVER_WEST: Outline = { ...RAGGED, mouth: { x: 6, z: 199 }, wood: 11 };
/** How high the sea lies along the cliffs and at a beach. The ground is at 0. */
export const SEA = { low: -4.6, beach: -0.09 } as const;
/** How close to the rim of a cliff people can walk, in tiles, and where the first tree stands. The grass goes on a little further than the rim. */
const RIM = 0, TREES = 2.4, REST = 1.2;
/** The corners of the first island are round. */
const ROUND = 46;
/** Further inside than this, in tiles from the edge of the land, nothing here matters. */
export const INLAND = 40;
/** Over how many tiles an arm of the sea grows wider where it runs out. */
const WIDENS = 16;
/** How far around a mouth a river counts, and over how many tiles the corners beside it are round. */
const MOUTH = { reach: 34, round: 14 } as const;
const toBank = ({ course, half }: Mouth, x: number, z: number) => course.reduce((least, p) => Math.min(least, length(p[0] - x, p[1] - z)), 99) - half;

export interface Coast {
  readonly beaches: readonly Beach[];
  /** Tiles from here to the edge of the land. Below 0 is the sea. It is right near the edge, and 99 far inside. */
  land(x: number, z: number): number;
  /** How much mist there is instead of the sea, from 0 to 1. */
  misty(x: number, z: number): number;
  /** Above 0 on the sand, in tiles from the grass. */
  sand(x: number, z: number): number;
  /** From 0 on dry ground to 1 as far as anyone can walk. */
  wading(x: number, z: number): number;
  /** The same as the tiles were laid by, which never changes, because saved worlds stand on them. */
  laid(x: number, z: number): number;
  /** How high the sea lies. */
  level(x: number, z: number): number;
  /** As in the outline it is made from. */
  readonly wood?: number;
  /** How many tiles further the water reaches beside a river's mouth. */
  rounded(x: number, z: number): number;
  /** Whether an arm of it cuts the land in two. */
  readonly parted?: true;
  /** As in the outline. */
  readonly clouds?: true;
}

/** 1 beside the mountain, and 0 where the island ends in the sea. */
const beside = (x: number, z: number) => held(Math.min((170 - x) / 60, (100 - z) / 60));
/** The same for the larger mountain. Its clouds lie right along the start's whole upper cliff, so that no sea shows between the two, and fill the bay there. Further down on both sides they thin out over the sea.
 * In the mountain's tiles: half of them are left at `half`, and as much lower as `bay` in the bay, which lies between `from` and `to`. The paint of the shore has the same (client/view/coast/paint.ts). */
export const CLOUDS = { half: 48, soft: 14, bay: 34, from: 0, to: 122, in: 40, out: 34 } as const;
const below = (x: number, z: number) => { const { u, v } = onMountain(x, z), c = CLOUDS; return held((c.half + c.bay * held((u - c.from) / c.in) * held((c.to - u) / c.out) - v) / c.soft + 0.5); };

/** How far apart the places are at which the way to an outline is worked out ahead, and how far past the map they reach. */
const NET = 3, WITHIN = 72, FURTHER = 102;
/** Tiles from anywhere to an outline, below 0 outside it. */
function insideOf({ corners, clouds }: Outline, size: number) {
  const PAST = clouds ? FURTHER : WITHIN;
  const wide = Math.ceil((size + 2 * PAST) / NET) + 2, far = new Float64Array(wide * wide);
  const sides = corners.map(([ax, az], k) => { const [bx, bz] = corners[(k + 1) % corners.length]!, dx = bx - ax, dz = bz - az; return { ax, az, bz, dx, dz, long: dx * dx + dz * dz, west: Math.min(ax, bx), east: Math.max(ax, bx), north: Math.min(az, bz), south: Math.max(az, bz) }; });
  filled([far], () => {
    for (let j = 0; j < wide; j++) for (let i = 0; i < wide; i++) {
      const x = i * NET - PAST, z = j * NET - PAST;
      let near = 1e9, inside = false;
      for (const { ax, az, bz, dx, dz, long, west, east, north, south } of sides) {
        if (az > z !== bz > z && x < ax + (z - az) / dz * dx) inside = !inside;
        // Most sides are further away than the nearest so far, whatever part of them it is. A little to spare, so that rounding changes nothing.
        const offX = x < west ? west - x : x > east ? x - east : 0, offZ = z < north ? north - z : z > south ? z - south : 0;
        if (offX * offX + offZ * offZ > near + 1e-3) continue;
        const on = held(((x - ax) * dx + (z - az) * dz) / long), ox = ax + dx * on - x, oz = az + dz * on - z;
        near = Math.min(near, ox * ox + oz * oz);
      }
      far[j * wide + i] = Math.sqrt(near) * (inside ? 1 : -1);
    }
  });
  return (x: number, z: number) => {
    const u = Math.min(wide - 1.001, Math.max(0, (x + PAST) / NET)), v = Math.min(wide - 1.001, Math.max(0, (z + PAST) / NET)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, n = j * wide + i;
    // Further out than that it goes on as it was.
    const past = length(Math.max(-PAST - x, x - size - PAST, 0), Math.max(-PAST - z, z - size - PAST, 0));
    return (far[n]! * (1 - a) + far[n + 1]! * a) * (1 - b) + (far[n + wide]! * (1 - a) + far[n + wide + 1]! * a) * b - past;
  };
}

interface Sand { readonly x: number; readonly z: number; readonly wide: number }
/** How wide a square is that knows which sand is near, in tiles. */
const BLOCK = 16;
export function coastOf(size: number, outline?: Outline): Coast {
  const misty = outline?.clouds ? below : beside, close = outline?.close;
  const beaches = outline?.beaches ?? BEACHES, drawn = outline && insideOf(outline, size);
  const half = size / 2, sands = outline?.sands ?? [], gorge = outline?.gorge, mouths = outline?.mouths ?? [], clouds = outline?.clouds;
  const nearest = (sand: readonly Sand[], x: number, z: number) => { let near = 99; for (const b of sand) near = Math.min(near, length(x - b.x, z - b.z) - b.wide); return near; };
  // The divided land has very many, and every dot of the ground asks. So each square of the land knows once which of them can be the nearest anywhere in it.
  const every: readonly Sand[] = [...beaches, ...sands], closest = [new Map<number, readonly Sand[]>(), new Map<number, readonly Sand[]>()] as const;
  const nearBeach = (x: number, z: number, all = true) => {
    const a = Math.floor(x / BLOCK), b = Math.floor(z / BLOCK), key = (b + 500) * 10_000 + a + 500, known = closest[all ? 1 : 0];
    let some = known.get(key);
    if (!some) {
      const from = all ? every : beaches, u = (a + 0.5) * BLOCK, v = (b + 0.5) * BLOCK, most = nearest(from, u, v) + BLOCK * 1.5;
      known.set(key, some = from.filter(s => length(u - s.x, v - s.z) - s.wide <= most));
    }
    return nearest(some, x, z);
  };
  /** How much further the water reaches beside a river's mouth, the sea and the river alike, so that they meet in a bend and not in a corner. */
  const rounded = (x: number, z: number) => {
    let most = 0;
    for (const m of mouths) {
      if (length(x - m.x, z - m.z) > MOUTH.reach) continue;
      const near = whole(x, z);
      if (near > MOUTH.round + 9) continue;
      const both = Math.max(0, MOUTH.round - Math.abs(near - Math.min(9, toBank(m, x, z)))) / MOUTH.round;
      most = Math.max(most, both * both * MOUTH.round * 0.25);
    }
    return most;
  };
  /** The land with such an arm of the sea. Where that runs out, the corners of the land are round. */
  const land = (x: number, z: number) => {
    const near = whole(x, z) - rounded(x, z);
    if (!gorge) return near;
    const cut = gorge(x, z);
    if (cut > INLAND) return near;
    const both = Math.max(0, WIDENS - Math.abs(near - cut)) / WIDENS;
    return Math.min(near, cut) - both * both * WIDENS * 0.25;
  };
  const whole = (x: number, z: number) => {
    if (drawn) {
      const rough = drawn(x, z);
      if (rough > INLAND + 14) return 99;
      if (rough < -INLAND && (clouds || misty(x, z) <= 0.4)) return rough;
      // Pushed to and fro, more in some places than in others, so that no stretch of it is straight.
      const cove = smooth(1 - (nearBeach(x, z, !outline!.older) + 9) / 12), much = 1 - cove, [u, v] = outline!.older?.(x, z) ?? [x, z];
      const exact = close?.(x, z) ?? 0, loose = 1 - exact;
      const by = (seed: number) => (24 * (noise(u / 44 + 60, v / 44 + 60, seed) - 0.5) * loose + 11 * (noise(u / 17 + 60, v / 17 + 60, seed + 1) - 0.5) * (1 - exact * 0.55) + exact * 5 * (noise(x / 6 + 60, z / 6 + 60, seed + 2) - 0.5)) * much;
      const near = drawn(x + by(874), z + by(876)) - 2 * noise(u / 7 + 60, v / 7 + 60, 878) * much * loose - cove * 2.5 + (clouds ? 0 : Math.max(0, misty(x, z) - 0.4) * 150);
      return near > INLAND ? 99 : near;
    }
    const qx = Math.abs(x - half) - half + ROUND, qz = Math.abs(z - half) - half + ROUND, a = Math.max(0, qx), b = Math.max(0, qz);
    const inside = ROUND - length(a, b) - Math.min(0, Math.max(qx, qz));
    if (inside > INLAND) return 99;
    const cove = smooth(1 - (nearBeach(x, z) + 9) / 12);
    return inside - 3 - (9 * noise(x / 50 + 60, z / 50 + 60, 870) + 6 * noise(x / 21 + 60, z / 21 + 60, 871)) * (1 - cove * 0.7) - 2 * noise(x / 9 + 60, z / 9 + 60, 872) - cove * 2.5 + Math.max(0, misty(x, z) - 0.4) * 150;
  };
  const sand = (x: number, z: number) => {
    const out = -nearBeach(x, z);
    if (out < -4) return -9;
    let inland = 8.5;
    for (const b of sands) if (b.inland && length(x - b.x, z - b.z) < b.wide + 3) inland = Math.max(inland, b.inland * Math.min(1, (b.wide + 3 - length(x - b.x, z - b.z)) / 6));
    return Math.min(out * 0.8, inland - land(x, z)) + (noise(x / 3.2 + 60, z / 3.2 + 60, 873) - 0.5) * 2.6;
  };
  const wet = (x: number, z: number, near: number, rim: number) => { const k = held(-nearBeach(x, z) / 3); return held((rim * (1 - k) - near) / (0.05 + (WADE - 0.05) * k)); };
  return {
    beaches, land, misty, sand, rounded, ...(outline?.wood !== undefined && { wood: outline.wood }), ...(gorge && { parted: true as const }), ...(clouds && { clouds }),
    wading: (x, z) => {
      const deep = land(x, z);
      if (deep > 1) return 0;
      // `land` is stretched in some places, so this looks at how fast it changes here. Otherwise people are stopped far from the edge there.
      const ax = land(x + 0.2, z) - land(x - 0.2, z), az = land(x, z + 0.2) - land(x, z - 0.2);
      return wet(x, z, deep * 0.4 / Math.max(0.1, length(ax, az)), RIM);
    },
    laid: (x, z) => { const deep = land(x, z); return deep > 1 ? 0 : wet(x, z, deep, 0.6); },
    level: (x, z) => SEA.low + (SEA.beach - SEA.low) * smooth(1 - (nearBeach(x, z) - 2) / 13), // as far as any sand reaches it is that of the beach
  };
}

/** Driftwood on the sand: its middle, and which way it lies. Nobody walks through it. */
export interface Driftwood { readonly x: number; readonly z: number; readonly dx: number; readonly dz: number; readonly long: number }
const LYING = [[0.93, -0.3676], [0.9, 0.4359], [0.42, -0.9075]] as const;
export function driftwood(coast: Coast, size: number, wood = -3.5): Driftwood[] {
  return coast.beaches.map((beach, i) => {
    // Up the sand from the water, and a little to one side.
    const alongX = Math.min(beach.z, size - beach.z) < Math.min(beach.x, size - beach.x), up = (alongX ? beach.z : beach.x) < size / 2 ? 1 : -1, side = i === 0 ? wood : 4;
    let x = alongX ? beach.x + side : beach.x, z = alongX ? beach.z : beach.z + side;
    for (let k = 0; k < 60 && coast.land(x, z) < 4.6; k++) if (alongX) z += up * 0.25; else x += up * 0.25;
    return { x, z, dx: LYING[i]![0], dz: LYING[i]![1], long: 3.2 };
  });
}

/** Which way something is drawn that is this far up the screen. */
const UP = { x: 0.669, z: 0.743 };
/** The same land as an island. Everything that lies further inside stays as it is. */
export function withCoast(land: WorldMap, outline?: Outline): WorldMap {
  const old = land.wild!, { size } = land, coast = coastOf(size, outline), brook = outline?.mouth ?? coast.beaches[1]!;
  // Ponds end before the edge, so that nothing runs over it. Only the brook reaches the sea.
  const shore = (x: number, z: number) => {
    const near = old.shore(x, z);
    if (near > 6) return near;
    // No pond lies on the beach where the river ends.
    for (const m of outline?.mouths ?? []) if (length(x - m.x, z - m.z) < MOUTH.reach) return Math.max(near, Math.min(1, toBank(m, x, z))) - coast.rounded(x, z);
    if (length(x - brook.x, z - brook.z) < 30) return outline?.mouth ? Math.max(near, Math.min(1, old.river!.course.reduce((least, p) => Math.min(least, length(p[0] - x, p[1] - z)), 99) - 3.9)) : near;
    const edge = coast.land(x, z);
    return edge > 12 || (!coast.clouds && coast.misty(x, z) > 0.4) ? near : Math.max(near, (9 - edge) * 0.8);
  };
  const stays = (s: Scenery) => {
    if (coast.parted && s.kind === 'grand' && s.radius < 0) return true; // a bridge over an arm of the sea
    const edge = coast.land(s.x, s.z), tree = s.kind === 'oak' || s.kind === 'hollowtree';
    if (edge > INLAND) return true;
    if (edge < (tree ? TREES : s.kind === 'grand' ? 3.2 : REST) || coast.sand(s.x, s.z) > (tree ? -2 : -0.6)) return false;
    // No treetop hides a beach.
    if (tree) for (let up = 2; up <= 5; up++) if (coast.sand(s.x - UP.x * up, s.z - UP.z * up) > 0) return false;
    return true;
  };
  const gone = new Set<number>(), scenery = land.scenery.filter(s => stays(s) || (gone.add(s.id), false)), kept = new Map<number, Scenery[]>();
  const wild: Wild = {
    ...old, shore, coast, ...(coast.clouds && { apron: (x: number, z: number): Tile => (coast.land(x, z) < 1.4 || shore(x, z) < -0.1 ? 'water' : 'grass') }),
    path: (x, z) => (coast.land(x, z) < 0 ? 99 : old.path(x, z)),
    scenery: (cx, cz) => {
      const key = (cz + 50) * 1000 + cx, there = kept.get(key);
      if (there) return there;
      const all = old.scenery(cx, cz).filter(stays);
      kept.set(key, all);
      return all;
    },
  };
  const tiles = land.tiles.map((tile, i): Tile => {
    const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5, edge = coast.land(x, z);
    if (edge > INLAND) return tile;
    // More than a tile further in than people can walk, so that nothing is put on the rim.
    if (coast.laid(x, z) > 0.1 || (edge < 1.4 && coast.sand(x, z) < 0)) return 'water';
    return tile === 'water' && shore(x, z) >= -0.1 ? 'grass' : tile;
  });
  const wood = driftwood(coast, size, outline?.wood).flatMap(({ x, z, dx, dz, long }) => [-2, -1, 0, 1, 2].map(k => ({ x: x + dx * k * long / 5, z: z + dz * k * long / 5, radius: 0.3 })));
  return { ...land, tiles, scenery, wild, solids: [...(land.solids ?? []).filter(s => s.of === undefined || !gone.has(s.of)), ...wood] };
}
