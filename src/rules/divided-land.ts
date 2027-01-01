// The divided land: what lies past the start moves away from it, and rivers, rows of rocks and steps part the areas. divided-map.ts says what goes where.
// `withMoreRoom` makes the space, `withDivides` puts everything into it, and coast.ts cuts the deep river around the start, because that is a piece of sea.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { filled, listsKnown } from './ahead';
import { bridgeAt, highBridges, sidesOf, WESTWARD, type Bridge, type River } from './brook';
import { GRANDS } from './areas-map';
import type { Mouth, Outline } from './coast';
import type { Deck } from './decks';
import { DEEP_RIVER, FLOWER_END, FLOWER_MOUTH, FLOWER_RIVER, FLOWER_SPRING, FURTHER_OFF, GROVE_RIM, HOLLOW_FROM, HOLLOW_MIDDLE, HOLLOW_TURNS, HOLLOW_WAYS, KEPT_WAY, LOST_WAYS, MORE_SAND, MOVED_GARDENS, NEWER_DIRT, OUT_OF_THE_START, RIDGES, STRETCH, TO_THE_HOLLOW, TOP_EDGE } from './divided-map';
import { chance, CHUNK, noise, type Wild } from './forest';
import type { Scenery, Solid, Tile, WorldMap } from './map';
import { apart, stretches } from './redrawn-land';
import { GREATS } from './solid-rocks';
import { along } from './trail';
import type { Places } from './wide-map';

type Point = readonly [x: number, z: number];
type Spot = { readonly x: number; readonly z: number };
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
const BY = FURTHER_OFF, COS = 0.7431, SIN = 0.6691; // the camera is turned by 42 degrees
/** Numbers of what is new here. Saves hold them. */
const FIRST = 900_000;

