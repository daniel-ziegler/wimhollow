// The start plateau with a field nearly twice as large, as Becca drew it in a map builder: the river, the woods past it, the beach and the ruined market moved to the west to make room.
// wider-field.json has the drawing: how far each point of a grid on the older land went, the trees she took away or added, and a pond. New here is only the third bridge out of the start.
// Everything keeps its number. Lists of places keep the older land's numbers, see moved.ts.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same. Once people play there, never change it: a newer map needs a new list and a new name in lands.ts.
import { filled, listsKnown } from './ahead';
import { GRANDS } from './areas-map';
import { bridgeAt, sidesOf, type River } from './brook';
import type { Coast } from './coast';
import { DEEP } from './divided-land';
import { CHUNK, type Wild } from './forest';
import { tileAt, type Moves, type Scenery, type Solid, type Tile, type WorldMap } from './map';
import { onMarket } from './market';
import { nowAt } from './moved';
import drawing from './wider-field.json';

type Point = readonly [x: number, z: number];
type Spot = { readonly x: number; readonly z: number };
const length = (x: number, z: number) => Math.sqrt(x * x + z * z), held = (n: number) => Math.min(1, Math.max(0, n));
const COS = 0.7431, SIN = 0.6691; // the camera is turned by 42 degrees

/** The new bridge, beside the new field. No path leads to it. */
export const WEST_BRIDGE = { x: 65.9, z: 178, turn: 2 } as const;
/** How wide the river is on each side of its middle there, and how far around the bridge it is narrower. */
const NARROW = { half: 5, wider: 0.4, reach: 18 } as const;
const BRIDGE_ID = 997_000, FIRST_TREE = 997_100;

/** The grid of the drawing lies as the screen does, across and down. Past its last row what moved comes to rest over `rests` tiles. */
const GRID = { across: -215, down: -20, each: 10, rows: 46, rests: 60 } as const;
/** What moves in one piece by whole tiles, because it is painted or fits together: the market with its cliffs, and the trader's beach. Around it that goes over into the rest within `soft` tiles. */
const BY = { x: -17, z: 38 } as const, BEACH = { x: 24, z: 219, radius: 22 } as const, SOFT = 26;
const RUIN = { x: 81, z: 80 } as const;
const toBox = (r: number, u: number, left: number, right: number, back: number, front: number) => length(Math.max(left - r, 0, r - right), Math.max(back - u, 0, u - front));
function inOnePiece(x: number, z: number) {
  const { r, u } = onMarket(x, z), far = Math.min(toBox(r, u, -96, 49, -72, -34), toBox(r, u, -96, 69, -34, 82), Math.max(0, length(x - BEACH.x, z - BEACH.z) - BEACH.radius)), t = held(1 - far / SOFT);
  return t * t * (3 - 2 * t);
}
/** How far a place of the older land goes. */
function going(x: number, z: number): Point {
  const { wide, moves } = drawing, a = (x * COS - z * SIN - GRID.across) / GRID.each, b = (x * SIN + z * COS - GRID.down) / GRID.each;
  let dx = 0, dz = 0;
  if (a < wide - 1 && b > 0) {
    const last = GRID.rows - 1, rest = held(1 - (b - last) * GRID.each / GRID.rests), u = Math.max(0, a), v = Math.min(last - 0.001, b), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, n = (j * wide + i) * 2, m = n + wide * 2;
    const on = (k: number) => ((moves[n + k]! * (1 - f) + moves[n + 2 + k]! * f) * (1 - g) + (moves[m + k]! * (1 - f) + moves[m + 2 + k]! * f) * g) / 10 * rest;
    dx = on(0); dz = on(1);
  }
  // The stone ruin stays exactly where it is.
  const ruin = held((length(x - RUIN.x, z - RUIN.z) - 9) / 14), rest = ruin * ruin * (3 - 2 * ruin); dx *= rest; dz *= rest;
  const one = inOnePiece(x, z);
  return one ? [dx + (BY.x - dx) * one, dz + (BY.z - dz) * one] : [dx, dz];
}
const to = (x: number, z: number): Point => { const [dx, dz] = going(x, z); return [x + dx, z + dz]; };

