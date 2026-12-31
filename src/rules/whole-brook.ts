// The Boulder Brook without the one spot of Mushroom Hollow that lay in the middle of it: purple ground with two purple trees. Becca wants it gone.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same. Once people play there, never change it: a newer look needs a new layer and a new name in lands.ts.
import type { Wild } from './forest';
import type { Scenery, WorldMap } from './map';

const SPOT = { x: 346, z: 621, reach: 14 };
const inSpot = (x: number, z: number) => { const dx = x - SPOT.x, dz = z - SPOT.z; return dx * dx + dz * dz < SPOT.reach * SPOT.reach; };

export function withWholeBrook(land: WorldMap): WorldMap {
  const old = land.wild!, stays = (s: Scenery) => s.kind !== 'hollowtree' || !inSpot(s.x, s.z), known = new Map<number, Scenery[]>();
  const gone = new Set(land.scenery.filter(s => !stays(s)).map(s => s.id));
  const wild: Wild = {
    ...old, hollow: (x, z) => (inSpot(x, z) ? 0 : old.hollow!(x, z)),
    scenery: (cx, cz) => { const key = (cz + 50) * 1000 + cx; let all = known.get(key); if (!all) known.set(key, all = old.scenery(cx, cz).filter(stays)); return all; },
  };
  return { ...land, wild, scenery: land.scenery.filter(stays), ...(land.solids && { solids: land.solids.filter(s => s.of === undefined || !gone.has(s.of)) }) };
}
