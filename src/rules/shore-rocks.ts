// Rocks and boulders along the water, unevenly: some alone, some in twos, and long stretches of shore without any.
import { CHUNK, type Wild } from './forest';
import type { Scenery, WorldMap } from './map';

/** Where each lies and how big it is. Saves hold their numbers, and people have been there, so don't change the list: other rocks need a list and a land name of their own. */
export type ShoreRocks = readonly (readonly [x: number, z: number, size: number])[];

/** Numbers of these rocks begin here, after the trees of redrawn-land.ts. */
const FIRST = 130_000;

/** The same land with these rocks on it. Everything else keeps its place and number. */
export function withShoreRocks(land: WorldMap, rocks: ShoreRocks): WorldMap {
  const old = land.wild!, byChunk = new Map<string, Scenery[]>();
  const added = rocks.map(([x, z, size], i): Scenery => ({ id: FIRST + i, kind: 'rock', x, z, radius: size * 0.42, size, ...((old.hollow?.(x, z) ?? 0) > 0.5 ? { look: 0 } : {}) }));
  for (const s of added) { const key = `${Math.floor(s.x / CHUNK)},${Math.floor(s.z / CHUNK)}`; byChunk.set(key, [...(byChunk.get(key) ?? []), s]); }
  const wild: Wild = { ...old, scenery: (cx, cz) => [...old.scenery(cx, cz), ...(byChunk.get(`${cx},${cz}`) ?? [])] };
  return { ...land, wild, scenery: [...land.scenery, ...added] };
}