/** Where the stretched strip begins and ends for a place across the way it moves. */
function strip(across: number): readonly [from: number, to: number] {
  let i = 0;
  while (i < STRETCH.length - 2 && across > STRETCH[i + 1]![0]) i++;
  const a = STRETCH[i]!, b = STRETCH[i + 1]!, t = Math.min(1, Math.max(0, (across - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
/** How far a place of the older land goes, along x and along z alike. */
const byOf = (x: number, z: number) => { const [from, to] = strip(x - z), at = x + z; return at <= from ? 0 : at >= to ? BY : BY * (at - from) / (to - from); };
export const moved = (x: number, z: number): [x: number, z: number] => { const by = byOf(x, z); return [x + by, z + by]; };
/** And how far back it was. */
const backOf = (x: number, z: number) => { const [from, to] = strip(x - z), at = x + z; return at <= from ? 0 : at >= to + 2 * BY ? BY : BY * (at - from) / (to - from + 2 * BY); };
const movedLine = (line: readonly Point[]): Point[] => line.map(([x, z]) => moved(x, z));
const movedSpot = <S extends Spot>(spot: S): S => { const [x, z] = moved(spot.x, spot.z); return { ...spot, x, z }; };
function movedPlaces(places: Places): Places {
  const all = (spots: { readonly [id: string]: Point }) => Object.fromEntries(Object.entries(spots).map(([id, [x, z]]) => [id, moved(x, z)]));
  return { ...places, gardens: { ...all(places.gardens), ...MOVED_GARDENS }, cairns: all(places.cairns), regions: places.regions.map(movedSpot) };
}

/** The same land with its southern part further away, and more forest in between. Everything keeps its number. */
export function withMoreRoom(land: WorldMap): WorldMap {
  const old = land.wild!, size = land.size + BY, chunks = size / CHUNK, was = land.size / CHUNK;
  const from = <T>(ask: (x: number, z: number) => T) => (x: number, z: number) => { const by = backOf(x, z); return ask(x - by, z - by); };
  /** The same for a number of tiles, which would grow in the stretched strip. */
  const wide = (ask: (x: number, z: number) => number, most = 9) => (x: number, z: number) => {
    const by = backOf(x, z), u = x - by, v = z - by, far = ask(u, v);
    if (by === 0 || by === BY || far > most || far < -most) return far;
    const [begins, ends] = strip(x - z), much = (ends - begins) / (ends - begins + 2 * BY), E = 0.7;
    const p = ask(u + E, v + E), q = ask(u - E, v - E), r = ask(u + E, v - E), s = ask(u - E, v + E);
    if (Math.max(p, q, r, s) > most * 2) return far;
    const down = p - q, side = r - s, before = length(down, side), now = length(down * much, side);
    return before < 0.2 || now < 0.05 ? far : far * Math.min(4, before / now);
  };
  const path = wide(old.path), shore = wide(old.shore), moves = new Map<number, number>();
  const river = old.river && ((): River => {
    const { course, run, aside, ride } = old.river!, line = movedLine(course), far = line.reduce<number[]>((all, [x, z], i) => { const b = line[i - 1]; all.push(b ? all[i - 1]! + length(x - b[0], z - b[1]) : 0); return all; }, []);
    return { course: line, run: far, aside, ...(ride && { ride: { ...ride, from: far[Math.max(0, run.findIndex(r => r >= ride.from))]!, landing: movedLine(ride.landing), out: moved(...ride.out) } }) };
  })();
  /** Where people keep the ground open, so that no new tree stands there. */
  const places = land.places && movedPlaces(land.places), open = [...Object.values(places?.gardens ?? {}), ...Object.values(places?.cairns ?? {})].map(([x, z]) => ({ x, z, radius: 6 })).concat((places?.regions ?? []).filter(r => r.open).map(r => ({ x: r.x, z: r.z, radius: r.open })), land.mantis ? [{ ...land.mantis, radius: land.mantis.radius + 1 }] : []);
  const clear = (x: number, z: number, tree: boolean) => open.every(o => { const a = x - o.x, b = z - o.z, up = a * SIN + b * COS, right = a * COS - b * SIN; return length(right, up > 0 && tree ? Math.max(0, up - 5) : up) > o.radius + 1; });
  const lost = toLines(LOST_WAYS.map(movedLine));
  /** New trees and bushes in the strip and where a way is gone. */
  const grown = (cx: number, cz: number, there: readonly Scenery[]) => {
    const found: Scenery[] = [];
    for (let slot = 0; slot < 8; slot++) {
      const tree = slot < 4, x = (cx + ((slot % 2) + chance(cx * 8 + slot, cz, 961)) / 2) * CHUNK, z = (cz + ((slot >> 1) % 2 + chance(cx * 8 + slot, cz, 962)) / 2) * CHUNK, by = backOf(x, z);
      if ((by === 0 || by === BY) && lost(x, z) > 3.4) continue;
      const [begins, ends] = strip(x - z), share = by === 0 || by === BY ? 0.9 : 2 * BY / (ends - begins + 2 * BY), u = x - by, v = z - by, roll = chance(cx * 8 + slot, cz, 963), scale = chance(cx * 8 + slot, cz, 964);
      const area = old.area?.(u, v) ?? -1, purple = old.hollow?.(u, v) ?? 0;
      if (purple > 0.02 || (area >= 0 && tree) || path(x, z) < (tree ? 2.4 : 1.7) || shore(x, z) < (tree ? 1.8 : 0.9) || !clear(x, z, tree) || roll > (tree ? (old.woods(u, v) * 0.92 + 0.05) * share : 0.34 * share)) continue;
      if (tree && [2, 3, 4, 5].some(up => path(x - SIN * up, z - COS * up) < 1.5)) continue;
      if ([...there, ...found].some(s => length(s.x - x, s.z - z) < (tree && s.kind === 'oak' ? 1.7 : 1.2))) continue;
      const id = FIRST + (cz * chunks + cx) * 8 + slot;
      found.push(tree ? { id, kind: 'oak', x, z, radius: 0.3 + scale * 0.1, size: 0.8 + scale * 0.45 } : { id, kind: 'bush', x, z, radius: 0.4 + scale * 0.2, size: 0.8 + scale * 0.5 });
    }
    return found;
  };
  const known = new Map<number, Scenery[]>(), inside = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx < chunks && cz < chunks;
  const scenery = (cx: number, cz: number): Scenery[] => {
    const key = (cz + 50) * 1000 + cx, kept = known.get(key);
    if (kept) return kept;
    // The chunks of the older land that may reach into this one.
    const corners = [0, 0.5, 1].flatMap(a => [0, 0.5, 1].map(b => { const x = (cx + a) * CHUNK, z = (cz + b) * CHUNK, by = backOf(x, z); return [x - by, z - by] as const; })), low = (n: 0 | 1) => Math.floor((Math.min(...corners.map(c => c[n])) - 1) / CHUNK), high = (n: 0 | 1) => Math.floor((Math.max(...corners.map(c => c[n])) + 1) / CHUNK), all: Scenery[] = [];
    for (let j = low(1); j <= high(1); j++) for (let i = low(0); i <= high(0); i++) {
      // Past the edge things only grow for looks, with numbers that others have.
      if ((i < 0 || j < 0 || i >= was || j >= was) && inside(cx, cz)) continue;
      for (const s of old.scenery(i, j)) { const by = byOf(s.x, s.z), x = s.x + by, z = s.z + by; if (Math.floor(x / CHUNK) === cx && Math.floor(z / CHUNK) === cz) all.push(by ? { ...s, x, z } : s); }
    }
    if (inside(cx, cz)) all.push(...grown(cx, cz, all));
    known.set(key, all);
    return all;
  };
  const wild: Wild = {
    ...old, path, shore, woods: from(old.woods), scenery,
    ...(old.hollow && { hollow: from(old.hollow) }), ...(old.stony && { stony: from(old.stony) }), ...(old.earthen && { earthen: wide(old.earthen) }), ...(old.bare && { bare: from(old.bare) }), ...(old.area && { area: from(old.area) }), ...(old.deep && { deep: from(old.deep) }), ...(old.beyond && { beyond: old.beyond }),
    ...(old.hollowAt && { hollowAt: movedSpot(old.hollowAt) }), ...(old.hollowBeyond && { hollowBeyond: movedSpot(old.hollowBeyond) }), ...(old.hollowWider && { hollowWider: movedSpot(old.hollowWider) }),
    ...(old.decks && { decks: old.decks.map(movedSpot) }), ...(river && { river }),
  };
  const tiles: Tile[] = [], all: Scenery[] = [];
  if (!listsKnown()) {
    for (const s of land.scenery) moves.set(s.id, byOf(s.x, s.z));
    for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
      const by = backOf(x + 0.5, z + 0.5);
      tiles.push((by === 0 || by === BY) && x - by < land.size && z - by < land.size ? land.tiles[(z - by) * land.size + x - by]! : shore(x + 0.5, z + 0.5) < -0.1 ? 'water' : path(x + 0.5, z + 0.5) < 1 ? 'path' : 'grass');
    }
    for (let cz = 0; cz < chunks; cz++) for (let cx = 0; cx < chunks; cx++) all.push(...scenery(cx, cz));
  }
  const solids = land.solids?.map((s): Solid => { const by = (s.of === undefined ? undefined : moves.get(s.of)) ?? byOf(s.x, s.z); return by ? { ...s, x: s.x + by, z: s.z + by } : s; });
  return { ...land, size, tiles, scenery: all, wild, ...(solids && { solids }), ...(places && { places }), ...(land.boss && { boss: movedSpot(land.boss) }), ...(land.arena && { arena: movedSpot(land.arena) }), ...(land.keyChest && { keyChest: movedSpot(land.keyChest) }) };
}

/** Squares of `side` tiles over all of the land and some way around it, for what is worked out once for each. */
const GRID = { side: 8, start: -240, across: 136 } as const;
/** Tiles to the nearest of some lines, or 99 far from all of them. */
function toLines(lines: readonly (readonly Point[])[], pieces = 6) {
  const all = stretches(lines.map(points => along(points, pieces))), { side, start, across } = GRID, near12: (typeof all | undefined)[] = [];
  /** Those that a place in a square of the grid could be close to, looked up once, because making and drawing the land asks for some million places. */
  const around = (i: number, j: number) => { const x = start + i * side, z = start + j * side; return all.filter(s => x + side > s.west - 12 && x < s.east + 12 && z + side > s.north - 12 && z < s.south + 12); };
  return (x: number, z: number) => {
    const i = Math.floor((x - start) / side), j = Math.floor((z - start) / side), some = i >= 0 && j >= 0 && i < across && j < across ? near12[j * across + i] ??= around(i, j) : all;
    let near = 99 * 99;
    for (const { west, east, north, south, pieces: parts } of some) if (x > west - 12 && x < east + 12 && z > north - 12 && z < south + 12) for (const one of parts) { const far = apart(one, x, z); if (far < near) near = far; }
    return near > 144 ? 99 : Math.sqrt(near);
  };
}

// ---- the deep river around the start ----
/** Its course in small pieces. */
export const DEEP = along(DEEP_RIVER, 8);
const HALF = 7.4, UNDER_BRIDGE = 5;
/** Small squares over the same land as `GRID`. Each knows which pieces of the course can be the nearest to a place in it, worked out at its first question, because every step of everybody and every picture asks. */
const CELL = { side: 4, across: GRID.across * 2 } as const, closeTo: (Float64Array | undefined)[] = [], WHOLE = Float64Array.from(DEEP.slice(1).flatMap((to, i) => [...DEEP[i]!, ...to]));
/** Of some pieces, four numbers each, how far the nearest one is, squared. */
const nearestOf = (pieces: Float64Array, x: number, z: number) => {
  let near = 1e9;
  for (let i = 0; i < pieces.length; i += 4) { const ax = pieces[i]!, az = pieces[i + 1]!, dx = pieces[i + 2]! - ax, dz = pieces[i + 3]! - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), ox = ax + dx * t - x, oz = az + dz * t - z; near = Math.min(near, ox * ox + oz * oz); }
  return near;
};
/** The middle of a square is at most 0.7072 sides from any place in it, so the nearest piece to a place is at most twice that further from the middle than the nearest one there. A little more, so that rounding never leaves one out. */
const piecesAt = (i: number, j: number) => {
  const x = GRID.start + (i + 0.5) * CELL.side, z = GRID.start + (j + 0.5) * CELL.side, most = (Math.sqrt(nearestOf(WHOLE, x, z)) + CELL.side * 1.4144 + 0.001) ** 2, some: number[] = [];
  for (let n = 0; n < WHOLE.length; n += 4) { const piece = WHOLE.subarray(n, n + 4); if (nearestOf(piece, x, z) <= most) some.push(...piece); }
  return Float64Array.from(some);
};
const toDeep = (x: number, z: number) => {
  const i = Math.floor((x - GRID.start) / CELL.side), j = Math.floor((z - GRID.start) / CELL.side);
  return Math.sqrt(nearestOf(i >= 0 && j >= 0 && i < CELL.across && j < CELL.across ? closeTo[j * CELL.across + i] ??= piecesAt(i, j) : WHOLE, x, z));
};
/** Further from its course than this, nothing asks how far it is. For each square of the grid it is worked out once whether all of one lies so far away, because drawing the land asks for a million places. */
const FAR = 40, farAway = new Uint8Array(GRID.across ** 2); // 0: not known yet, 1: no, 2: yes
function isFar(x: number, z: number): boolean {
  const { side, start, across } = GRID, i = Math.floor((x - start) / side), j = Math.floor((z - start) / side);
  if (!(i >= 0 && j >= 0 && i < across && j < across)) return toDeep(x, z) > FAR;
  const at = j * across + i, known = farAway[at] ||= toDeep(start + (i + 0.5) * side, start + (j + 0.5) * side) > FAR + side * 0.7072 ? 2 : 1;
  return known === 2 || toDeep(x, z) > FAR;
}
/** Where a place counts as, so that the river's edges are rough like the island's own shore, but not evenly. Straight beside its bridges, of which the nearest is `near` tiles away. As drawn, it keeps close to its course. */
const roughOf = (x: number, z: number, near: number, drawn: boolean): Point => {
  const free = Math.min(1, Math.max(0, (near - 11) / 9)) * (drawn ? 0.3 : 1);
  return [x + (30 * (noise(x / 34 + 60, z / 34 + 60, 951) - 0.5) + 11 * (noise(x / 13 + 60, z / 13 + 60, 952) - 0.5)) * free, z + (30 * (noise(x / 34 + 60, z / 34 + 60, 953) - 0.5) + 11 * (noise(x / 13 + 60, z / 13 + 60, 954) - 0.5)) * free];
};
const toBridge = (x: number, z: number) => OUT_OF_THE_START.reduce((least, b) => Math.min(least, length(b.x - x, b.z - z)), 99);
/** Whether a place is on the start's side of it. */
export function inTheStart(ax: number, az: number, drawn = false) {
  if (ax > 260 || az > 225) return false;
  const [x, z] = roughOf(ax, az, toBridge(ax, az), drawn), corners: readonly Point[] = [...DEEP_RIVER, [-200, 150], [-200, -200], [172, -200]];
  let inside = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) { const [a, b] = corners[i]!, [c, d] = corners[j]!; if (b > z !== d > z && x < a + (z - b) / (d - b) * (c - a)) inside = !inside; }
  return inside;
}
/** Tiles to the edge of that river, below 0 in it. It narrows where a bridge goes over it. */
export function toGorge(x: number, z: number, drawn = false): number {
  if (x > 260 || z > 225) return 99;
  if (isFar(x, z)) return 99;
  const near = toBridge(x, z), [u, v] = roughOf(x, z, near, drawn);
  return toDeep(u, v) - Math.min(HALF + 3 * (noise(x / 15 + 60, z / 15 + 60, 956) - 0.5), UNDER_BRIDGE + Math.max(0, near - 5) * 0.4);
}

const flowerRiver = (drawn: boolean) => along(drawn ? [...FLOWER_RIVER.slice(0, -5), ...FLOWER_END] : FLOWER_RIVER, 9);
const mouth = (course: readonly Point[], at: Spot, half: number): Mouth => { const spot = movedSpot(at); return { ...spot, half, course: movedLine(course).filter(([x, z]) => length(x - spot.x, z - spot.z) < 60) }; };
/** The outline of that island: the older one with its southern part further away, more sand, and the deep river. */
export function dividedOutline(outline: Outline, drawn = false, climb = false): Outline {
  // The first three corners and the last one lie in the old mist.
  const corners = climb ? [...TOP_EDGE, ...movedLine(outline.corners).slice(3, -1)] : movedLine(outline.corners), at = (spot: Point) => outline.corners.findIndex(c => c[0] === spot[0] && c[1] === spot[1]);
  const grove: { x: number; z: number; wide: number; inland: number }[] = [], shore = outline.corners.slice(at([376, 94]), at([700, 224]) + 1);
  // One round spot of sand after another along the grove's whole shore.
  for (let i = 1; i < shore.length; i++) {
    const [ax, az] = moved(...shore[i - 1]!), [bx, bz] = moved(...shore[i]!), parts = Math.ceil(length(bx - ax, bz - az) / 12);
    for (let k = 0; k < parts; k++) { const x = ax + (bx - ax) * k / parts, z = az + (bz - az) * k / parts; grove.push({ x, z, wide: 17, inland: 9 + 13 * noise(x / 19 + 60, z / 19 + 60, 955) }); }
  }
  return {
    ...outline, corners, ...(climb && { clouds: true as const, close: (x: number, z: number) => Math.min(1, Math.max(0, (165 - x - z) / 40)) }), beaches: outline.beaches.map(movedSpot), ...(outline.mouth && { mouth: movedSpot(outline.mouth) }),
    sands: [...MORE_SAND.map(b => movedSpot(drawn && b.x === 636 ? { ...b, ...FLOWER_MOUTH } : b)), ...grove], gorge: (x, z) => toGorge(x, z, drawn), ...(drawn && { older: (x, z) => { const by = backOf(x, z); return [x - by, z - by]; } }), mouths: [mouth(WESTWARD.course, { x: 6, z: 199 }, 3.9), mouth(flowerRiver(drawn), drawn ? FLOWER_MOUTH : { x: 636, z: 410 }, 3.3)],
  };
}

// ---- what parts the areas ----
/** A step down in the land: its rim from one end to the other with the lower ground on the left, and the stairs that lead down it. */
export interface Drop { readonly rim: readonly Point[]; readonly high: number; readonly stairs: readonly Stairs[]; readonly hollow?: true; /** Its stairs are things of their own, as in the camps. */ readonly own?: true; /** It is a bank of grass that people walk up and down anywhere, and not a rock face. */ readonly bank?: true }
export interface Stairs { readonly x: number; readonly z: number; /** The way down. */ readonly dx: number; readonly dz: number }
/** How far down the screen the foot of a rock face is seen from its rim, for each tile that it is high. */
export const SEEN_DOWN = 1.19;
const GROVE_HIGH = 2.2, HOLLOW_HIGH = 2, STAIRS_WIDE = 1.9;
const evenly = (line: readonly Point[], each: number): [x: number, z: number, dx: number, dz: number][] => {
  const fine = along(line, 10), all: [number, number, number, number][] = [];
  let left = 0;
  for (let i = 1; i < fine.length; i++) { const [ax, az] = fine[i - 1]!, [bx, bz] = fine[i]!, long = length(bx - ax, bz - az); if (!long) continue; for (; left < long; left += each) all.push([ax + (bx - ax) * left / long, az + (bz - az) * left / long, (bx - ax) / long, (bz - az) / long]); left -= long; }
  return all;
};
/** Its rim is as rough as everything else here. */
const roughly = (line: readonly Point[], salt: number) => along(line, 6).map(([x, z]): Point => [x + 24 * (noise(x / 17 + 60, z / 17 + 60, salt) - 0.5) + 2.6 * (noise(x / 5 + 60, z / 5 + 60, salt + 1) - 0.5), z + 24 * (noise(x / 17 + 60, z / 17 + 60, salt + 2) - 0.5) + 2.6 * (noise(x / 5 + 60, z / 5 + 60, salt + 3) - 0.5)]);

interface Near { readonly high: number; readonly s: Stairs }
const NO_STAIRS: readonly Near[] = [], BLOCK = 16, stairsIn = new WeakMap<readonly Drop[], Map<number, readonly Near[]>>();
/** Those that may be within 8 tiles of a spot, known for each square of the land, because every blade of grass asks. */
function stairsAt(drops: readonly Drop[], x: number, z: number): readonly Near[] {
  let known = stairsIn.get(drops);
  if (!known) stairsIn.set(drops, known = new Map());
  const a = Math.floor(x / BLOCK), b = Math.floor(z / BLOCK), key = (b + 500) * 10_000 + a + 500;
  let found = known.get(key);
  if (!found) {
    const reach = BLOCK / 2 + 8.1, near = drops.flatMap(({ high, stairs }) => stairs.filter(s => Math.abs(s.x - (a + 0.5) * BLOCK) < reach && Math.abs(s.z - (b + 0.5) * BLOCK) < reach).map(s => ({ high, s })));
    known.set(key, found = near.length ? near : NO_STAIRS);
  }
  return found;
}
/** Whether something is on the stairs of a step or right at their foot, as they are drawn, so that no grass covers them. */
export function onStairs(drops: readonly Drop[] | undefined, x: number, z: number): boolean {
  if (!drops) return false;
  const near = stairsAt(drops, x, z);
  return near !== NO_STAIRS && near.some(({ high, s }) => {
    const a = x - s.x, b = z - s.z;
    if (Math.abs(a) > 8 || Math.abs(b) > 8) return false;
    // Down the stairs, which lead away from the rim and toward the camera, and across them.
    const dx = s.dx * 1.3 + SIN * high * SEEN_DOWN, dz = s.dz * 1.3 + COS * high * SEEN_DOWN, whole = dx * s.dx + dz * s.dz;
    if (whole < 0.3) return false;
    const down = (a * s.dx + b * s.dz) / whole, across = (b - dz * down) * s.dx - (a - dx * down) * s.dz;
    return down > -0.1 && down < 1.2 && Math.abs(across) < STAIRS_WIDE + 0.4;
  });
}
/** Whether something is in the strip in front of a rim where its rock face is drawn, or right beside it. */
export const atRockFace = (drops: readonly Drop[] | undefined, x: number, z: number) => drops?.some(({ rim, high }) => {
  const far = high * SEEN_DOWN;
  return [0, 0.25, 0.5, 0.75, 1].some(share => rim.some(([a, b]) => length(a + SIN * far * share - x, b + COS * far * share - z) < 2.6));
}) ?? false;
/** The lower ground lies on the left of a rim. */
const sideOf = (dx: number, dz: number) => ({ dx: dz, dz: -dx });
/** Where the rock face below a rim stops people. */
function standing(line: ReturnType<typeof evenly>, high: number): Solid[] {
  const far = high * SEEN_DOWN;
  return line.flatMap(([x, z, dx, dz]) => { const side = sideOf(dx, dz); return (side.dx * SIN + side.dz * COS > 0 ? [0.15, 0.55, 0.95] : [0.1]).map(share => ({ x: x + SIN * far * share, z: z + COS * far * share, radius: 0.5 })); });
}
/** Whether a place is off the way that some stairs lead, straight from the rim. */
const isOff = (s: Stairs, at: Spot) => { const a = at.x - s.x, b = at.z - s.z, aside = Math.abs(a * s.dz - b * s.dx); return aside > STAIRS_WIDE + 0.45 || length(a, b) > 5; };
/** Whether a place is on the rock beside some stairs, with room left to walk on them as they are drawn. Slanting ones come down more to one side than they lead. */
function besideStairs(s: Stairs, high: number, at: Spot): boolean {
  const a = at.x - s.x, b = at.z - s.z, right = s.dx * 1.3 + SIN * high * SEEN_DOWN, down = s.dz * 1.3 + COS * high * SEEN_DOWN, whole = right * s.dx + down * s.dz;
  if (whole < 0.3) return false;
  const share = Math.min(1, Math.max(0, (a * s.dx + b * s.dz) / whole));
  return Math.abs((b - down * share) * s.dx - (a - right * share) * s.dz) > STAIRS_WIDE + 0.6;
}
/** The few spots of rock beside slanting stairs that `stepDown` left open, so that people could walk into it. `Land` adds them, because a land that people live on never changes. */
export const rockBesideStairs = ({ wild }: WorldMap): Solid[] => (wild?.drops ?? []).flatMap(({ rim, high, stairs, bank }) => (stairs.length && !bank ? standing(evenly(rim, 0.5), high).filter(at => !stairs.every(s => isOff(s, at)) && stairs.every(s => isOff(s, at) || besideStairs(s, high, at))) : []));
/** What stops people on this land, without the rock that once stood along its banks. The land itself still has it, because one that people live on never changes, and what grows there went by it. */
export function withoutBanks({ wild }: WorldMap, solids: readonly Solid[]): readonly Solid[] {
  const banks = wild?.drops?.filter(d => d.bank) ?? [];
  if (!banks.length) return solids;
  // Where the land was moved later, rim and rock went along each by itself, so they are only nearly where they would be now.
  const key = (x: number, z: number) => Math.floor(x) * 100_000 + Math.floor(z), there = new Map<number, Solid[]>(), NEAR = 0.6;
  for (const { rim, high } of banks) for (const s of standing(evenly(rim, 0.5), high)) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = key(s.x + a, s.z + b), all = there.get(k); if (all) all.push(s); else there.set(k, [s]); }
  return solids.filter(s => s.of !== undefined || s.radius !== 0.5 || !there.get(key(s.x, s.z))?.some(t => length(t.x - s.x, t.z - s.z) < NEAR));
}
/** A step down along a rim, with stairs wherever a way crosses it and close to these shares of its length, and what stops people at its rock face. */
export function stepDown(rim: readonly Point[], high: number, shares: readonly number[], path: (x: number, z: number) => number): { drop: Drop; faces: Solid[] } {
  const line = evenly(rim, 0.5), stairs: Stairs[] = [], crossing = line.map(([x, z]) => path(x, z));
  const downAt = (i: number) => { const a = line[Math.max(0, i - 6)]!, b = line[Math.min(line.length - 1, i + 6)]!, long = length(b[0] - a[0], b[1] - a[1]); return sideOf((b[0] - a[0]) / long, (b[1] - a[1]) / long); };
  const add = (i: number, apart: number) => { const [x, z] = line[i]!; if (stairs.every(s => length(s.x - x, s.z - z) > apart)) stairs.push({ x, z, ...downAt(i) }); };
  for (let i = 0; i < line.length; i++) {
    if (crossing[i]! > 1.4) continue;
    let best = i;
    for (; i < line.length && crossing[i]! <= 1.4; i++) if (crossing[i]! < crossing[best]!) best = i;
    add(best, 9);
  }
  for (const share of shares) {
    const from = Math.round(line.length * share), seen = (i: number) => { const { dx, dz } = downAt(i); return dx * SIN + dz * COS; };
    let at = from;
    // Where its front is turned to the camera most, because the stairs show best there.
    for (let i = Math.max(6, from - 50); i < Math.min(from + 50, line.length - 7); i++) if (seen(i) > seen(at)) at = i;
    add(at, 26);
  }
  return { drop: { rim, high, stairs }, faces: standing(line, high).filter(at => stairs.every(s => isOff(s, at))) };
}
/** The rim around the wide part of the Mushroom Hollow, from its neck in the east around the north to its neck in the west. */
function hollowRim({ hollow }: Wild): Point[] {
  const { x, z } = movedSpot(HOLLOW_MIDDLE), out: number[] = [];
  // Turned a little further each time, by 1.5 degrees.
  const ways: Point[] = [];
  for (let i = 0, dx: number = HOLLOW_FROM[0], dz: number = HOLLOW_FROM[1]; i < HOLLOW_TURNS; i++) { ways.push([dx, dz]); [dx, dz] = [dx * 0.99966 + dz * 0.02618, dz * 0.99966 - dx * 0.02618]; }
  for (const [dx, dz] of ways) { let far = 12; for (let r = 12; r < 118; r += 0.5) if (hollow!(x + dx * r, z + dz * r) > 0.5) far = r; else if (r - far > 9) break; out.push(far + 1.5); }
  // Even enough for a rock face, and still as uneven as its edge.
  const even = out.map((_, i) => { let sum = 0, many = 0; for (let k = Math.max(0, i - 2); k <= Math.min(out.length - 1, i + 2); k++) { sum += out[k]!; many++; } return sum / many; });
  return ways.map(([dx, dz], i): Point => [x + dx * even[i]!, z + dz * even[i]!]);
}

