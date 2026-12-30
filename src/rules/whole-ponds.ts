// Two ponds that ended in a straight line, made whole. The Mushroom Hollow was widened twice, and each part only draws its own water,
// so a pool that lies across the edge of an older part was cut there. And the little pond beside the start was cut where the piece of land ends that moved with it.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import type { Wild } from './forest';
import { MIDDLE, poolsAt } from './hollow-wide';
import type { Scenery, Tile, WorldMap } from './map';
import { fromFalls } from './waterfall';

const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
/** The middle of the cut pool, from the middle of the widest part, and how far around it anything changes. */
const POOL = { x: 24.1, z: -54 }, REACH = 9;
/** Where the little pond was cut, in tiles down the screen from the falls, and how far before that its end begins to round. */
const CUT = 12, ROUND = 2.2;

export function withWholePonds(land: WorldMap): WorldMap {
  const old = land.wild!, { size } = land, middle = old.hollowWider!, falls = old.falls!, x0 = middle.x + POOL.x, z0 = middle.z + POOL.z;
  // The Hollow has moved since its pools were laid out, all of it equally far.
  const pool = (x: number, z: number) => poolsAt(x - middle.x + MIDDLE.x, z - middle.z + MIDDLE.z);
  const atPool = (x: number, z: number) => length(x - x0, z - z0) < REACH;
  const shore = (x: number, z: number) => {
    const was = old.shore(x, z);
    if (atPool(x, z)) return Math.min(was, pool(x, z));
    if (x > 60 || z < 75 || z > 100 || was > 4) return was;
    const { u, v } = fromFalls(x - falls.x, z - falls.z), late = v - (CUT - ROUND);
    return u > -14 && u < 11 && late > 0 && v < CUT ? was + 0.35 * late * late : was;
  };
  const path = (of: (x: number, z: number) => number) => (x: number, z: number) => (atPool(x, z) && shore(x, z) < 0.9 ? 99 : of(x, z));
  const stays = (s: Scenery) => s.kind === 'vine' || !atPool(s.x, s.z) || shore(s.x, s.z) > (s.kind === 'hollowtree' || s.kind === 'oak' ? 1.2 : 0.8);
  const gone = new Set<number>(), scenery = land.scenery.filter(s => stays(s) || (gone.add(s.id), false)), known = new Map<number, Scenery[]>();
  const wild: Wild = {
    ...old, shore, path: path(old.path), ...(old.earthen && { earthen: path(old.earthen) }),
    scenery: (cx, cz) => { const key = (cz + 50) * 1000 + cx; let all = known.get(key); if (!all) known.set(key, all = old.scenery(cx, cz).filter(stays)); return all; },
  };
  const tiles = land.tiles.map((tile, i): Tile => {
    const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5;
    if (atPool(x, z)) return shore(x, z) < -0.1 ? 'water' : tile;
    return tile === 'water' && old.shore(x, z) < -0.1 && shore(x, z) >= -0.1 ? 'grass' : tile;
  });
  return { ...land, tiles, scenery, wild, ...(land.solids && { solids: land.solids.filter(s => s.of === undefined || !gone.has(s.of)) }) };
}
