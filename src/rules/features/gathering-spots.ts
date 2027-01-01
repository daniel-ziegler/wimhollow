// Where branches and stones lie, and in worlds with gear reeds and moon moss. Worked out from the land, so any wild land has them, and always in the same places.
import { chance } from '../forest';
import { along } from '../hollow';
import { partsOf } from '../hollow-wide';
import type { Land } from '../land';
import type { Scenery } from '../map';
import { fromMountain } from '../mountain';
import { far } from '../numbers';

export interface Spot { x: number; z: number }
/** Ground to stay out of. */
interface Garden extends Spot { radius: number }

const FAR = 30; // tiles from the start
const BRANCHES = 32, STONES = 8;
const ROOM = 0.3;
// The ground is cleared around each one, so stones lie far enough apart to leave most of the shore its reeds and flowers.
const BRANCH_GAP = 0.9, STONE_GAP = 3.4;


/** Whether something stands between the view, which looks along x and z at once, and a spot. */
function inFront(a: { x: number; z: number }, spot: { x: number; z: number }, reach: number, wide: number) {
  const front = (a.x - spot.x + a.z - spot.z) / Math.SQRT2, side = Math.abs(a.x - spot.x - a.z + spot.z) / Math.SQRT2;
  return front > 0 && front < reach && side < wide;
}

/** Keeps the spots that have room, nearest to the start first. */
function choose(land: Land, gardens: readonly Garden[], spots: Spot[], most: number, apart: number): Spot[] {
  const { spawn } = land.map, kept: Spot[] = [];
  for (const spot of spots.sort((a, b) => far(a, spawn) - far(b, spawn))) {
    if (kept.length === most) break;
    if (far(spot, spawn) < 2 || gardens.some(g => far(spot, g) < g.radius + 0.5) || !land.isFree(spot.x, spot.z, ROOM)) continue;
    // A rock or bush just in front would hide it.
    if (land.map.scenery.some(s => s.kind !== 'oak' && inFront(s, spot, 1.8, 0.8))) continue;
    if (kept.every(k => far(k, spot) >= apart)) kept.push(spot);
  }
  return kept;
}

/** Where branches can lie under a tree: one or two on the side that you look from, where the trunk doesn't hide them. The tree's roots keep off them. */
export function branchesUnder(tree: Scenery): Spot[] {
  const roll = (salt: number) => chance(tree.id, 7, salt);
  return Array.from({ length: roll(1) < 0.5 ? 2 : 1 }, (_, i) => {
    const angle = Math.PI / 4 + (i ? -1 : 1) * (0.25 + roll(2 + i) * 0.6), away = tree.radius + 0.65 + roll(4 + i) * 0.5;
    return { x: tree.x + Math.cos(angle) * away, z: tree.z + Math.sin(angle) * away };
  });
}
export function branchSpots(land: Land, gardens: readonly Garden[]): Spot[] {
  const { scenery, spawn } = land.map, oaks = scenery.filter(s => s.kind === 'oak'), spots: Spot[] = [];
  for (const tree of oaks) {
    if (far(tree, spawn) > FAR) continue;
    // Another treetop would cover the ground here.
    if (oaks.some(o => o !== tree && inFront(o, tree, 6, 2))) continue;
    spots.push(...branchesUnder(tree));
  }
  return choose(land, gardens, spots, BRANCHES, BRANCH_GAP);
}

/** On dry ground along the water. */
export function stoneSpots(land: Land, gardens: readonly Garden[]): Spot[] {
  const { wild, spawn, size } = land.map, spots: Spot[] = [];
  if (!wild) return spots;
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const spot = { x: x + 0.2 + chance(x, z, 81) * 0.6, z: z + 0.2 + chance(x, z, 82) * 0.6 }, shore = wild.shore(spot.x, spot.z);
    if (shore > 0.5 && shore < 1.5 && wild.path(spot.x, spot.z) > 1.2 && far(spot, spawn) < FAR) spots.push(spot);
  }
  return choose(land, gardens, spots, STONES, STONE_GAP);
}