/** deeper: also with a step down into the Mushroom Hollow. drawn: with the deep river as smooth as on Becca's drawing. */
export function withDivides(land: WorldMap, deeper = false, drawn = false): WorldMap {
  const old = land.wild!, { size } = land, lines = (list: readonly (readonly Point[])[]) => toLines(list.map(movedLine));
  const lost = lines(LOST_WAYS), kept = lines([KEPT_WAY]), stones = toLines([...HOLLOW_WAYS.map(movedLine), TO_THE_HOLLOW]), dirt = lines(NEWER_DIRT), course = movedLine(flowerRiver(drawn)), flowing = toLines([course], 1), spring = movedSpot(FLOWER_SPRING);
  const gone = (x: number, z: number) => lost(x, z) < 3.4 && kept(x, z) > 2;
  // A way is wider in some places than in others.
  const laid = (x: number, z: number) => { const far = stones(x, z); return far > 6 ? 99 : far * (1.02 + 0.8 * (noise(x / 7, z / 7, 981) - 0.5)) + 0.5 * (noise(x / 2.4, z / 2.4, 982) - 0.5); };
  const trodden = (x: number, z: number) => { const far = dirt(x, z); return far > 9 ? 99 : far * 0.85; };
  const run = course.reduce<number[]>((all, [x, z], i) => { const b = course[i - 1]; all.push(b ? all[i - 1]! + length(x - b[0], z - b[1]) : 0); return all; }, []), river: River = { course, run, aside: 4 };
  const ways = (x: number, z: number) => Math.min(gone(x, z) ? 99 : old.path(x, z), laid(x, z), trodden(x, z));
  const over = highBridges(river, ways, () => 99);
  const fresh = (x: number, z: number) => {
    const off = flowing(x, z), pool = length(x - spring.x, z - spring.z) - spring.reach + (noise(x * 0.3, z * 0.3, 983) - 0.5) * 2;
    if (off > 9 && pool > 6) return 99;
    let near = off - 2.3 - 0.7 * noise(x / 11, z / 11, 984) - (noise(x * 0.12, z * 0.12, 985) - 0.5) * 0.7 + (noise(x * 0.8, z * 0.8, 986) - 0.5) * 0.4;
    for (const b of over) { const far = length(x - b.x, z - b.z); if (far < 8) near = Math.max(near, off - 2 - Math.max(0, far - 2.6) * 0.3); }
    return Math.min(near, pool);
  };
  // Ponds that the new water or a new way would cut are gone.
  const basin = deeper ? hollowRim(old) : null, toBasin = basin ? toLines([basin], 1) : () => 99;
  const parted = (x: number, z: number) => Math.min(toBasin(x, z) - 3.4, toGorge(x, z, drawn) - 8, flowing(x, z) - 7, laid(x, z) - 3, trodden(x, z) - 3);
  const dry = pondsGone(old, size, parted, land);
  const shore = (x: number, z: number) => Math.min(dry(x, z) ? Math.max(6, old.shore(x, z)) : old.shore(x, z), fresh(x, z));
  const onLand = (x: number, z: number, far: number) => (far < 9 && shore(x, z) < 0.9 && over.every(b => length(b.x - x, b.z - z) > 7) ? 99 : far);
  const { earthen = old.path, stony = () => 0 } = old;
  const soil = (x: number, z: number) => Math.min(gone(x, z) ? 99 : earthen(x, z), onLand(x, z, trodden(x, z)));
  const path = (x: number, z: number) => Math.min(gone(x, z) ? 99 : old.path(x, z), onLand(x, z, Math.min(laid(x, z), trodden(x, z))));

  // ---- steps down to the grove and into the Hollow ----
  const asBank = ({ drop, faces }: ReturnType<typeof stepDown>) => ({ drop: { ...drop, bank: true as const }, faces });
  const steps = [asBank(stepDown(roughly(movedLine(GROVE_RIM), 991), GROVE_HIGH, [0.13, 0.42, 0.66, 0.86], path))];
  if (basin) steps.push(asBank(stepDown(basin, HOLLOW_HIGH, [0.27, 0.42, 0.58, 0.74, 0.9], path)));
  const drops = steps.map(s => s.drop), faces = steps.flatMap(s => s.faces), stairs = drops.flatMap(d => d.stairs), toRim = toLines(drops.map(d => d.rim), 1);

  // ---- rows of rocks ----
  const found: Scenery[] = [], decks: Deck[] = [], solids: Solid[] = [];
  RIDGES.forEach(({ line: points, hollow }, n) => evenly(movedLine(points), 2.1).forEach(([x, z, dx, dz], i) => {
    // Some stretches are missing, so there are many ways through.
    if (noise(i / 5.5 + n * 17, 3.5, 971) < 0.42) return;
    for (let k = 0; k < 2; k++) {
      const off = (chance(i, n * 8 + k, 972) - 0.5) * 5, a = x - dz * off + (chance(i, n * 8 + k, 973) - 0.5) * 1.6, b = z + dx * off + (chance(i, n * 8 + k, 974) - 0.5) * 1.6, shape = Math.floor(chance(i, n * 8 + k, 975) * GREATS.length), { wide, most } = GREATS[shape]!;
      const big = Math.min(most, (0.9 + 2.3 * chance(i, n * 8 + k, 976) * chance(i, n * 8 + k, 977)) * (hollow ? 0.9 : 1.15)), reach = big * wide;
      if (chance(i, n * 8 + k, 978) > 0.72 || a < 4 || b < 4 || a > size - 4 || b > size - 4 || path(a, b) < reach + 2.6 || shore(a, b) < reach + 0.5 || (deeper && toRim(a, b) < reach + 3.5) || (old.hollow?.(a, b) ?? 0) > 0.5 !== hollow || found.some(s => length(s.x - a, s.z - b) < (s.size * 0.5 + reach) * 0.72)) continue;
      const open = [...Object.values(land.places?.gardens ?? {}), ...Object.values(land.places?.cairns ?? {})].every(([p, q]) => length(p - a, q - b) > 9) && [land.boss, land.arena].every(o => !o || length(o.x - a, o.z - b) > o.radius + 5);
      if (open) found.push({ id: FIRST + 80_000 + found.length, kind: 'rock', x: a, z: b, radius: Math.min(0.95, 0.5 * big), size: big, shape });
    }
  }));
  // ---- bridges ----
  const bridge = (x: number, z: number, turn: Bridge) => {
    const id = FIRST + 90_000 + decks.length;
    found.push({ id, kind: 'grand', x, z, radius: -1, size: 1, look: GRANDS.findIndex(g => g.key === `brook-bridge${turn + 1}`) });
    solids.push(...sidesOf(turn).map(([a, b, radius]) => ({ x: x + a, z: z + b, radius, of: id }))); decks.push(bridgeAt(x, z, turn));
  };
  for (const { x, z, turn } of OUT_OF_THE_START) bridge(x, z, turn);
  for (const c of over) bridge(c.x, c.z, c.turn);

  // ---- what makes room for it ----
  const rocks = found.filter(s => s.kind === 'rock'), newWay = (x: number, z: number) => Math.min(laid(x, z), trodden(x, z));
  const stays = (s: Scenery) => {
    if (s.kind === 'vine') return true;
    const tree = s.kind === 'oak' || s.kind === 'hollowtree', grand = s.kind === 'grand' ? GRANDS[s.look!]! : null, foot = grand ? Math.max(0.5, grand.foot) : 0;
    if (grand && s.radius === -1) return true; // an older bridge
    if (Object.values(MOVED_GARDENS).some(([a, b]) => { const p = s.x - a, q = s.z - b, up = p * SIN + q * COS, right = p * COS - q * SIN; return length(right, up > 0 && tree ? Math.max(0, up - 5) : up) < 6.4; })) return false;
    // No treetop hides one of the first two bridges, or stairs.
    if (tree) for (let up = 0; up <= 6; up++) if (stairs.some(d => length(s.x - SIN * up - d.x - d.dx, s.z - COS * up - d.z - d.dz) < 4.6)) return false;
    if (tree) for (let up = 0; up <= 7; up++) if (toBridge(s.x - SIN * up, s.z - COS * up) < 9) return false;
    if (newWay(s.x, s.z) < (tree ? 2.2 : grand ? foot + 1.5 : 1.6) || fresh(s.x, s.z) < (tree ? 1.8 : foot + 0.9) || toRim(s.x, s.z) < (tree ? 2.6 : foot + 2) || toGorge(s.x, s.z, drawn) < (tree ? 2 : foot + 0.8)) return false;
    if (tree) for (let up = 2; up <= 5; up++) if (newWay(s.x - SIN * up, s.z - COS * up) < 1.6 || flowing(s.x - SIN * up, s.z - COS * up) < 2.6) return false;
    if ([...decks].some(d => length(d.x - s.x, d.z - s.z) < (tree ? 9.5 : 8) + foot)) return false;
    return rocks.every(r => Math.abs(r.x - s.x) > 6 || length(r.x - s.x, r.z - s.z) > r.size * 0.5 + foot + 0.8);
  };
  const byChunk = new Map<number, Scenery[]>(), known = new Map<number, Scenery[]>();
  for (const s of found) { const key = Math.floor(s.z / CHUNK) * 1000 + Math.floor(s.x / CHUNK), list = byChunk.get(key); if (list) list.push(s); else byChunk.set(key, [s]); }
  const removed = new Set<number>(), scenery = (listsKnown() ? [] : land.scenery.filter(s => stays(s) || (removed.add(s.id), false))).concat(found);
  const wild: Wild = {
    ...old, shore, path, earthen: soil, decks: [...old.decks ?? [], ...decks], drops, also: [river], start: (x, z) => inTheStart(x, z, drawn) && (toGorge(x, z, drawn) > 1.6 || toBridge(x, z) > 9), // beside a bridge it ends at the cliff, where the old stones stand
    stony: (x, z) => { const far = onLand(x, z, laid(x, z)); return Math.max(gone(x, z) ? 0 : stony(x, z), far > 5 ? 0 : Math.min(1, Math.max(0, Math.min(1.5 - far, soil(x, z) - 0.15)))); },
    scenery: (cx, cz) => { const key = (cz + 50) * 1000 + cx; let all = known.get(key); if (!all) known.set(key, all = [...old.scenery(cx, cz).filter(stays), ...byChunk.get(cz * 1000 + cx) ?? []]); return all; },
  };
  const tiles = land.tiles.map((tile, i): Tile => {
    const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5;
    if (tile === 'water') return dry(x, z) && shore(x, z) >= -0.1 ? (path(x, z) < 1 ? 'path' : 'grass') : tile;
    return fresh(x, z) < -0.1 ? 'water' : tile === 'path' && gone(x, z) && path(x, z) >= 1 ? 'grass' : newWay(x, z) < 1 && path(x, z) < 1 ? 'path' : tile;
  });
  return { ...land, tiles, scenery, wild, divided: true, solids: [...(land.solids ?? []).filter(s => s.of === undefined || !removed.has(s.of)), ...solids, ...faces] };
}
/** The ground under a bridge over the deep river counts as dry, because the sea was laid there last. */
export const withBridgesDry = (land: WorldMap): WorldMap => ({
  ...land, tiles: land.tiles.map((tile, i): Tile => { if (tile !== 'water') return tile; const x = (i % land.size) + 0.5, z = Math.floor(i / land.size) + 0.5; return OUT_OF_THE_START.some(b => { const { cos, sin, long, wide } = bridgeAt(b.x, b.z, b.turn), dx = x - b.x, dz = z - b.z, t = dx * cos - dz * sin, across = dx * sin + dz * cos; return Math.abs(t) < long + 2.4 && Math.abs(across) < wide + 0.4; }) ? 'path' : tile; }),
});