/** The way back, looked up in squares of `each` tiles. */
const BACK = { x: -210, z: 20, each: 3, wide: 200, deep: 200 } as const;
function wayBack() {
  const { each, wide, deep } = BACK, all = new Float64Array(wide * deep * 2);
  filled([all], () => {
    for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) {
      const x = BACK.x + i * each, z = BACK.z + j * each, n = (j * wide + i) * 2, near = i ? n - 2 : n;
      let dx = all[near]!, dz = all[near + 1]!;
      // Closer and closer to the place that goes here.
      for (let k = 0; k < 90; k++) { const [a, b] = going(x - dx, z - dz); if (Math.abs(a - dx) + Math.abs(b - dz) < 1e-4) { dx = a; dz = b; break; } dx = dx * 0.35 + a * 0.65; dz = dz * 0.35 + b * 0.65; }
      all[n] = dx; all[n + 1] = dz;
    }
  });
  /** By how much something here has moved, and whether everything around it has moved just as far. */
  const found = { dx: 0, dz: 0, whole: true };
  return (x: number, z: number) => {
    const u = (x - BACK.x) / each, v = (z - BACK.z) / each;
    found.dx = found.dz = 0; found.whole = true;
    if (!(u >= 0 && v >= 0 && u < wide - 1 && v < deep - 1)) return found;
    const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, n = (j * wide + i) * 2, m = n + wide * 2;
    for (const k of [0, 1] as const) {
      const p = all[n + k]!, q = all[n + 2 + k]!, r = all[m + k]!, s = all[m + 2 + k]!;
      if (Math.abs(p - q) > 0.05 || Math.abs(p - r) > 0.05 || Math.abs(p - s) > 0.05) found.whole = false;
      const by = (p * (1 - f) + q * f) * (1 - g) + (r * (1 - f) + s * f) * g;
      if (k) found.dz = by; else found.dx = by;
    }
    return found;
  };
}
/** Tiles to the edge of a pond, below 0 in it. */
function toPond(points: readonly Point[]) {
  const xs = points.map(p => p[0]), zs = points.map(p => p[1]), west = Math.min(...xs) - 9, east = Math.max(...xs) + 9, north = Math.min(...zs) - 9, south = Math.max(...zs) + 9;
  return (x: number, z: number) => {
    if (x < west || x > east || z < north || z > south) return 99;
    let near = 1e9, inside = false;
    points.forEach(([ax, az], i) => {
      const [bx, bz] = points[(i + 1) % points.length]!, dx = bx - ax, dz = bz - az, t = held(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
      near = Math.min(near, length(ax + dx * t - x, az + dz * t - z));
      if (az > z !== bz > z && x < ax + (z - az) / dz * dx) inside = !inside;
    });
    return inside ? -near : near;
  };
}

export function withWiderField(land: WorldMap): WorldMap {
  const old = land.wild!, sea = old.coast!, { size } = land, back = wayBack(), pond = toPond(drawing.pond as unknown as Point[]);
  const from = <T>(ask: (x: number, z: number) => T) => (x: number, z: number) => { const { dx, dz } = back(x, z); return ask(x - dx, z - dz); };
  const was = (x: number, z: number): Point => { const { dx, dz } = back(x, z); return [x - dx, z - dz]; };
  /** The same for a number of tiles, which would be too large or too small where the land is stretched. */
  const tilesTo = (ask: (x: number, z: number) => number, most = 9) => (x: number, z: number) => {
    const { dx, dz, whole } = back(x, z), u = x - dx, v = z - dz, far = ask(u, v);
    if (whole || far > most || far < -most) return far;
    const E = 0.7, p = ask(u + E, v), q = ask(u - E, v), r = ask(u, v + E), s = ask(u, v - E);
    if (Math.max(p, q, r, s) > most * 2) return far;
    const at = (a: number, b: number) => { const [c, d] = was(a, b); return ask(c, d); };
    const before = length(p - q, r - s), now = length(at(x + E, z) - at(x - E, z), at(x, z + E) - at(x, z - E));
    return before < 0.2 || now < 0.05 ? far : far * Math.min(4, Math.max(0.25, before / now));
  };

  // ---- the new bridge ----
  const deck = bridgeAt(WEST_BRIDGE.x, WEST_BRIDGE.z, WEST_BRIDGE.turn), bridge: Scenery = { id: BRIDGE_ID, kind: 'grand', x: deck.x, z: deck.z, radius: -1, size: 1, look: GRANDS.findIndex(g => g.key === `brook-bridge${WEST_BRIDGE.turn + 1}`) };
  const toBridge = (x: number, z: number) => length(x - deck.x, z - deck.z), course = DEEP.map(([x, z]) => to(x, z)).filter(([x, z]) => toBridge(x, z) < 45);
  /** The river is narrower where a bridge goes over it. */
  const banks = (x: number, z: number, near: number) => {
    let far = 99;
    for (let i = 1; i < course.length; i++) { const [ax, az] = course[i - 1]!, [bx, bz] = course[i]!, dx = bx - ax, dz = bz - az, t = held(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)); far = Math.min(far, length(ax + dx * t - x, az + dz * t - z)); }
    return far - NARROW.half - Math.max(0, near - NARROW.half) * NARROW.wider;
  };

  // ---- water, paths and the coast ----
  const edge = tilesTo(sea.land, 12), landAt = (x: number, z: number) => { const near = toBridge(x, z), far = edge(x, z); return near < NARROW.reach ? Math.max(far, banks(x, z, near)) : far; };
  const coast: Coast = {
    ...sea, beaches: sea.beaches.map(b => { const [x, z] = to(b.x, b.z); return { ...b, x, z }; }), land: landAt, sand: from(sea.sand), rounded: from(sea.rounded), level: from(sea.level),
    wading: (x, z) => {
      if (toBridge(x, z) >= NARROW.reach) return from(sea.wading)(x, z);
      const far = landAt(x, z);
      return far > 1 ? 0 : held(-far * 0.4 / Math.max(0.1, length(landAt(x + 0.2, z) - landAt(x - 0.2, z), landAt(x, z + 0.2) - landAt(x, z - 0.2))) / 0.05);
    },
    laid: (x, z) => { if (toBridge(x, z) >= NARROW.reach) return from(sea.laid)(x, z); const far = landAt(x, z); return far > 1 ? 0 : held((0.6 - far) / 0.05); },
  };
  const still = tilesTo(old.shore), shore = (x: number, z: number) => Math.min(still(x, z), pond(x, z)), path = tilesTo(old.path);
  const flows = (river: River): River => {
    // Where the canoe's river comes to the beach, it goes on out to sea in one piece with it.
    let beach = false;
    const line = river.course.map(([x, z]): Point => { beach ||= !!river.ride && inOnePiece(x, z) === 1; return beach ? [x + BY.x, z + BY.z] : to(x, z); }), run = line.reduce<number[]>((all, [x, z], i) => { const b = line[i - 1]; all.push(b ? all[i - 1]! + length(x - b[0], z - b[1]) : 0); return all; }, []), { ride } = river;
    return { ...river, course: line, run, ...(ride && { ride: { from: run[Math.max(0, river.run.findIndex(r => r >= ride.from))]!, leaves: ride.leaves + BY.x, landing: ride.landing.map(([x, z]) => to(x, z)), out: to(...ride.out) } }) };
  };
  const decks = [...(old.decks ?? []).map(d => { const [x, z] = to(d.x, d.z); return { ...d, x, z }; }), deck];

  // ---- what stands there ----
  const gone = new Set(drawing.gone), UP = { x: SIN, z: COS };
  const added = (drawing.trees as unknown as (readonly [x: number, z: number, size: number, purple: number])[]).map(([x, z, wide, purple], i): Scenery => ({ id: FIRST_TREE + i, kind: purple ? 'hollowtree' : 'oak', x, z, radius: 0.3 * wide + 0.05, size: wide }));
  const stays = (s: Scenery) => {
    if (gone.has(s.id)) return false;
    if (s.kind === 'vine' || (s.kind === 'grand' && s.radius === -1)) return true;
    const tree = s.kind === 'oak' || s.kind === 'hollowtree', foot = s.kind === 'grand' ? Math.max(0.5, GRANDS[s.look!]!.foot) : 0;
    if (pond(s.x, s.z) < (tree ? 1.8 : foot + 0.9) || toBridge(s.x, s.z) < (tree ? 9.5 : 8) + foot) return false;
    // No treetop hides the bridge or the water.
    if (tree) for (let up = 2; up <= 7; up++) { const x = s.x - UP.x * up, z = s.z - UP.z * up; if (toBridge(x, z) < 9 || (up < 5 && pond(x, z) < 0)) return false; }
    return true;
  };
  const moved = (s: Scenery): Scenery => { const [x, z] = to(s.x, s.z); return x === s.x && z === s.z ? s : { ...s, x, z }; };
  const fresh = [...added, bridge], known = new Map<number, Scenery[]>(), order = new Map<number, number>(), last = size / CHUNK;
  const scenery = (cx: number, cz: number): Scenery[] => {
    const key = (cz + 50) * 1000 + cx, kept = known.get(key);
    if (kept) return kept;
    // The chunks of the older land that may reach into this one.
    let west = 1e9, east = -1e9, north = 1e9, south = -1e9;
    for (const a of [0, 0.25, 0.5, 0.75, 1]) for (const b of [0, 0.25, 0.5, 0.75, 1]) { const [x, z] = was((cx + a) * CHUNK, (cz + b) * CHUNK); west = Math.min(west, x); east = Math.max(east, x); north = Math.min(north, z); south = Math.max(south, z); }
    const all: Scenery[] = [], still = west === cx * CHUNK && east === (cx + 1) * CHUNK && north === cz * CHUNK && south === (cz + 1) * CHUNK, more = still ? 0 : 1.5;
    for (let j = Math.floor((north - more) / CHUNK); j <= Math.floor((south + more - 1e-6) / CHUNK); j++) for (let i = Math.floor((west - more) / CHUNK); i <= Math.floor((east + more - 1e-6) / CHUNK); i++) {
      // Past the far edges things only grow for looks, with numbers that others have.
      if ((i >= last || j >= last) && cx < last && cz < last) continue;
      for (const s of old.scenery(i, j)) { const now = moved(s); if ((still && now === s) || (Math.floor(now.x / CHUNK) === cx && Math.floor(now.z / CHUNK) === cz)) if (stays(now)) all.push(now); }
    }
    for (const s of fresh) if (Math.floor(s.x / CHUNK) === cx && Math.floor(s.z / CHUNK) === cz) all.push(s);
    // In the order of the whole list, as the page has it from the file that the build makes.
    if (order.size) all.sort((a, b) => (order.get(a.id) ?? 1e9) - (order.get(b.id) ?? 1e9));
    known.set(key, all);
    return all;
  };

  // ---- the ground, tile by tile ----
  const onDeck = (d: typeof deck, x: number, z: number, more: number, aside: number) => { const a = x - d.x, b = z - d.z; return d.long > 0 && Math.abs(a * d.cos - b * d.sin) < d.long + more && Math.abs(a * d.sin + b * d.cos) < d.wide + aside; };
  const tileNow = (x: number, z: number): Tile => {
    if (onDeck(deck, x, z, 2.4, 0.4)) return 'path';
    if (pond(x, z) < -0.1) return 'water';
    const [ax, az] = was(x, z), whole = Math.abs(Math.round(ax - x) - (ax - x)) + Math.abs(Math.round(az - z) - (az - z)) < 1e-3;
    if (whole && toBridge(x, z) >= NARROW.reach) return tileAt(land, ax, az) ?? 'water';
    // The ground under a bridge is as it was.
    const n = decks.findIndex(d => Math.abs(d.x - x) < 12 && Math.abs(d.z - z) < 12 && onDeck(d, x, z, 3, 1)), before = n >= 0 ? old.decks?.[n] : undefined;
    if (before) { const tile = tileAt(land, x - decks[n]!.x + before.x, z - decks[n]!.z + before.z); if (tile && tile !== 'water') return tile; }
    if (coast.laid(x, z) > 0.1 || (landAt(x, z) < 1.4 && coast.sand(x, z) < 0) || shore(x, z) < -0.1) return 'water';
    return path(x, z) < 1 ? 'path' : 'grass';
  };
  // The beach reaches past the western edge, and what lies there comes from the older land's tiles. Whoever has the build's file doesn't have those, so they are in a grid.
  const WEST = 24, KINDS: readonly Tile[] = ['grass', 'path', 'water'], strip = new Uint8Array(WEST * size);
  filled([strip], () => { for (let i = 0; i < strip.length; i++) strip[i] = KINDS.indexOf(tileNow((i % WEST) - WEST + 0.5, Math.floor(i / WEST) + 0.5)); });
  const apron = (x: number, z: number): Tile => (x < 0 && x >= -WEST && z >= 0 && z < size ? KINDS[strip[Math.floor(z) * WEST + Math.floor(x) + WEST]!]! : tileNow(x, z));
  const wild: Wild = {
    ...old, path, shore, woods: from(old.woods), scenery, coast, decks, apron,
    ...(old.hollow && { hollow: from(old.hollow) }), ...(old.stony && { stony: from(old.stony) }), ...(old.earthen && { earthen: tilesTo(old.earthen) }), ...(old.bare && { bare: from(old.bare) }), ...(old.area && { area: from(old.area) }), ...(old.deep && { deep: from(old.deep) }),
    ...(old.river && { river: flows(old.river) }), ...(old.also && { also: old.also.map(flows) }),
    ...(old.drops && { drops: old.drops.map(d => ({ ...d, rim: d.rim.map(([x, z]) => to(x, z)), stairs: d.stairs.map(s => { const [x, z] = to(s.x, s.z); return { ...s, x, z }; }) })) }),
    // Beside a bridge it ends at the cliff, where the old stones stand.
    ...(old.start && { start: (x: number, z: number) => from(old.start!)(x, z) && (toBridge(x, z) > 9 || landAt(x, z) > 1.6) }),
  };
  const moves: Moves = { to, from: was, by: BY }, { places } = land, on = (spots: { readonly [id: string]: Point }): { [id: string]: Point } => Object.fromEntries(Object.entries(spots).map(([id, [x, z]]) => { const at = nowAt({ moved: moves }, { x, z }); return [id, [at.x, at.z]]; }));
  const map: WorldMap = { ...land, wild, moved: moves, ...(places && { places: { ...places, gardens: { ...places.gardens, ...on(places.gardens) }, cairns: { ...places.cairns, ...on(places.cairns) }, regions: places.regions.map(r => nowAt({ moved: moves }, r)) } }) };
  if (listsKnown()) return map;
  const went = new Map<number, Spot>(), out = new Set<number>(), all: Scenery[] = [];
  for (const s of land.scenery) { const now = moved(s); if (stays(now)) all.push(now); else out.add(s.id); went.set(s.id, { x: now.x - s.x, z: now.z - s.z }); }
  for (const s of [...all, ...fresh]) order.set(s.id, order.size);
  const solids = (land.solids ?? []).filter(s => s.of === undefined || !out.has(s.of)).map((s): Solid => { const by = s.of === undefined ? undefined : went.get(s.of); if (by) return by.x || by.z ? { ...s, x: s.x + by.x, z: s.z + by.z } : s; const [x, z] = to(s.x, s.z); return x === s.x && z === s.z ? s : { ...s, x, z }; });
  return {
    ...map, scenery: [...all, ...fresh], tiles: land.tiles.map((_, i) => tileNow((i % size) + 0.5, Math.floor(i / size) + 0.5)),
    solids: [...solids, ...sidesOf(WEST_BRIDGE.turn).map(([a, b, radius]) => ({ x: deck.x + a, z: deck.z + b, radius, of: BRIDGE_ID }))],
  };
}