// ---- only in worlds with gear ----
export type Hides = (s: Scenery, x: number, z: number) => boolean;
/** In tiles: no farther than this from the start, so that they are close to where people play. */
export const NEAR = 75;
const REEDS = 24, REED_GAP = 5, MOSSES = 24, MOSS_GAP = 9;
/** Takes what comes first by chance, so that they lie all over and not only near the start. */
export const spread = (...of: Parameters<typeof spreadSlowly>) => atOnce(spreadSlowly(...of));
/** For work that rests again and again: all of it now. */
export function atOnce<T>(work: Generator<void, T>): T { for (;;) { const { done, value } = work.next(); if (done) return value; } }
/** In the order that chance gives them. */
export const shuffled = (spots: readonly Spot[], salt: number): Spot[] => spots.map(spot => ({ spot, order: chance(Math.floor(spot.x), Math.floor(spot.z), salt) })).sort((a, b) => a.order - b.order).map(({ spot }) => spot);
/** The same, resting after every few spots that it looked at closely, and after many that it only passed by, for while people play. */
export const spreadSlowly = (spots: readonly Spot[], most: number, apart: number, salt: number, clear: (spot: Spot) => boolean): Generator<void, Spot[]> => spreadOut(shuffled(spots, salt), most, apart, clear);
/** The same for spots that are `shuffled` already. */
export function* spreadOut(spots: readonly Spot[], most: number, apart: number, clear: (spot: Spot) => boolean): Generator<void, Spot[]> {
  const kept: Spot[] = [], isFar = (a: Spot, b: Spot) => Math.abs(a.x - b.x) >= apart || Math.abs(a.z - b.z) >= apart || far(a, b) >= apart; // the first two are quick, and nearly always enough
  let looked = 0, passed = 0;
  for (const spot of spots) {
    if (kept.length === most) break;
    if (!kept.every(k => isFar(k, spot))) { if (++passed % 2000 === 0) yield; continue; }
    if (++looked % 6 === 0) yield;
    if (clear(spot)) kept.push(spot);
  }
  return kept;
}
/** Free ground in plain sight. */
export const open = (land: Land, closed: readonly Garden[], hides: Hides) => ({ x, z }: Spot) =>
  land.isFree(x, z, 0.35) && !land.inMarket(x, z) && far({ x, z }, land.map.spawn) > 3 && !closed.some(g => far(g, { x, z }) < g.radius + 0.5) && !someAround(land.map.scenery, x, z, s => Math.hypot(s.x - x, s.z - z) < REACH && hides(s, x, z));
/** How far away something can stand and still hide a spot. */
const REACH = 12;
/** The scenery of each land by squares of this reach, made once: a land has thousands of trees, and this is asked thousands of times while people play. */
const squares = new WeakMap<readonly Scenery[], { many: number; at: Map<number, Scenery[]> }>(), square = (x: number, z: number) => Math.floor(z / REACH) * 4096 + Math.floor(x / REACH);
function someAround(scenery: readonly Scenery[], x: number, z: number, is: (s: Scenery) => boolean): boolean {
  let all = squares.get(scenery);
  if (all?.many !== scenery.length) {
    squares.set(scenery, all = { many: scenery.length, at: new Map() });
    for (const s of scenery) { const key = square(s.x, s.z), list = all.at.get(key); if (list) list.push(s); else all.at.set(key, [s]); }
  }
  const middle = square(x, z);
  for (let b = -4096; b <= 4096; b += 4096) for (let a = -1; a <= 1; a++) if (all.at.get(middle + a + b)?.some(is)) return true;
  return false;
}
export const inHollow = (land: Land, { x, z }: Spot) => land.map.wild?.hollow?.(x, z) ?? 0;

