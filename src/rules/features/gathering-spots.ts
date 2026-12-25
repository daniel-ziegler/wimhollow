// Where branches and stones lie. Worked out from the land, so any wild land has them, and always in the same places.
import { chance } from '../forest';
import type { Land } from '../land';
import type { Scenery } from '../map';

export interface Spot { x: number; z: number }
/** Ground to stay out of. */
interface Garden extends Spot { radius: number }

const FAR = 30; // tiles from the start
const BRANCHES = 32, STONES = 8;
const ROOM = 0.3;
// The ground is cleared around each one, so stones lie far enough apart to leave most of the shore its reeds and flowers.
const BRANCH_GAP = 0.9, STONE_GAP = 3.4;

const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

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
