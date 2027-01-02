// A forest grown from a seed. Every browser and the server must grow the same one, so this uses only whole-number
// mixing, + - * / and square roots, which give the same answer everywhere. Math.sin and friends may not.
//
// Trees keep their number for good, and saves hold those numbers. So once people have changed a world grown by this
// code, don't change what it grows: copy it, change the copy, and give that a new name in lands.ts.
import { listsKnown } from './ahead';
import type { Coast } from './coast';
import type { River } from './brook';
import type { People } from './countries';
import type { Deck } from './decks';
import type { Drop } from './divided-land';
import { seeded, type Scenery, type Tile, type WorldMap } from './map';

export const CHUNK = 8; // tiles along each side of a chunk
const SLOTS = 8; // the most trees, bushes and rocks one chunk can hold

/** What drawing needs to know about grown land, at any point and also past the edge of the world. */
export interface Wild {
  /** Tiles to the middle of the nearest path. */
  path(x: number, z: number): number;
  /** Roughly how many tiles to the water's edge. Below 0 is water. */
  shore(x: number, z: number): number;
  /** 0 in a glade to 1 in deep woods. */
  woods(x: number, z: number): number;
  /** How much of the Mushroom Hollow is here, from 0 to 1. Only on land that has it. */
  hollow?(x: number, z: number): number;
  /** Its middle. */
  hollowAt?: { readonly x: number; readonly z: number };
  /** Where a path of flat stones runs, from 0 to 1. Its edge is at a half. Only for looks. */
  stony?(x: number, z: number): number;
  /** Tiles to the middle of the nearest path of bare earth, on land that has a stone one too. Only for looks. */
  earthen?(x: number, z: number): number;
  /** The middle of its newer part, on land where the Hollow has grown. */
  hollowBeyond?: { readonly x: number; readonly z: number };
  /** What the third and largest part of the Hollow is measured from, on land that has it. */
  hollowWider?: { readonly x: number; readonly z: number };
  /** Ground that is bare by itself, from 0 to 1. Its edge is at a half. */
  bare?(x: number, z: number): number;
  /** How high the ground is drawn, on land with a steep bank. Nobody can walk there. */
  raised?(x: number, z: number): number;
  /** How far the waterfall is from where rules/waterfall.ts measures it, in whole tiles. */
  falls?: { readonly x: number; readonly z: number };
  /** Whether the forest has ended here and something else is drawn, on land with the mountain. */
  beyond?(x: number, z: number): boolean;
  /** What the ground is past the edges of the map, on land that goes on there. Its trees have numbers of their own. */
  apron?(x: number, z: number): Tile;
  /** Which of the areas in areas-map.ts this is in, by its place in the list, or -1. */
  area?(x: number, z: number): number;
  /** The area that the ground looks like, for drawing only: the lab's islands lie in none. */
  homes?(x: number, z: number): number;
  /** How much of a people's homeland this is, from 0 to 1, see countries.ts. */
  country?(x: number, z: number): number;
  /** Whose it is there, or the closest one. */
  people?(x: number, z: number): People | null;
  /** Tiles from here to the edge of that area. */
  deep?(x: number, z: number): number;
  /** Bridges and stones that people walk on over water. */
  decks?: readonly Deck[];
  /** The river that runs through the Boulder Brook, on land where it winds. */
  river?: River;
  /** More rivers, on land that has them. */
  also?: readonly River[];
  /** Steps down in the land, see divided-land.ts. */
  drops?: readonly Drop[];
  /** Whether a place is on the plateau where everyone starts, on land where a deep river runs around it. */
  start?(x: number, z: number): boolean;
  /** Where the land ends in the sea, on land that is an island. */
  coast?: Coast;
  /** Nothing grows here but grass and daisies. */
  plain?: true;
  /** Beside that: where a thicket of ferns grows on it. */
  ferns?(x: number, z: number): boolean;
  /** But trees stand on it, so the page makes their shapes. */
  trees?: true;
  /** What stands in one chunk. */
  scenery(cx: number, cz: number): Scenery[];
}

/** A repeatable number from 0 to 1 for a whole-numbered spot. */
export function chance(x: number, z: number, salt: number): number {
  let a = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(salt, 1274126177);
  a = Math.imul(a ^ (a >>> 13), 1103515245);
  a = Math.imul(a ^ (a >>> 16), 2246822519);
  return ((a ^ (a >>> 13)) >>> 0) / 4294967296;
}
/** Smooth hills and valleys between 0 and 1, about one per unit. */
export function noise(x: number, z: number, salt: number): number {
  const i = Math.floor(x), j = Math.floor(z);
  let u = x - i, v = z - j;
  u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
  return (chance(i, j, salt) * (1 - u) + chance(i + 1, j, salt) * u) * (1 - v) + (chance(i, j + 1, salt) * (1 - u) + chance(i + 1, j + 1, salt) * u) * v;
}
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