/** Which ponds are in the way, found once by filling each from any point of it. Returns whether a place is on or beside one of those. */
function pondsGone(old: Wild, size: number, parted: (x: number, z: number) => number, { mantis }: WorldMap) {
  const EACH = 2, wide = Math.ceil(size / EACH), cell = new Uint8Array(wide * wide);
  filled([cell], () => {
    const wet = new Uint8Array(wide * wide), river = old.river ? toLines([old.river.course], 1) : () => 99;
    for (let j = 0; j < wide; j++) for (let i = 0; i < wide; i++) { const x = (i + 0.5) * EACH, z = (j + 0.5) * EACH; if (old.shore(x, z) < 1.6) wet[j * wide + i] = river(x, z) < 7 ? 2 : 1; }
    for (let n = 0; n < wet.length; n++) {
      if (wet[n] !== 1) continue;
      const pond = [n]; wet[n] = 3; let cut = false, big = false;
      for (let k = 0; k < pond.length; k++) {
        const at = pond[k]!, i = at % wide, j = Math.floor(at / wide), x = (i + 0.5) * EACH, z = (j + 0.5) * EACH;
        if (parted(x, z) < 0) cut = true;
        // The waterfall's pond and what runs into the river stay.
        if (length(x - 50, z - 72) < 14 || (mantis && length(x - mantis.x, z - mantis.z) < 4)) big = true;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const m = (j + b) * wide + i + a; if (i + a >= 0 && j + b >= 0 && i + a < wide && j + b < wide && wet[m] === 1) { wet[m] = 3; pond.push(m); } }
      }
      if (cut && !big) for (const at of pond) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const m = at + b * wide + a; if (m >= 0 && m < cell.length) cell[m] = 1; }
    }
  });
  return (x: number, z: number) => x >= 0 && z >= 0 && x < size && z < size && cell[Math.floor(z / EACH) * wide + Math.floor(x / EACH)] === 1;
}
