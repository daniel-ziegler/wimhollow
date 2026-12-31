// A few ponds that ran out into sharp points or were cut off along a straight side, made round. The noise that draws a pond's shore folds in some places,
// and where another way or slope pushed it back its edge came out straight.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same. Once people play there, never change it: a newer look needs a new layer and a new name in lands.ts.
import { noise, type Wild } from './forest';
import type { Scenery, Tile, WorldMap } from './map';

const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
/** Each pond is as wide as `wide` around the line from one point to the other. */
interface Pond { readonly from: readonly [x: number, z: number]; readonly to: readonly [x: number, z: number]; readonly wide: number }
const PONDS: readonly Pond[] = [
  { from: [67.6, 382.2], to: [70.6, 385.2], wide: 3.6 },
  { from: [307.6, 152.9], to: [314.2, 156.2], wide: 2.6 },
  { from: [416.3, 229.9], to: [418.4, 233.4], wide: 4 },
];
const REACH = 9; // how far around that line anything changes

/** How far a place is from the shore of the pond it is at, or null away from all of them. */
function pondAt(x: number, z: number): number | null {
  for (const { from: [ax, az], to: [bx, bz], wide } of PONDS) {
    if (x < Math.min(ax, bx) - REACH || x > Math.max(ax, bx) + REACH || z < Math.min(az, bz) - REACH || z > Math.max(az, bz) + REACH) continue;
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), off = length(x - ax - t * dx, z - az - t * dz);
    if (off < REACH) return off - wide + (noise(x * 0.32, z * 0.32, 991) - 0.5) * 1.7 + (noise(x * 0.9, z * 0.9, 992) - 0.5) * 0.4;
  }
  return null;
}

export function withRounderPonds(land: WorldMap): WorldMap {
  const old = land.wild!, { size } = land, shore = (x: number, z: number) => pondAt(x, z) ?? old.shore(x, z);
  const path = (of: (x: number, z: number) => number) => (x: number, z: number) => { const pond = pondAt(x, z); return pond !== null && pond < 0.9 ? 99 : of(x, z); };
  const stays = (s: Scenery) => { const pond = pondAt(s.x, s.z); return pond === null || pond > (s.kind === 'hollowtree' || s.kind === 'oak' ? 1.2 : 0.8); };
  const gone = new Set<number>(), scenery = land.scenery.filter(s => stays(s) || (gone.add(s.id), false)), known = new Map<number, Scenery[]>();
  const wild: Wild = {
    ...old, shore, path: path(old.path), ...(old.earthen && { earthen: path(old.earthen) }),
    scenery: (cx, cz) => { const key = (cz + 50) * 1000 + cx; let all = known.get(key); if (!all) known.set(key, all = old.scenery(cx, cz).filter(stays)); return all; },
  };
  const tiles = land.tiles.map((tile, i): Tile => {
    const pond = pondAt((i % size) + 0.5, Math.floor(i / size) + 0.5);
    return pond === null ? tile : pond < -0.1 ? 'water' : tile === 'water' ? 'grass' : tile;
  });
  return { ...land, tiles, scenery, wild, ...(land.solids && { solids: land.solids.filter(s => s.of === undefined || !gone.has(s.of)) }) };
}
