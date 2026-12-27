// A path of flat stones from the start to the Mushroom Hollow, so that people find the way there.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { CHUNK, noise, type Wild } from './forest';
import type { Scenery, Tile, WorldMap } from './map';

/** Where it goes on forest-5: from the crossing at the start, past the ruins, and a little way into the Hollow. */
export const TO_HOLLOW: readonly (readonly [x: number, z: number])[] = [
  [64.5, 64.5], [68.6, 69.2], [71.6, 74.8], [73.4, 80.6], [78.4, 85.2], [85.4, 85.4], [91.6, 83.6], [97.6, 86.2], [101.4, 92.4], [106, 98], [112.6, 99.6], [118.6, 101.4], [123.4, 105], [128, 109.4],
];
/** The same on forest-13, where the Hollow is further away. */
export const TO_FURTHER_HOLLOW: typeof TO_HOLLOW = [...TO_HOLLOW.slice(0, 10), [111.4, 102.6], [115.4, 108.6], [121.4, 113], [128.6, 115.8], [134.6, 117.4], [139.4, 121], [144, 125.4]];
const PIECES = 5; // straight pieces between two of those
const NARROWS = 5; // tiles over which its end gets thin
const CROWN = 1.7; // a treetop whose middle is this close to the path hides most of it
const OPEN = 16; // for this many tiles from the start even less may hide it, so that people see it as soon as they arrive
const COS = 0.7431, SIN = 0.6691; // the camera is turned by 42 degrees
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

/** A smooth line through all the points, and back to the first if it is `closed`. */
export function along(points: readonly (readonly [x: number, z: number])[], pieces = PIECES, closed = false): [x: number, z: number][] {
  const line: [number, number][] = [], count = points.length, at = (i: number) => points[closed ? (i + count) % count : Math.min(count - 1, Math.max(0, i))]!;
  for (let i = 0; i < (closed ? count : count - 1); i++) for (let piece = 0; piece < pieces; piece++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], k = piece / pieces;
    const mix = (n: 0 | 1) => b[n] + 0.5 * k * (c[n] - a[n] + k * (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n] + k * (3 * (b[n] - c[n]) + d[n] - a[n])));
    line.push([mix(0), mix(1)]);
  }
  return closed ? line : [...line, [...at(count - 1)]];
}

/** Tiles to the middle of a path of stones through these points, or 99 far from it. */
export function trailTo(points: typeof TO_HOLLOW) {
  const line = along(points), [endX, endZ] = points.at(-1)!;
  const west = Math.min(...line.map(p => p[0])) - 4, east = Math.max(...line.map(p => p[0])) + 4, north = Math.min(...line.map(p => p[1])) - 4, south = Math.max(...line.map(p => p[1])) + 4;
  // Each piece with a box around it. Nobody asks how far one is that is more than 5 tiles away.
  const parts = line.slice(1).map(([bx, bz], i) => { const [ax, az] = line[i]!, dx = bx - ax, dz = bz - az; return { ax, az, dx, dz, long: dx * dx + dz * dz, west: Math.min(ax, bx) - 5.01, east: Math.max(ax, bx) + 5.01, north: Math.min(az, bz) - 5.01, south: Math.max(az, bz) + 5.01 }; });
  return (x: number, z: number) => {
    if (x < west || x > east || z < north || z > south) return 99;
    let near = 99;
    for (const { ax, az, dx, dz, long, west, east, north, south } of parts) {
      if (x < west || x > east || z < north || z > south) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / long));
      near = Math.min(near, length(ax + dx * t - x, az + dz * t - z));
    }
    if (near > 5) return 99;
    return near + (noise(x * 0.35, z * 0.35, 941) - 0.5) * 0.5 + 0.9 * Math.max(0, 1 - length(x - endX, z - endZ) / NARROWS);
  };
}

/** The same land with the path on it. Trees, bushes and rocks in its way are gone, and all others keep their place and number. */
export function withTrail(land: WorldMap, points = TO_HOLLOW): WorldMap {
  const old = land.wild!, { size } = land, trail = trailTo(points);
  const path = (x: number, z: number) => Math.min(old.path(x, z), old.shore(x, z) < 0.9 ? 99 : trail(x, z));
  // Its stones begin at the edge of the other paths that it meets, and never lie on them.
  const stony = (x: number, z: number) => Math.min(1, Math.max(0, Math.min(1.5 - trail(x, z), old.path(x, z) - 0.15)));
  /** Whether it stands in the way, or its treetop would hide the path. */
  const inTheWay = (s: Scenery) => {
    if (trail(s.x, s.z) < (s.kind === 'oak' || s.kind === 'hollowtree' ? 2.1 : 1.5) + (s.kind === 'vine' ? -1.5 : 0)) return true;
    if (s.kind !== 'oak' && s.kind !== 'hollowtree') return false;
    // The middle of the treetop, as far up the screen as it reaches over the ground behind the tree.
    const [startX, startZ] = points[0]!, crown = CROWN + 1.8 * Math.max(0, 1 - length(s.x - startX, s.z - startZ) / OPEN);
    for (let up = 2; up <= 5; up++) if (trail(s.x - SIN * up, s.z - COS * up) < crown) return true;
    return false;
  };
  const gone = new Set(land.scenery.filter(inTheWay).map(s => s.id)), inside = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx * CHUNK < size && cz * CHUNK < size;
  const stays = (s: Scenery) => !gone.has(s.id);
  // Trees past the edge of the world can have the same numbers.
  const wild: Wild = { ...old, path, stony, earthen: old.path, scenery: (cx, cz) => (inside(cx, cz) ? old.scenery(cx, cz).filter(stays) : old.scenery(cx, cz)) };
  const tiles = land.tiles.map((tile, i): Tile => (tile === 'grass' && path((i % size) + 0.5, Math.floor(i / size) + 0.5) < 1 ? 'path' : tile));
  return { ...land, wild, tiles, scenery: land.scenery.filter(stays) };
}
