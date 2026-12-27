// More of the same forest to the south and east, so that there are places a walk away from the start.
import { listsKnown } from './ahead';
import { CHUNK, type Wild } from './forest';
import type { Scenery, Tile, WorldMap } from './map';

const SLOTS = 8; // as in forest.ts
/** Numbers of what stands on the new ground begin here, between those of the forest and of the clearing. Saves hold them. */
const FIRST = 50_000;

/**
 * The same land with its south and east edges moved out. Everything on the old ground keeps its place and number.
 * A land can be made wider again with numbers of its own, `first`. `grown` is how many chunks across the forest was that it all grows from.
 */
export function wider(land: WorldMap, size: number, first = FIRST, grown = land.size / CHUNK): WorldMap {
  const old = land.wild!, was = land.size / CHUNK, chunks = size / CHUNK;
  const isNew = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx < chunks && cz < chunks && (cx >= was || cz >= was);
  const wild: Wild = {
    ...old,
    scenery: (cx, cz) => {
      const here = old.scenery(cx, cz);
      // The forest grows past its edge too, but only for looks: the numbers there match those of real trees.
      return isNew(cx, cz) ? here.map(s => ({ ...s, id: first + (cz * chunks + cx) * SLOTS + (s.id - (cz * grown + cx) * SLOTS) })) : here;
    },
  };
  const tiles: Tile[] = [], scenery: Scenery[] = [...land.scenery];
  if (!listsKnown()) for (let z = 0; z < size; z++) for (let x = 0; x < size; x++)
    tiles.push(x < land.size && z < land.size ? land.tiles[z * land.size + x]! : old.shore(x + 0.5, z + 0.5) < -0.1 ? 'water' : old.path(x + 0.5, z + 0.5) < 1 ? 'path' : 'grass');
  if (!listsKnown()) for (let cz = 0; cz < chunks; cz++) for (let cx = 0; cx < chunks; cx++) if (isNew(cx, cz)) scenery.push(...wild.scenery(cx, cz));
  return { ...land, size, tiles, scenery, wild };
}

const DRY = 20; // a whole lake fits, and no other one comes this close
/** The same land without the lake around a spot, so that nothing built there ends up in water. */
export function withoutLake(land: WorldMap, { x: midX, z: midZ }: { readonly x: number; readonly z: number }): WorldMap {
  const old = land.wild!, { size } = land, near = (x: number, z: number) => (x - midX) * (x - midX) + (z - midZ) * (z - midZ) < DRY * DRY;
  const wild: Wild = { ...old, shore: (x, z) => (near(x, z) ? Math.max(6, old.shore(x, z)) : old.shore(x, z)) };
  return { ...land, wild, tiles: land.tiles.map((tile, i): Tile => (tile === 'water' && near((i % size) + 0.5, Math.floor(i / size) + 0.5) ? 'grass' : tile)) };
}
