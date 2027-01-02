// The file that the build makes for the land everyone plays on, so that the world starts at once after an update instead of making its land for seconds. See rules/ahead.ts.
import { makeWith } from '../rules/ahead';
import { LANDS, type LandName } from '../rules/lands';
import type { Scenery, Solid, Tile, WorldMap } from '../rules/map';

/** Where it lies beside the page, compressed. */
export const landFile = (name: LandName) => `/lands/${name}.gz`;

const TILES: readonly Tile[] = ['grass', 'path', 'water'];
/** Numbers of trees, rocks and solid spots that hardly ever repeat. They take less room as numbers than written out, so the lists have a 0 in their place. */
const COLUMNS = ['x', 'z', 'radius', 'size'] as const;
type Row = Partial<Record<(typeof COLUMNS)[number], number>>;
/** How one grid is written: its length in bytes, how many bytes each of its numbers takes, and an earlier grid that it is nearly the same as. */
interface Packed { readonly long: number; readonly wide: number; readonly like?: number }
interface Lists { readonly name: LandName; readonly scenery: Scenery[]; readonly solids: Solid[]; /** How many tiles in a row are the same, and which. */ readonly tiles: number[]; /** The land's own grids, and then the columns of the scenery and of the solids. */ readonly grids: Packed[] }

/** The numbers of one column. A row that hasn't got it gives a 0, and stays without it. */
const columnOf = (rows: readonly Row[], key: (typeof COLUMNS)[number]) => new Uint8Array(Float64Array.from(rows, row => row[key] ?? 0).buffer);
const without = <T extends Row>(rows: readonly T[]): T[] => rows.map(row => { const left = { ...row }; for (const key of COLUMNS) if (left[key] !== undefined) left[key] = 0; return left; });
function putBack(rows: readonly Row[], columns: readonly Uint8Array[]) {
  COLUMNS.forEach((key, c) => { const values = new Float64Array(columns[c]!.slice().buffer); rows.forEach((row, i) => { if (row[key] !== undefined) row[key] = values[i]!; }); });
}

/** An earlier grid that has most of the same bytes. Layers of a land often keep nearly the same grid, too far apart in the file for gzip to notice. */
function likeOf(all: readonly Uint8Array[], n: number): number | undefined {
  const grid = all[n]!; let best: number | undefined, most = grid.length / 2;
  for (let o = 0; o < n; o++) if (all[o]!.length === grid.length) { const other = all[o]!; let same = 0; for (let i = 0; i < grid.length; i++) if (grid[i] === other[i]) same++; if (same > most) { most = same; best = o; } }
  return best;
}

/** The file for a land: the length of the lists, the lists, and then the grids. Nothing is rounded. Of each grid come the first bytes of all its numbers, then all the second ones and so on, and only what differs from the grid that it is like: that makes the compressed file about a third smaller. */
export function writeLand(name: LandName): Uint8Array {
  const run = { reading: false, all: [] as Uint8Array[], wide: [] as number[], next: 0 }, map = makeWith(run, LANDS[name]), tiles: number[] = [], solids = map.solids ?? [];
  map.tiles.forEach((tile, i) => { if (tile === map.tiles[i - 1]) tiles[tiles.length - 2]!++; else tiles.push(1, TILES.indexOf(tile)); });
  const all = [...run.all, ...[map.scenery, solids].flatMap(rows => COLUMNS.map(key => columnOf(rows, key)))], grids = all.map((grid, n): Packed => ({ long: grid.length, wide: run.wide[n] ?? 8, like: likeOf(all, n) }));
  const lists = new TextEncoder().encode(JSON.stringify({ name, scenery: without(map.scenery), solids: without(solids), tiles, grids } satisfies Lists));
  const file = new Uint8Array(4 + lists.length + all.reduce((sum, g) => sum + g.length, 0));
  new DataView(file.buffer).setUint32(0, lists.length);
  file.set(lists, 4);
  let at = 4 + lists.length;
  grids.forEach(({ long, wide, like }, n) => { const grid = all[n]!, other = like === undefined ? null : all[like]!; for (let b = 0; b < wide; b++) for (let i = b; i < long; i += wide) file[at++] = grid[i]! ^ (other ? other[i]! : 0); });
  return file;
}

