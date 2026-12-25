// The clearing deep in the forest where the last fence garden lies, and the dense trees around it. See features/grove.ts for the way there.
import { CHUNK, type Wild } from './forest';
import type { Scenery, WorldMap } from './map';

/** The middle of the clearing and how far its open ground reaches. */
export const CLEARING = { x: 98, z: 28, reach: 9 };
/** Trees, bushes and rocks of the forest that stood on the open ground and the path, or hid a garden from the camera. */
const GONE: ReadonlySet<number> = new Set([347, 354, 355, 472, 473, 474, 475, 480, 481, 482, 483, 485, 486, 488, 490, 492, 593, 595, 600, 608, 613, 616, 617, 724]);
/** Oaks that make the forest dense there: x, z and size. They were picked to stand in front of nothing that you have to see. */
const MORE: readonly (readonly [x: number, z: number, size: number])[] = [
  [98.8, 17.26, 1.32], [104.56, 40.86, 1.12], [92.67, 14.95, 1.09], [104.83, 14.21, 1.21], [103.6, 17.83, 1.35], [86.97, 27.91, 1.06],
  [108.53, 19.61, 1.29], [88.09, 30.32, 1.18], [107.61, 40.64, 1.19], [111.87, 26.38, 1.05], [96.08, 15.88, 1.24], [97.6, 13.13, 1.22],
  [106.78, 21.71, 1.23], [91.6, 20.36, 0.99], [86.31, 32.39, 1.2], [83.72, 24.45, 1.07], [100.41, 15.08, 0.96], [97.49, 39.92, 0.97],
  [105.6, 19.16, 1.26], [96.02, 42.79, 1.03], [86.93, 16.88, 1.05], [112.88, 32.22, 1.19], [107.86, 16.72, 1.27], [101.95, 41.33, 1.06],
  [112.52, 29.51, 1.13], [110.42, 35.08, 1.1], [110.6, 22.72, 1.15], [108.74, 38.25, 1], [107.91, 27.05, 0.96], [89.45, 15.81, 1.09],
  [101.11, 18.22, 1.04], [107.26, 24.21, 1.14], [95.15, 40.47, 0.99], [105.93, 38.27, 0.96], [111.64, 19.65, 1.12], [102.13, 12.6, 1.24],
  [110.23, 32.68, 1.05],
];
/** Far above every number of the forest, because saves hold the numbers of felled trees. Only ever add to the end of MORE. */
const FIRST = 90_000;

/** The same land with the clearing in it. Every tree that stays keeps its number. */
export function withClearing(land: WorldMap): WorldMap {
  const old = land.wild!, byChunk = new Map<string, Scenery[]>();
  MORE.forEach(([x, z, size], i) => {
    const key = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`, list = byChunk.get(key) ?? [];
    list.push({ id: FIRST + i, kind: 'oak', x, z, radius: 0.35, size });
    byChunk.set(key, list);
  });
  const stays = (s: Scenery) => !GONE.has(s.id);
  const wild: Wild = {
    ...old,
    // Flowers in the clearing, and shade under the trees around it.
    woods: (x, z) => {
      const dx = x - CLEARING.x, dz = z - CLEARING.z, out = Math.sqrt(dx * dx + dz * dz) - CLEARING.reach;
      return out > 9 ? old.woods(x, z) : out > 1 ? Math.max(old.woods(x, z), Math.min(1, (9 - out) / 3)) : Math.min(1, Math.max(0, out));
    },
    // Trees past the edge of the world can have the same numbers, but the clearing is far from any edge.
    scenery: (cx, cz) => (cx < 0 || cz < 0 || cx * CHUNK >= land.size || cz * CHUNK >= land.size ? old.scenery(cx, cz) : [...old.scenery(cx, cz).filter(stays), ...(byChunk.get(`${cx},${cz}`) ?? [])]),
  };
  return { ...land, scenery: [...land.scenery.filter(stays), ...[...byChunk.values()].flat()], wild };
}
