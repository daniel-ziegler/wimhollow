// The forest with its water, dirt paths and openings where somebody drew them on a map of the world.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { filled } from './ahead';
import { CHUNK, noise, type Wild } from './forest';
import type { Scenery, Tile, WorldMap } from './map';
import { along, TO_HOLLOW, trailTo } from './trail';

type Point = readonly [x: number, z: number];
export interface Layout {
  /** Points around each pond. All the water there is. */
  readonly ponds: readonly (readonly Point[])[];
  /** Points along each path of bare earth. All there are. */
  readonly dirt: readonly (readonly Point[])[];
  /** Numbers of the trees and rocks that are gone. */
  readonly removed: readonly number[];
  readonly oaks: readonly (readonly [x: number, z: number, size: number])[];
}

/** Numbers of the new trees begin here, after everything in hollow-beyond.ts. Saves hold them. */
const FIRST = 120_000;
const PIECES = 6; // straight pieces between two points around a pond, as on the map
const PAST = 16; // how far past the edges of the world there is water to see
const FAR = 9; // tiles. Nobody asks how much further away the water is
const FINE = 0.5, COARSE = 2; // tiles between two known points of the water, and of the woods
const REACH = 5; // tiles over which trees make the ground around them woods
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

/** Numbers on a grid, and evenly between its points. Outside it is `beyond`. */
class Grid {
  readonly across: number;
  readonly values: Float32Array;
  constructor(readonly from: number, to: number, readonly step: number, readonly beyond: number) {
    this.across = Math.floor((to - from) / step) + 1;
    this.values = new Float32Array(this.across * this.across).fill(beyond);
  }
  at(x: number, z: number) {
    const { across, values } = this, a = (x - this.from) / this.step, b = (z - this.from) / this.step, i = Math.floor(a), j = Math.floor(b);
    if (!(i >= 0 && j >= 0 && i < across - 1 && j < across - 1)) return this.beyond;
    const u = a - i, v = b - j, here = j * across + i;
    return (values[here]! * (1 - u) + values[here + 1]! * u) * (1 - v) + (values[here + across]! * (1 - u) + values[here + across + 1]! * u) * v;
  }
  /** Every point of the grid that is at most `reach` from a stretch of the land. */
  near(west: number, east: number, north: number, south: number, reach: number, each: (i: number, x: number, z: number) => void) {
    const { from, step, across } = this, low = (n: number) => Math.max(0, Math.ceil((n - reach - from) / step)), high = (n: number) => Math.min(across - 1, Math.floor((n + reach - from) / step));
    for (let j = low(north); j <= high(south); j++) for (let i = low(west); i <= high(east); i++) each(j * across + i, from + i * step, from + j * step);
  }
}

/** A straight piece from a, `d` long each way. `long` is its length times itself. */
interface Piece { readonly ax: number; readonly az: number; readonly dx: number; readonly dz: number; readonly long: number }
const piece = ([ax, az]: Point, [bx, bz]: Point): Piece => { const dx = bx - ax, dz = bz - az; return { ax, az, dx, dz, long: dx * dx + dz * dz || 1 }; };
/** How far a straight piece is, in tiles times tiles. This runs millions of times while a land is made, so it takes plain numbers. */
export function apart({ ax, az, dx, dz, long }: Piece, x: number, z: number) {
  let t = ((x - ax) * dx + (z - az) * dz) / long;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  const offX = ax + dx * t - x, offZ = az + dz * t - z;
  return offX * offX + offZ * offZ;
}
/** Pieces of a line that lie together, and the box around them. */
interface Stretch { west: number; east: number; north: number; south: number; readonly pieces: Piece[] }
const TOGETHER = 6;
/** Lines in stretches, so that whoever looks for the nearest piece can pass over those that are far away. */
export function stretches(lines: readonly (readonly Point[])[]): Stretch[] {
  const all: Stretch[] = [];
  for (const line of lines) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, b = line[i]!;
    if (i % TOGETHER === 1) all.push({ west: 1e9, east: -1e9, north: 1e9, south: -1e9, pieces: [] });
    const last = all.at(-1)!;
    last.west = Math.min(last.west, a[0], b[0]); last.east = Math.max(last.east, a[0], b[0]); last.north = Math.min(last.north, a[1], b[1]); last.south = Math.max(last.south, a[1], b[1]);
    last.pieces.push(piece(a, b));
  }
  return all;
}

/** How far it is to the water's edge. Below 0 is water. */
function waterOf(ponds: Layout['ponds'], size: number): Grid {
  const water = new Grid(-PAST, size + PAST, FINE, FAR), { values, across } = water, wet = new Uint8Array(values.length);
  filled([values], () => {
    values.fill(FAR * FAR);
    for (const points of ponds) {
      const ring = along(points, PIECES, true);
      ring.forEach((a, n) => {
        const b = ring[(n + 1) % ring.length]!, straight = piece(a, b);
        water.near(Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1]), FAR, (i, x, z) => { const far = apart(straight, x, z); if (far < values[i]!) values[i] = far; });
        // Each piece turns around everything to the right of it. What was turned an odd number of times is inside.
        const [top, low] = a[1] < b[1] ? [a, b] : [b, a];
        for (let j = Math.max(0, Math.ceil((top[1] + PAST) / FINE)); j < across && j * FINE - PAST < low[1]; j++) {
          const x = top[0] + ((j * FINE - PAST - top[1]) / (low[1] - top[1])) * (low[0] - top[0]);
          for (let i = Math.max(0, Math.ceil((x + PAST) / FINE)); i < across; i++) wet[j * across + i]! ^= 1;
        }
      });
    }
    for (let i = 0; i < values.length; i++) values[i] = Math.sqrt(values[i]!) * (wet[i] ? -1 : 1);
  });
  return water;
}

