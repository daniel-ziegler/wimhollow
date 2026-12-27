// The island's edge: where the land ends in the sea. Most of it is cliffs, with a sandy beach in a few places. Near the mountain there is mist instead, as on older lands.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must get the same.
import { WADE } from './config';
import { noise, type Wild } from './forest';
import type { Scenery, Tile, WorldMap } from './map';

const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
const held = (n: number) => Math.min(1, Math.max(0, n)), smooth = (n: number) => { const t = held(n); return t * t * (3 - 2 * t); };

/** The short beaches: beside the sea west of the start, at the mouth of the Boulder Brook, and below the Giant Flowers. `wide` is how far the sand reaches from there. */
export const BEACHES = [{ x: 6, z: 206, wide: 13 }, { x: 281, z: 711, wide: 15 }, { x: 712, z: 252, wide: 12 }] as const;
/** How high the sea lies along the cliffs and at a beach. The ground is at 0. */
export const SEA = { low: -4.6, beach: -0.09 } as const;
/** How close to the rim of a cliff people can walk, in tiles, and where the first tree stands. */
const RIM = 0.6, TREES = 2.4, REST = 1.2;
/** The corners of the island are round. */
const ROUND = 46;
/** Further inside than this, nothing here matters. */
export const INLAND = 40;

export interface Coast {
  /** Tiles from here to the edge of the land. Below 0 is the sea. It is right near the edge, and 99 far inside. */
  land(x: number, z: number): number;
  /** How much mist there is instead of the sea, from 0 to 1. */
  misty(x: number, z: number): number;
  /** Above 0 on the sand, in tiles from the grass. */
  sand(x: number, z: number): number;
  /** From 0 on dry ground to 1 as far as anyone can walk. */
  wading(x: number, z: number): number;
  /** How high the sea lies. */
  level(x: number, z: number): number;
}

/** 1 beside the mountain, and 0 where the island ends in the sea. */
const misty = (x: number, z: number) => held(Math.min((170 - x) / 60, (100 - z) / 60));

export function coastOf(size: number): Coast {
  const half = size / 2;
  const nearBeach = (x: number, z: number) => { let near = 99; for (const b of BEACHES) near = Math.min(near, length(x - b.x, z - b.z) - b.wide); return near; };
  const land = (x: number, z: number) => {
    const qx = Math.abs(x - half) - half + ROUND, qz = Math.abs(z - half) - half + ROUND, a = Math.max(0, qx), b = Math.max(0, qz);
    const inside = ROUND - length(a, b) - Math.min(0, Math.max(qx, qz));
    if (inside > INLAND) return 99;
    const cove = smooth(1 - (nearBeach(x, z) + 9) / 12);
    return inside - 3 - (9 * noise(x / 50 + 60, z / 50 + 60, 870) + 6 * noise(x / 21 + 60, z / 21 + 60, 871)) * (1 - cove * 0.7) - 2 * noise(x / 9 + 60, z / 9 + 60, 872) - cove * 2.5 + Math.max(0, misty(x, z) - 0.4) * 150;
  };
  const sand = (x: number, z: number) => {
    const out = -nearBeach(x, z);
    return out < -4 ? -9 : Math.min(out * 0.8, 8.5 - land(x, z)) + (noise(x / 3.2 + 60, z / 3.2 + 60, 873) - 0.5) * 2.6;
  };
  return {
    land, misty, sand,
    wading: (x, z) => { const near = land(x, z); if (near > 1) return 0; const k = held(-nearBeach(x, z) / 3); return held((RIM * (1 - k) - near) / (0.05 + (WADE - 0.05) * k)); },
    level: (x, z) => SEA.low + (SEA.beach - SEA.low) * smooth(1 - (nearBeach(x, z) + 1) / 15),
  };
}

/** Driftwood on the sand: its middle, and which way it lies. Nobody walks through it. */
export interface Driftwood { readonly x: number; readonly z: number; readonly dx: number; readonly dz: number; readonly long: number }
const LYING = [[0.93, -0.3676], [0.9, 0.4359], [0.42, -0.9075]] as const;
export function driftwood(coast: Coast, size: number): Driftwood[] {
  return BEACHES.map((beach, i) => {
    // Up the sand from the water, and a little to one side.
    const alongX = Math.min(beach.z, size - beach.z) < Math.min(beach.x, size - beach.x), up = (alongX ? beach.z : beach.x) < size / 2 ? 1 : -1, side = i === 0 ? -3.5 : 4;
    let x = alongX ? beach.x + side : beach.x, z = alongX ? beach.z : beach.z + side;
    for (let k = 0; k < 60 && coast.land(x, z) < 4.6; k++) if (alongX) z += up * 0.25; else x += up * 0.25;
    return { x, z, dx: LYING[i]![0], dz: LYING[i]![1], long: 3.2 };
  });
}

/** Which way something is drawn that is this far up the screen. */
const UP = { x: 0.669, z: 0.743 };
/** The same land as an island. Everything that lies further inside stays as it is. */
export function withCoast(land: WorldMap): WorldMap {
  const old = land.wild!, { size } = land, coast = coastOf(size), brook = BEACHES[1];
  // Ponds end before the edge, so that nothing runs over it. Only the brook reaches the sea.
  const shore = (x: number, z: number) => {
    const near = old.shore(x, z);
    if (near > 6 || length(x - brook.x, z - brook.z) < 30) return near;
    const edge = coast.land(x, z);
    return edge > 12 || coast.misty(x, z) > 0.4 ? near : Math.max(near, (9 - edge) * 0.8);
  };
  const stays = (s: Scenery) => {
    const edge = coast.land(s.x, s.z), tree = s.kind === 'oak' || s.kind === 'hollowtree';
    if (edge > INLAND) return true;
    if (edge < (tree ? TREES : s.kind === 'grand' ? 3.2 : REST) || coast.sand(s.x, s.z) > (tree ? -2 : -0.6)) return false;
    // No treetop hides a beach.
    if (tree) for (let up = 2; up <= 5; up++) if (coast.sand(s.x - UP.x * up, s.z - UP.z * up) > 0) return false;
    return true;
  };
  const gone = new Set<number>(), scenery = land.scenery.filter(s => stays(s) || (gone.add(s.id), false)), kept = new Map<number, Scenery[]>();
  const wild: Wild = {
    ...old, shore, coast,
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
    // Half a tile more than people can walk, so that nothing is put on the rim.
    if (coast.wading(x, z) > 0.1 || (edge < 1.4 && coast.sand(x, z) < 0)) return 'water';
    return tile === 'water' && shore(x, z) >= -0.1 ? 'grass' : tile;
  });
  const wood = driftwood(coast, size).flatMap(({ x, z, dx, dz, long }) => [-2, -1, 0, 1, 2].map(k => ({ x: x + dx * k * long / 5, z: z + dz * k * long / 5, radius: 0.3 })));
  return { ...land, tiles, scenery, wild, solids: [...(land.solids ?? []).filter(s => s.of === undefined || !gone.has(s.of)), ...wood] };
}
