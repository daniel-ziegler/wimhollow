// The land itself: what each tile is, and the fixed scenery on it.
// Placeholder valley. World generation isn't decided yet: anything that returns a WorldMap can replace valley().

import type { CampSite } from './camps-land';
import type { Country } from './countries';
import type { Wild } from './forest';
import type { MarketShape } from './market';
import type { Places } from './wide-map';

export type Tile = 'grass' | 'path' | 'water' | 'bridge';
export type SceneryKind = 'pine' | 'oak' | 'rock' | 'well' | 'bush' | 'hollowtree' | 'mushroom' | 'odd' | 'vine' | 'boulder' | 'grand';
export interface Scenery { id: number; kind: SceneryKind; x: number; z: number; radius: number; size: number; /** Which version, for kinds whose look is chosen here and not by chance. */ look?: number; /** For a great boulder: its place in GREATS of client/view/forest/rocks.ts. */ shape?: number }
/** A round spot that stops people and isn't drawn. of: the scenery it belongs to, which can be taken away. */
export interface Solid { x: number; z: number; radius: number; of?: number; /** It stops shots too, like a trunk. */ tall?: true }
/** `to`: where a place of the older land is now, and `from` the other way round. `by`: how far the ruined market and the trader's beach went, in one piece and by whole tiles. */
export interface Moves { to(x: number, z: number): readonly [x: number, z: number]; from(x: number, z: number): readonly [x: number, z: number]; readonly by: { readonly x: number; readonly z: number } }
export interface WorldMap {
  size: number;
  tiles: readonly Tile[]; // row by row: tiles[z * size + x]
  scenery: readonly Scenery[];
  /** What stops people besides the scenery: see solid-rocks.ts. */
  solids?: readonly Solid[];
  spawn: { x: number; z: number };
  /** Where the chest stands that the raid's key opens, on land that has a place for it. See features/chest.ts. */
  keyChest?: { x: number; z: number };
  /** The open ground where the Wartlock lives, on land that has a place for it. Nothing can be built there. See features/toad.ts. */
  boss?: { x: number; z: number; radius: number };
  /** More open ground beside it, for the fight. No enemy has its home there, and nothing can be built there either. */
  arena?: { x: number; z: number; radius: number };
  /** Whether the mountain lies past its first corner, see mountain.ts. `climb` is the much larger one. */
  mountain?: true | 'climb';
  /** With the ruined market behind its moon door, see market.ts. */
  market?: MarketShape;
  /** With the start on a plateau of its own and rivers, rocks and steps between the areas, see divided-land.ts. */
  divided?: true;
  /** With the trader's beach shut off by a cliff with a gate, see trader-beach.ts. */
  beachGate?: true;
  /** Enemy camps with land of their own, see camps-land.ts. */
  camps?: readonly CampSite[];
  /** The land around one of them that belongs to who lives there, on trial, see countries.ts. */
  country?: Country;
  /** On land where a part of an older one lies elsewhere now, see wider-field.ts and moved.ts. */
  moved?: Moves;
  /** The open ground where the Seamantis hangs in her silk, on land that has a place for her. No enemy lives there and nothing can be built. See features/bosses/. */
  mantis?: { x: number; z: number; radius: number };
  /** The same for the Bellwether, up on the mountain. */
  ram?: { x: number; z: number; radius: number };
  /** Where the first trail, the puzzles and the areas are, on land that has places of its own for them. See wide-map.ts. */
  places?: Places;
  /** With the cave of the old spirits on land that isn't divided, see cave.ts. */
  cave?: true;
  /** The cave that new players might wake up in, on trial, see wake-room.ts. */
  wake?: true;
  /** Nobody lives here by themselves, on land for testing one thing at a time. */
  empty?: true;
  /** Raiders never come, however much lies in a chest. */
  calm?: true;
  /** Only on land that can be felled and cleared. */
  wild?: Wild;
}

export const tileAt = (map: WorldMap, x: number, z: number): Tile | undefined => {
  const tx = Math.floor(x), tz = Math.floor(z);
  // Some land goes on past the first edges of the map.
  return tx < 0 || tz < 0 || tx >= map.size || tz >= map.size ? map.wild?.apron?.(tx + 0.5, tz + 0.5) : map.tiles[tz * map.size + tx];
};

/** Repeatable random numbers, so the server and every browser build the same land. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const squared = (a: number, b: number) => a * a + b * b;

export function valley(): WorldMap {
  const size = 40, mid = size / 2;
  const tiles: Tile[] = [];
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const cx = x + 0.5, cz = z + 0.5;
    const pond = squared((cx - 29) / 6.2, (cz - 12) / 4.6) < 1;
    // A stream runs from the pond to the north edge.
    const stream = cz <= 9 && Math.abs(cx - 29.5 + (9 - cz) * 0.35) < 1.3;
    const road = Math.abs(cx - mid - (cz - mid) * (cz - mid) * 0.012) < 1.1 && cz > mid;
    const eastRoad = Math.abs(cz - 4.5) < 1.1 && cx > 8;
    const link = Math.abs(cx - 9) < 1.1 && cz > 3.4 && cz < mid + 1;
    const westRoad = Math.abs(cz - mid) < 1.1 && cx > 7.9 && cx < mid + 1;
    const green = squared(cx - mid, cz - mid) < 3.2 * 3.2;
    const path = road || eastRoad || link || westRoad || green;
    tiles.push(pond ? 'water' : stream ? (path ? 'bridge' : 'water') : path ? 'path' : 'grass');
  }
  const map: WorldMap = { size, tiles, scenery: [], spawn: { x: mid, z: mid + 2.2 } };

  const scenery: Scenery[] = [{ id: 0, kind: 'well', x: mid, z: mid, radius: 0.75, size: 1 }];
  const random = seeded(20261225);
  for (let tries = 0; tries < 900 && scenery.length < 110; tries++) {
    const x = 0.8 + random() * (size - 1.6), z = 0.8 + random() * (size - 1.6);
    const roll = random(), scale = random();
    if (squared(x - mid, z - mid) < 6.5 * 6.5) continue;
    let clear = true;
    for (const dx of [-0.9, 0, 0.9]) for (const dz of [-0.9, 0, 0.9]) {
      const tile = tileAt(map, x + dx, z + dz);
      if (tile !== undefined && tile !== 'grass') clear = false;
    }
    if (!clear || scenery.some(s => squared(s.x - x, s.z - z) < 1.9 * 1.9)) continue;
    const kind: SceneryKind = roll < 0.5 ? 'pine' : roll < 0.83 ? 'oak' : 'rock';
    const radius = kind === 'rock' ? 0.4 + scale * 0.25 : 0.32;
    scenery.push({ id: scenery.length, kind, x, z, radius, size: 0.8 + scale * 0.5 });
  }
  return { ...map, scenery };
}