/** The same land with its water, dirt paths and openings as in `layout`. Whatever stays keeps its place and number, and so does the path of stones. */
export function withLayout(land: WorldMap, layout: Layout, stonesAlong = TO_HOLLOW): WorldMap {
  const old = land.wild!, { size } = land, water = waterOf(layout.ponds, size), stones = trailTo(stonesAlong), dirt = stretches(layout.dirt.map(points => along(points, PIECES)));
  const shore = (x: number, z: number) => water.at(x, z) + (noise(x * 0.8, z * 0.8, 981) - 0.5) * 0.4;
  const earthen = (x: number, z: number) => {
    let near = 99 * 99;
    // Past 8 tiles nobody asks how far it is, so stretches further away than that don't count.
    for (const { west, east, north, south, pieces } of dirt) if (x > west - 8.1 && x < east + 8.1 && z > north - 8.1 && z < south + 8.1) for (const one of pieces) { const far = apart(one, x, z); if (far < near) near = far; }
    return near > 64 || shore(x, z) < 0.9 ? 99 : Math.sqrt(near) * 0.85;
  };
  const path = (x: number, z: number) => Math.min(earthen(x, z), shore(x, z) < 0.9 ? 99 : stones(x, z));
  const stony = (x: number, z: number) => Math.min(1, Math.max(0, Math.min(1.5 - stones(x, z), earthen(x, z) - 0.15)));

  const removed = new Set(layout.removed), felled = land.scenery.filter(s => removed.has(s.id) && s.kind !== 'rock');
  const isTree = (s: Scenery) => s.kind === 'oak' || s.kind === 'hollowtree';
  const dry = (s: Scenery) => s.kind === 'vine' || (shore(s.x, s.z) > (isTree(s) ? 0.7 : s.kind === 'rock' ? 0.35 : 0.6) && path(s.x, s.z) >= (isTree(s) ? 1.5 : 1.2));
  // The map shows no bushes. Those in a new opening go with the trees around them.
  const left = land.scenery.filter(s => isTree(s) && !removed.has(s.id) && dry(s));
  const nearest = (trees: readonly Scenery[], { x, z }: Scenery) => { let near = 99; for (const s of trees) { const far = length(s.x - x, s.z - z); if (far < near) near = far; } return near; };
  // Few bushes stand near a felled tree, so only those look through all the trees that stay.
  const opened = (s: Scenery) => { const cut = nearest(felled, s); return cut < 4 && cut < nearest(left, s); };
  const gone = new Set(land.scenery.filter(s => !dry(s) || removed.has(s.id) || (s.kind === 'bush' && opened(s))).map(s => s.id));
  const oaks = layout.oaks.map(([x, z, size], i): Scenery => ({ id: FIRST + i, kind: 'oak', x, z, radius: 0.3 + ((size - 0.8) / 0.45) * 0.1, size }));
  const scenery = [...land.scenery.filter(s => !gone.has(s.id)), ...oaks];

  // Where trees went, or a lake or road was, the ground is a glade now. Around new trees it is woods.
  const were = new Grid(0, size, COARSE, 0), are = new Grid(0, size, COARSE, 0), more = new Grid(0, size, COARSE, 0);
  const count = (grid: Grid, x: number, z: number, trees = 1) => grid.near(x, x, z, z, REACH, (i, gx, gz) => {
    const k = Math.max(0, 1 - ((gx - x) * (gx - x) + (gz - z) * (gz - z)) / (REACH * REACH));
    grid.values[i]! += trees * k * k;
  });
  let tiles: Tile[] = [];
  filled([were.values, are.values, more.values], () => {
    for (const s of land.scenery) if (isTree(s)) { count(were, s.x, s.z); if (!gone.has(s.id)) count(are, s.x, s.z); }
    for (const s of oaks) { count(are, s.x, s.z); count(more, s.x, s.z); }
    tiles = land.tiles.map((was, i): Tile => {
      const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5, is = shore(x, z) < -0.1 ? 'water' : path(x, z) < 1 ? 'path' : 'grass';
      if (is === 'grass' && was !== 'grass') count(were, x, z, 1 / 16); // about as many trees as woods would have there
      return is;
    });
  });
  const woods = (x: number, z: number) => Math.min(1, old.woods(x, z) * Math.min(1, (are.at(x, z) + 0.2) / (were.at(x, z) + 0.2)) + more.at(x, z) * 0.6);

  const inside = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx * CHUNK < size && cz * CHUNK < size;
  const wild: Wild = {
    ...old, shore, path, earthen, stony, woods,
    // Trees past the edge of the world can have the same numbers as others in it.
    scenery: (cx, cz) => (inside(cx, cz) ? [...old.scenery(cx, cz).filter(s => !gone.has(s.id)), ...oaks.filter(s => Math.floor(s.x / CHUNK) === cx && Math.floor(s.z / CHUNK) === cz)] : old.scenery(cx, cz).filter(dry)),
  };
  return { ...land, wild, tiles, scenery };
}