/** Puts the grids back while the file comes in, so that the file, which is as large as the land, never lies in memory beside it. That was most of what a world needed as it opened, and together it was more than Cloudflare allows. */
export class LandFile {
  /** What came of the lists so far, and how long they are once the first four bytes say so. */
  private head: Uint8Array | null = new Uint8Array(4); private got = 0;
  private lists!: Lists;
  private readonly grids: Uint8Array[] = [];
  /** The grid that is being filled, which byte of its numbers, and where. */
  private n = 0; private b = 0; private i = 0;

  take(bytes: Uint8Array) {
    let at = 0;
    while (this.head && at < bytes.length) {
      const { head } = this, more = bytes.subarray(at, at + head.length - this.got);
      head.set(more, this.got); this.got += more.length; at += more.length;
      if (this.got < head.length) return;
      if (!this.lists && head.length === 4) { this.head = new Uint8Array(new DataView(head.buffer).getUint32(0)); this.got = 0; continue; }
      this.lists = JSON.parse(new TextDecoder().decode(head)) as Lists;
      this.head = null;
    }
    while (at < bytes.length) {
      const packed = this.lists.grids[this.n];
      if (!packed) throw new Error('This file is too long');
      const { long, wide, like } = packed, grid = this.grids[this.n] ??= new Uint8Array(long);
      let { i } = this;
      while (i < long && at < bytes.length) { grid[i] = bytes[at++]!; i += wide; }
      this.i = i;
      if (i < long) return;
      this.b++; this.i = this.b;
      if (this.b < wide && this.i < long) continue;
      if (like !== undefined) { const other = this.grids[like]!; for (let k = 0; k < long; k++) grid[k]! ^= other[k]!; }
      this.n++; this.b = this.i = 0;
    }
  }
  /** Once everything came. Nobody else has the grids, so they are given away. */
  done(): { lists: Lists; grids: Uint8Array[] } {
    if (this.head) throw new Error('This file is cut off');
    // A grid without numbers has no bytes that could begin it.
    for (; this.lists.grids[this.n]?.long === 0; this.n++) this.grids[this.n] = new Uint8Array(0);
    if (this.n !== this.lists.grids.length) throw new Error('This file is cut off');
    return { lists: this.lists, grids: this.grids };
  }
}

/** Made out here, because a function made in readLand would keep the whole file in memory, which is larger than the land. */
const noChunks = () => { throw new Error('Only a land that was made whole knows its chunks'); };
/** The same land as LANDS makes, except that nobody can ask it what stands in one chunk, which only drawing does. */
export function readLand(name: LandName, file: Uint8Array | LandFile): WorldMap {
  let whole: LandFile;
  if (file instanceof Uint8Array) { whole = new LandFile(); whole.take(file); } else whole = file;
  const { lists, grids } = whole.done();
  if (lists.name !== name) throw new Error(`This file is of ${lists.name}`);
  const columns = grids.splice(-2 * COLUMNS.length);
  putBack(lists.scenery, columns.slice(0, COLUMNS.length)); putBack(lists.solids, columns.slice(COLUMNS.length));
  const run = { reading: true, all: grids, wide: [], next: 0 }, map = makeWith(run, LANDS[name]);
  if (run.next !== run.all.length) throw new Error('This file is of another land');
  const tiles: Tile[] = [];
  for (let i = 0; i < lists.tiles.length; i += 2) for (let n = lists.tiles[i]!, tile = TILES[lists.tiles[i + 1]!]!; n > 0; n--) tiles.push(tile);
  return { ...map, tiles, scenery: lists.scenery, solids: lists.solids, wild: { ...map.wild!, scenery: noChunks } };
}
