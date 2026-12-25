// More of the same forest to the south and east, so that there are places a walk away from the start.
import { CHUNK, type Wild } from './forest';
import type { Scenery, Tile, WorldMap } from './map';

const SLOTS = 8; // as in forest.ts
/** Numbers of what stands on the new ground begin here, between those of the forest and of the clearing. Saves hold them. */
const FIRST = 50_000;

/** The same land with its south and east edges moved out. Everything on the old ground keeps its place and number. */
export function wider(land: WorldMap, size: number): WorldMap {
  const old = land.wild!, was = land.size / CHUNK, chunks = size / CHUNK;
  const isNew = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx < chunks && cz < chunks && (cx >= was || cz >= was);
  const wild: Wild = {
    ...old,
    scenery: (cx, cz) => {
      const here = old.scenery(cx, cz);
      // The forest grows past its edge too, but only for looks: the numbers there match those of real trees.
      return isNew(cx, cz) ? here.map(s => ({ ...s, id: FIRST + (cz * chunks + cx) * SLOTS + (s.id - (cz * was + cx) * SLOTS) })) : here;
    },
  };
  const tiles: Tile[] = [], scenery: Scenery[] = [...land.scenery];
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++)
    tiles.push(x < land.size && z < land.size ? land.tiles[z * land.size + x]! : old.shore(x + 0.5, z + 0.5) < -0.1 ? 'water' : old.path(x + 0.5, z + 0.5) < 1 ? 'path' : 'grass');
  for (let cz = 0; cz < chunks; cz++) for (let cx = 0; cx < chunks; cx++) if (isNew(cx, cz)) scenery.push(...wild.scenery(cx, cz));
  return { ...land, size, tiles, scenery, wild };
}