/** How thick an oak's trunk is for its size. */
export const oakThick = (id: number) => 0.88 + 0.26 * chance(id, 3, 62);
const MOST_FOOT = 0.72; // someone who touches it is then never more than one tile over, where Land looks
/** How far from the middle an oak stops people: at the foot of its trunk, as trunks.ts draws it. Its roots can be walked over.
 * `radius` on the map is smaller. What grows and lies around trees is worked out with that, so it has to stay. */
export const oakFoot = ({ id, size }: Scenery) => Math.min(MOST_FOOT, 0.58 * size * oakThick(id));

export function forest(seed: number, size = 128): WorldMap {
  const random = seeded(seed), salt = () => Math.floor(random() * 1e9);
  const [bendA, bendB, edge, lake, wood, stand] = [salt(), salt(), salt(), salt(), salt(), salt()] as const;
  const mid = size / 2, spawn = { x: mid, z: mid }, chunks = size / CHUNK, LAKES = 40;

  const shore = (x: number, z: number) => {
    const ragged = (noise(x * 0.45, z * 0.45, edge) - 0.5) * 1.6;
    let near = (length((x - mid + 10) / 5.4, (z - mid - 5) / 3.8) - 1) * 4.4;
    const i = Math.floor(x / LAKES), j = Math.floor(z / LAKES);
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
      if (chance(a, b, lake) > 0.6) continue;
      const lx = (a + 0.2 + 0.6 * chance(a, b, lake + 1)) * LAKES, lz = (b + 0.2 + 0.6 * chance(a, b, lake + 2)) * LAKES;
      if (length(lx - mid, lz - mid) > 22) near = Math.min(near, length(x - lx, z - lz) - 3 - 3 * chance(a, b, lake + 3));
    }
    return near + ragged;
  };
  const line = (along: number, bend: number) => (noise(along * 0.07, 0.5, bend) - noise(mid * 0.07, 0.5, bend)) * 24;
  const path = (x: number, z: number) => shore(x, z) < 0.9 ? 99 : Math.min(Math.abs(x - mid - line(z, bendA)), Math.abs(z - mid - line(x, bendB))) * 0.85;
  const woods = (x: number, z: number) => {
    const open = Math.min(1, Math.max(0, (length(x - mid, z - mid) - 5) / 5));
    return Math.min(1, Math.max(0, (noise(x * 0.075, z * 0.075, wood) - 0.26) * 4.5)) * open;
  };
  const scenery = (cx: number, cz: number) => {
    const found: Scenery[] = [];
    for (let slot = 0; slot < SLOTS; slot++) {
      const cell = slot % 4, a = cx * 2 + (cell % 2), b = cz * 2 + (cell >> 1), at = stand + slot * 16;
      const tree = slot < 4, spread = tree ? 0.6 : 0.9, off = (1 - spread) / 2;
      const x = (a + off + spread * chance(a, b, at)) * (CHUNK / 2), z = (b + off + spread * chance(a, b, at + 1)) * (CHUNK / 2);
      const roll = chance(a, b, at + 2), scale = chance(a, b, at + 3), deep = woods(x, z), water = shore(x, z);
      if (path(x, z) < 1.7 || water < (tree ? 1.5 : 0.7) || length(x - mid, z - mid) < 5) continue;
      const id = (cz * chunks + cx) * SLOTS + slot;
      if (tree) { if (roll < deep * 0.92 + 0.05) found.push({ id, kind: 'oak', x, z, radius: 0.3 + scale * 0.1, size: 0.8 + scale * 0.45 }); }
      else if (found.some(s => length(s.x - x, s.z - z) < 1.5)) continue;
      else if (water < 1.6 ? roll < 0.6 : roll < 0.05) found.push({ id, kind: 'rock', x, z, radius: 0.35 + scale * 0.2, size: 0.8 + scale * 0.5 });
      else if (roll < 0.4) found.push({ id, kind: 'bush', x, z, radius: 0.4 + scale * 0.2, size: 0.8 + scale * 0.5 });
    }
    return found;
  };

  const tiles: Tile[] = [], all: Scenery[] = [];
  if (!listsKnown()) for (let z = 0; z < size; z++) for (let x = 0; x < size; x++)
    tiles.push(shore(x + 0.5, z + 0.5) < -0.1 ? 'water' : path(x + 0.5, z + 0.5) < 1 ? 'path' : 'grass');
  if (!listsKnown()) for (let cz = 0; cz < chunks; cz++) for (let cx = 0; cx < chunks; cx++) all.push(...scenery(cx, cz));
  return { size, tiles, scenery: all, spawn, wild: { path, shore, woods, scenery } };
}
