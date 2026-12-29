// The file that the build makes for the land everyone plays on, so that the world starts at once after an update instead of making its land for seconds. See rules/ahead.ts.
import { makeWith } from '../rules/ahead';
import { LANDS, type LandName } from '../rules/lands';
import type { Scenery, Solid, Tile, WorldMap } from '../rules/map';

/** Where it lies beside the page, compressed. */
export const landFile = (name: LandName) => `/lands/${name}.gz`;

const TILES: readonly Tile[] = ['grass', 'path', 'water'];
interface Lists { readonly name: LandName; readonly scenery: Scenery[]; readonly solids: Solid[]; /** How many tiles in a row are the same, and which. */ readonly tiles: number[]; /** The length of each grid in bytes. */ readonly grids: number[] }

/** The file for a land: the length of the lists, the lists, and then the grids. */
export function writeLand(name: LandName): Uint8Array {
  const run = { reading: false, all: [] as Uint8Array[], next: 0 }, map = makeWith(run, LANDS[name]), tiles: number[] = [];
  map.tiles.forEach((tile, i) => { if (tile === map.tiles[i - 1]) tiles[tiles.length - 2]!++; else tiles.push(1, TILES.indexOf(tile)); });
  const lists = new TextEncoder().encode(JSON.stringify({ name, scenery: [...map.scenery], solids: [...map.solids ?? []], tiles, grids: run.all.map(g => g.length) } satisfies Lists));
  const file = new Uint8Array(4 + lists.length + run.all.reduce((sum, g) => sum + g.length, 0));
  new DataView(file.buffer).setUint32(0, lists.length);
  file.set(lists, 4);
  let at = 4 + lists.length;
  for (const grid of run.all) { file.set(grid, at); at += grid.length; }
  return file;
}

/** Made out here, because a function made in readLand would keep the whole file in memory, which is larger than the land. */
const noChunks = () => { throw new Error('Only a land that was made whole knows its chunks'); };
/** The same land as LANDS makes, except that nobody can ask it what stands in one chunk, which only drawing does. */
export function readLand(name: LandName, file: Uint8Array): WorldMap {
  const long = new DataView(file.buffer, file.byteOffset).getUint32(0), lists = JSON.parse(new TextDecoder().decode(file.subarray(4, 4 + long))) as Lists;
  if (lists.name !== name) throw new Error(`This file is of ${lists.name}`);
  let at = 4 + long;
  const run = { reading: true, all: lists.grids.map(length => file.subarray(at, at += length)), next: 0 }, map = makeWith(run, LANDS[name]);
  if (run.next !== run.all.length) throw new Error('This file is of another land');
  const tiles: Tile[] = [];
  for (let i = 0; i < lists.tiles.length; i += 2) for (let n = lists.tiles[i]!, tile = TILES[lists.tiles[i + 1]!]!; n > 0; n--) tiles.push(tile);
  return { ...map, tiles, scenery: lists.scenery, solids: lists.solids, wild: { ...map.wild!, scenery: noChunks } };
}