/** Whether a tile has water within a few tiles. How far a spot is from the shore takes long to work out, and most of the land is far from any. */
export function besideWater({ map: { tiles, size } }: Land): (x: number, z: number) => boolean {
  const near = new Uint8Array(size * size), reach = 4;
  tiles.forEach((tile, at) => {
    if (tile !== 'water') return;
    const x = at % size, z = Math.floor(at / size), from = Math.max(0, x - reach), to = Math.min(size, x + reach + 1);
    for (let row = Math.max(0, z - reach); row <= Math.min(size - 1, z + reach); row++) near.fill(1, row * size + from, row * size + to);
  });
  return (x, z) => near[z * size + x] === 1;
}
/** Reeds, on the last dry ground along the water of the forest. */
export function reedSpots(land: Land, closed: readonly Garden[], hides: Hides): Spot[] {
  const { wild, spawn, size } = land.map, spots: Spot[] = [];
  if (!wild) return spots;
  const wet = besideWater(land);
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    if (!wet(x, z)) continue;
    const spot = { x: x + 0.2 + chance(x, z, 83) * 0.6, z: z + 0.2 + chance(x, z, 84) * 0.6 }, shore = wild.shore(spot.x, spot.z);
    if (shore > 0.35 && shore < 1.1 && far(spot, spawn) < NEAR && wild.path(spot.x, spot.z) > 1.2 && inHollow(land, spot) === 0) spots.push(spot);
  }
  return spread(spots, REEDS, REED_GAP, 85, open(land, closed, (s, x, z) => hides(s, x, z) || (s.kind === 'oak' && inFront(s, { x, z }, 8 * s.size, 3.4 * s.size))));
}
/** Whether the great vine, which rises in high arches, covers a spot on the screen. Only its low parts are scenery. */
export const vineCovers = (land: Land) => {
  const over = partsOf(land.map.wild).flatMap(({ at, vine }) => Array.from({ length: vine.length * 8 }, (_, i) => {
    const [x, high, z] = along(at, vine, i / (vine.length * 8 - 1)), back = Math.max(0, high) / 0.8391;
    return { x: x - back * 0.6691, z: z - back * 0.7431 };
  }));
  return (spot: Spot) => over.some(o => far(o, spot) < 1.3);
};
/** Moon moss, on open ground all over the Mushroom Hollow. */
export function mossSpots(land: Land, closed: readonly Garden[], hides: Hides): Spot[] {
  const { wild, size } = land.map, spots: Spot[] = [];
  if (!wild?.hollow) return spots;
  for (let z = 0; z < size; z += 2) for (let x = 0; x < size; x += 2) {
    const spot = { x: x + chance(x, z, 88) * 2, z: z + chance(x, z, 89) * 2 };
    if (inHollow(land, spot) === 1 && wild.path(spot.x, spot.z) > 1.2 && wild.shore(spot.x, spot.z) > 1) spots.push(spot);
  }
  const free = open(land, closed, hides), covered = vineCovers(land), wide = land.map.places ? 1.6 : 1;
  return spread(spots, MOSSES, MOSS_GAP * wide, 90, spot => free(spot) && !covered(spot) && land.isFree(spot.x, spot.z, 1.2));
}
/** On the mountain, in its own tiles, see mountain.ts. Picked where the painted ground is level and nothing hides it, which only the drawing knows: edelweiss in the meadows, ice in the snow. */
const ON_MOUNTAIN = {
  edelweiss: [[15,9.5], [-6.5,-7.5], [10.5,1], [-11,11.5], [6.5,11], [-20,-21.5], [12.5,-6], [-0.5,0], [1.5,27.5], [-3.5,-19.5], [-8,2.5], [-13,33], [22,-7.5]],
  ice_shard: [[-22,-14.5], [-18,13.5], [-16,-6], [-12,1.5], [-15,-13], [0,-24], [12,-17], [20,1], [16,12.5], [17,-5.5], [21.5,-19]],
} as const;
export function mountainSpots(land: Land, closed: readonly Garden[], item: keyof typeof ON_MOUNTAIN): Spot[] {
  if (!land.map.mountain) return [];
  return ON_MOUNTAIN[item].map(([u, v]) => fromMountain(u, v)).filter(({ x, z }) => land.isFree(x, z, 0.35) && !closed.some(g => far(g, { x, z }) < g.radius + 0.5));
}
