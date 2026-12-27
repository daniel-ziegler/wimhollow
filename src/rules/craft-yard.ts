// The meadow with a few trees of each kind and a pond, for the page where gathering and crafting are tried (/?test=craft). What else stands there is laid by features/yard-try.ts.
import { GRANDS } from './areas-map';
import { chance, CHUNK, noise } from './forest';
import { tileAt, type Scenery, type SceneryKind, type Tile, type WorldMap } from './map';
import { meadow } from './meadow';

const MIDDLE = 32;
/** A spot by how it looks on the screen: so many tiles to the right of the middle, and so many up. */
export const onYard = (right: number, up: number) => ({ x: MIDDLE + 0.743 * right - 0.669 * up, z: MIDDLE - 0.669 * right - 0.743 * up });

const POND = { ...onYard(8.5, -5.5), radius: 3.3 };
/** Where the purple trees stand, on ground like that of the Hollow. */
const PURPLE = { ...onYard(0.5, 11), radius: 5 };
const BIRCH = GRANDS.findIndex(g => g.key === 'birch1');
/** right, up and which tree. All of them stand up the screen, so that no treetop hides anything. */
const TREES: readonly (readonly [right: number, up: number, kind: SceneryKind])[] = [
  [-6.5, 4.5, 'oak'], [-10, 6.5, 'oak'], [-7, 9, 'oak'], [-11.5, 2, 'oak'],
  [-2, 9.5, 'hollowtree'], [2.4, 10, 'hollowtree'], [0.4, 13.5, 'hollowtree'],
  [5, 8, 'grand'], [7.8, 6.8, 'grand'], [9.4, 9.4, 'grand'], [11.6, 6.2, 'grand'],
];

export function craftYard(): WorldMap {
  const land = meadow(), { size } = land;
  const shore = (x: number, z: number) => Math.hypot(x - POND.x, z - POND.z) - POND.radius + (noise(x * 0.6, z * 0.6, 77) - 0.5) * 1.1;
  const tiles = land.tiles.map((tile, i): Tile => (shore((i % size) + 0.5, Math.floor(i / size) + 0.5) < -0.1 ? 'water' : tile));
  const scenery = TREES.map(([right, up, kind], id): Scenery => {
    const at = onYard(right, up), roll = chance(id, 5, 78);
    return kind === 'grand' ? { id, kind, ...at, radius: GRANDS[BIRCH]!.foot, size: 0.95 + roll * 0.1, look: BIRCH + id % 4 } : { id, kind, ...at, radius: 0.35, size: 0.95 + roll * 0.2 };
  });
  const inChunk = (cx: number, cz: number) => scenery.filter(s => Math.floor(s.x / CHUNK) === cx && Math.floor(s.z / CHUNK) === cz);
  const hollow = (x: number, z: number) => Math.min(1, Math.max(0, (PURPLE.radius - Math.hypot(x - PURPLE.x, z - PURPLE.z)) / 1.6 + (noise(x * 0.7, z * 0.7, 79) - 0.5)));
  return { ...land, tiles, scenery, calm: true, wild: { ...land.wild!, shore, hollow, area: () => -1, deep: () => 99, scenery: inChunk, trees: true } };
}
/** Whether something can stand there without getting wet. */
export const isDryYard = (land: WorldMap, x: number, z: number) => tileAt(land, x, z) === 'grass' && land.wild!.shore(x, z) > 0.6;
