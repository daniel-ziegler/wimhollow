// Furniture for people's homes: five packs of eleven pieces, which Ondalo sells one pack at a time, and plain furniture in five colors, which everyone can make from the tray. What each piece is made of, how much room it takes, and where it may stand.
// How it is set down, moved and put away is in features/furnishing.ts. The shapes and their sizes are made ahead by concept/furniture/bake.ts, which writes furniture-room.json.
import { PLAYER_RADIUS } from './config';
import type { Items, ItemId } from './items';
import type { Land } from './land';
import { tileAt } from './map';
import room from './furniture-room.json';
import { floorAt, type Spot } from './spots';
import { sizeOf, storyOf } from './flights';
import { nearestOn, solidRadius, thingInfo, type Thing } from './things';
import { DIAGONAL, endsOf, formOf, pathOf } from './wall-forms';

/** The packs, in the order in which Ondalo shows them. Saved by name, so never rename one, and neither a piece. plant: what grows, for that pack. stony: the share of stones among its stones and branches. */
export const PACKS = {
  stone: { name: 'Stone Cottage', about: 'A gabled bed, a hearth and oak on stone feet.', plant: 'reed', stony: 0.6, price: { glow_gem: 3, reed: 6 } },
  leaf: { name: 'Greenwood', about: 'A bed of branches, a hollow tree and a swing of vines.', plant: 'thistle_tuft', stony: 0.15, price: { glow_gem: 4, thistle_tuft: 4 } },
  mush: { name: 'Mushroom Hollow', about: 'Beds, tables and a bathtub, all of them mushrooms.', plant: 'glowcap', stony: 0.3, price: { glow_gem: 3, glowcap: 8 } },
  shore: { name: 'Driftwood Shore', about: 'A rowboat to sleep in, a hammock and sea glass.', plant: 'reed', stony: 0.2, price: { glow_gem: 4, reed: 9 } },
  spirit: { name: 'Spirit Tech', about: 'A floating bed and machines like those of the old city.', plant: 'glow_gem', stony: 0.65, price: { glow_gem: 6, amber: 4 } },
} as const satisfies Record<string, { name: string; about: string; plant: ItemId; stony: number; price: Items }>;
/** The plain furniture, which needs no pack. Each is simple and a little different in shape and color, and goes with the plain style of the same name (house.ts). */
export const BASICS = {
  oak: { name: 'Oak', plant: 'reed', stony: 0.1 }, birch: { name: 'Birch', plant: 'reed', stony: 0.1 }, walnut: { name: 'Walnut', plant: 'reed', stony: 0.1 }, sage: { name: 'Sage', plant: 'reed', stony: 0.1 }, cream: { name: 'Cream', plant: 'reed', stony: 0.1 },
} as const satisfies Record<string, { name: string; plant: ItemId; stony: number }>;
export type Basic = keyof typeof BASICS;
export const BASIC_IDS = Object.keys(BASICS) as Basic[];
export const isBasic = (value: unknown): value is Basic => typeof value === 'string' && Object.hasOwn(BASICS, value);
export type Pack = keyof typeof PACKS;
export const PACK_IDS = Object.keys(PACKS) as Pack[];
export const isPack = (value: unknown): value is Pack => typeof value === 'string' && Object.hasOwn(PACKS, value);

/** The eleven pieces of each pack, and how many stones, branches and plants one takes in all. */
const SHARES = { bed: 40, night: 12, desk: 10, light: 14, table: 24, seat: 14, store: 36, small: 8, rug: 18, deco: 16, special: 44 } as const;
export type Part = keyof typeof SHARES;
export const PARTS = Object.keys(SHARES) as Part[];
/** The pieces of plain furniture, and what one takes in all. */
const PLAIN_SHARES = { bed: 22, double: 34, night: 8, desk: 6, light: 9, table: 16, round: 14, seat: 8, stool: 5, bench: 10, sofa: 22, store: 20, dresser: 18, small: 4, rug: 10, deco: 6, flowerbox: 6, pot: 5, shrub: 7, trough: 10, barrel: 8 } as const;
export type PlainPart = keyof typeof PLAIN_SHARES;
export const PLAIN_PARTS = Object.keys(PLAIN_SHARES) as PlainPart[];
export type PieceId = `${Pack}_${Part}` | `${Basic}_${PlainPart}`;
export const PIECE_IDS: readonly PieceId[] = [...PACK_IDS.flatMap(pack => PARTS.map(part => `${pack}_${part}` as const)), ...PLAIN_PARTS.flatMap(part => BASIC_IDS.map(basic => `${basic}_${part}` as const))];
export const isPieceId = (value: unknown): value is PieceId => typeof value === 'string' && (PIECE_IDS as readonly string[]).includes(value);
export const packOf = (id: PieceId) => id.split('_')[0] as Pack | Basic;
export const partOf = (id: PieceId) => id.split('_')[1] as Part | PlainPart;
/** Whether someone with these packs can make it. */
export const canHave = (packs: readonly Pack[], id: PieceId) => { const pack = packOf(id); return isBasic(pack) || packs.includes(pack); };

/** x and z: how far it reaches from its middle. low and high: over the ground. top: for little things to stand on. back: how far behind its middle it begins, for what hangs on a wall. */
export interface Room { name: string; x: number; z: number; low: number; high: number; top?: { y: number; x: number; z: number; round: boolean }; back?: number; lamp?: { x: number; y: number; z: number; color: string } }
export const roomOf = (id: PieceId): Room => (room as Record<string, Room>)[id]!;
export const nameOf = (id: PieceId) => roomOf(id).name;
/** Flat on the ground, with anything on top of it. */
export const isRug = (id: PieceId) => partOf(id) === 'rug';
/** What also stands on a table. */
export const isLittle = (id: PieceId) => partOf(id) === 'desk' || partOf(id) === 'small';
export const hangs = (id: PieceId) => roomOf(id).back !== undefined;

/** What a piece takes. Gem fruit has to grow and thistle tufts have to be won, so it takes half as much of those. */
export function costOf(id: PieceId): Items {
  const pack = packOf(id), part = partOf(id), { plant, stony } = isBasic(pack) ? BASICS[pack] : PACKS[pack], all = isBasic(pack) ? PLAIN_SHARES[part as PlainPart] : SHARES[part as Part], scarce = plant === 'thistle_tuft' || plant === 'glow_gem';
  const plants = Math.max(1, Math.round(all * (isRug(id) ? 0.4 : 0.14) * (scarce ? 0.5 : 1))), stone = Math.max(1, Math.round((all - plants) * stony));
  return { branch: Math.max(1, all - plants - stone), stone, [plant]: plants };
}

/** Where a piece stands. way: how it is turned, in eighths. on: the number of the table that it stands on, or 0. */
export interface Stands extends Spot { piece: PieceId; way: number; on: number }
export const standsOf = ({ x, z, state }: Thing): Stands | null => (isPieceId(state.piece) ? { piece: state.piece, x, z, way: Number(state.way), on: Number(state.on) } : null);
const EIGHTH = Math.PI / 4;
export const turnOf = (way: number) => way * EIGHTH;
/** A point given from the middle of a piece, in the world. */
export function outOf({ x, z, way }: Pick<Stands, 'x' | 'z' | 'way'>, at: Spot): Spot { const c = Math.cos(turnOf(way)), s = Math.sin(turnOf(way)); return { x: x + at.x * c + at.z * s, z: z - at.x * s + at.z * c }; }
/** And back. */
export function into({ x, z, way }: Pick<Stands, 'x' | 'z' | 'way'>, at: Spot): Spot { const c = Math.cos(turnOf(way)), s = Math.sin(turnOf(way)), dx = at.x - x, dz = at.z - z; return { x: dx * c - dz * s, z: dx * s + dz * c }; }

/** For walking: how round its corners are. What lies flat, hangs, or stands on a table stops nobody. */
export function roundness(state: Readonly<Record<string, unknown>>): number {
  const id = state.piece;
  if (!isPieceId(id) || isRug(id) || hangs(id) || Number(state.on)) return 0;
  const { x, z, top } = roomOf(id);
  return Math.min(x, z, top?.round ? 1 : 0.16) * 0.94;
}
/** The point of a piece that is nearest to a spot, for walking around it. */
export function nearestOnPiece(thing: Thing, to: Spot): Spot {
  const at = standsOf(thing), round = roundness(thing.state);
  if (!at || !round) return { x: thing.x, z: thing.z };
  const { x, z } = roomOf(at.piece), own = into(at, to), wide = Math.max(0, x * 0.94 - round), deep = Math.max(0, z * 0.94 - round);
  return outOf(at, { x: Math.max(-wide, Math.min(wide, own.x)), z: Math.max(-deep, Math.min(deep, own.z)) });
}
/** How far a turned piece reaches along x and z. */
export function reachOf({ piece, way }: Pick<Stands, 'piece' | 'way'>): Spot { const { x, z } = roomOf(piece), c = Math.abs(Math.cos(turnOf(way))), s = Math.abs(Math.sin(turnOf(way))); return { x: c * x + s * z, z: s * x + c * z }; }
/** Every tile that a piece touches. */
export function tilesOf(at: Stands): Spot[] {
  const { x, z } = reachOf(at), all: Spot[] = [];
  for (let tz = Math.floor(at.z - z); tz <= Math.floor(at.z + z); tz++) for (let tx = Math.floor(at.x - x); tx <= Math.floor(at.x + x); tx++) all.push({ x: tx, z: tz });
  return all;
}

// ---- where it fits ----
interface Box extends Spot { way: number; wide: number; deep: number }
const boxOf = (at: Stands): Box => { const { x, z } = roomOf(at.piece); return { x: at.x, z: at.z, way: at.way, wide: x, deep: z }; };
/** How high the boards of a floor are, which furniture stands on in a home. Only for looks. */
export const FURNITURE_FLOOR = 0.05;
/** How much two pieces may overlap: a hair, so that they stand right beside each other. */
const HAIR = 0.03;
/** How thick a wall is to furniture, from its middle, and how much room a door needs on each side. */
export const WALL_THICK = 0.11, DOOR_ROOM = 0.45;
function meet(a: Box, b: Box, spare = HAIR): boolean {
  const axes = ({ way }: Box) => { const c = Math.cos(turnOf(way)), s = Math.sin(turnOf(way)); return [[c, -s], [s, c]] as const; }, A = axes(a), B = axes(b), dx = b.x - a.x, dz = b.z - a.z;
  return [...A, ...B].every(([x, z]) => {
    const span = ([along, across]: typeof A, box: Box) => Math.abs(along[0] * x + along[1] * z) * (box.wide - spare / 2) + Math.abs(across[0] * x + across[1] * z) * (box.deep - spare / 2);
    return Math.abs(dx * x + dz * z) < span(A, a) + span(B, b);
  });
}
/** How far a point is from a box, 0 inside. */
function farFromBox(box: Box, at: Spot) { const { x, z } = into(box, at); return Math.hypot(Math.max(0, Math.abs(x) - box.wide), Math.max(0, Math.abs(z) - box.deep)); }

/** How high the middle of a hanging piece is, so that it stays on a wall 2.19 tall (TALL in client/view/house.ts) and right under a window. */
const hungAt = (id: PieceId) => (isSill(id) ? 0.88 : 1.8 - roomOf(id).high);
/** What hangs under a window, where other things that hang need a wall without one. */
export const isSill = (id: PieceId) => partOf(id) === 'flowerbox';
/** How high over the ground a piece is. */
export function heightOf(land: Pick<Land, 'things'>, { piece, on }: Pick<Stands, 'piece' | 'on'>): number {
  if (hangs(piece)) return hungAt(piece);
  const table = on ? land.things.get(on) : undefined, under = table && standsOf(table);
  return under ? roomOf(under.piece).top?.y ?? 0 : 0;
}
/** How a piece hangs on a straight or slanting wall: in its middle, on either side. */
function sidesOf(wall: Thing, piece: PieceId): Stands[] {
  if (wall.kind !== 'wall' || formOf(wall.state) > DIAGONAL || (wall.state.pane === true) !== isSill(piece)) return [];
  const [a, b] = endsOf(wall), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, long = Math.hypot(b.x - a.x, b.z - a.z), out = WALL_THICK - 0.03 + roomOf(piece).back!;
  return [0, 1, 2, 3, 4, 5, 6, 7].flatMap(way => { const to = outOf({ x: 0, z: 0, way }, { x: 0, z: 1 }); return Math.abs(to.x * (b.x - a.x) + to.z * (b.z - a.z)) < 0.01 * long ? [{ piece, x: x + to.x * out, z: z + to.z * out, way, on: 0 }] : []; });
}
function* hooks(land: Land, piece: PieceId, near: Spot): Generator<{ far: number; at: Stands; wall: Thing }> {
  const seen = new Set<Thing>();
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const wall of land.thingsOn(Math.floor(near.x) + dx, Math.floor(near.z) + dz)) if (!seen.has(wall)) { seen.add(wall); const both = sidesOf(wall, piece); if (both.length) { const far = Math.hypot((both[0]!.x + both[1]!.x) / 2 - near.x, (both[0]!.z + both[1]!.z) / 2 - near.z); for (const at of both) yield { far, at, wall }; } }
}
const apart = (a: number, b: number) => { const by = Math.abs(a - b) % 8; return Math.min(by, 8 - by); };
/** Where a piece hangs near a spot: on the closest wall, and on the side that it faces the most when it is turned this way. */
export function hungOn(land: Land, piece: PieceId, near: Spot, way = 0): Stands | null {
  let best: Stands | null = null, least = 0.9;
  for (const { far, at } of hooks(land, piece, near)) if (far < least - 1e-6 || (best && far < least + 1e-6 && apart(at.way, way) < apart(best.way, way))) { least = far; best = at; }
  return best;
}
/** The wall that it hangs on, if that is still there. */
export function holderOf(land: Land, at: Stands): Thing | undefined { for (const { wall, at: there } of hooks(land, at.piece, at)) if (there.way === at.way && Math.hypot(there.x - at.x, there.z - at.z) < 0.02) return wall; return undefined; }
export const isHeld = (land: Land, at: Stands) => holderOf(land, at) !== undefined;

/** Why a piece can't stand somewhere, in words for players, and the number of what is in its way. */
/** near: the closed ground that it is too close to. */
export interface Refusal { why: string; by?: number; near?: Closed }
/** What the world keeps free, see features/furnishing.ts, which knows where the puzzles are. */
export interface Closed { x: number; z: number; radius: number; why: string }
/** Null when it fits. but: the numbers of what doesn't count, because it is what is being moved. */
export function refusalOf(land: Land, people: Iterable<Spot>, closed: readonly Closed[], at: Stands, but: ReadonlySet<number> = new Set()): Refusal | null {
  const { piece } = at, own = roomOf(piece), box = boxOf(at), rug = isRug(piece), base = heightOf(land, at), low = base + own.low, high = base + own.high, wide = Math.hypot(own.x, own.z);
  if (hangs(piece)) { if (!isHeld(land, at)) return { why: isSill(piece) ? 'This one hangs under a window' : 'This one hangs on a straight or slanting wall' }; }
  else if (at.on) {
    const table = land.things.get(at.on), under = table && standsOf(table), top = under && roomOf(under.piece).top;
    if (!under || !top || !isLittle(piece)) return { why: 'That’s no table' };
    const { x, z } = into(under, at), r = Math.max(own.x, own.z) * 0.8, mx = Math.max(0.02, top.x - r), mz = Math.max(0.02, top.z - r);
    if (top.round ? Math.hypot(x / mx, z / mz) > 1.01 : Math.abs(x) > mx + 0.005 || Math.abs(z) > mz + 0.005) return { why: 'It would fall off the table' };
  } else {
    // The ground, all over it, or the floor upstairs.
    const nx = Math.max(1, Math.ceil(own.x * 2 / 0.35)), nz = Math.max(1, Math.ceil(own.z * 2 / 0.35));
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const { x, z } = outOf(at, { x: (i / nx * 2 - 1) * own.x, z: (j / nz * 2 - 1) * own.z }), tile = tileAt(land.map, x, z);
      if (land.level) { if (!floorAt(land, { x, z })) return { why: 'It needs floor all under it' }; continue; }
      if (land.beyond(x, z) ? !land.hasRoom(x, z, 0.05) : tile === undefined || tile === 'water') return { why: 'Too close to the water' };
      if (!land.beyond(x, z) && land.steep(x, z)) return { why: 'It’s too steep here' };
    }
    for (const c of closed) if (farFromBox(box, c) < c.radius) return { why: c.why, near: c };
    for (const { x, z } of tilesAround(box, wide)) for (const s of land.roundOn(x, z)) if (farFromBox(box, s) < s.radius - 0.02) return { why: 'A tree, bush or rock is in the way' };
  }
  if (!hangs(piece) && !at.on) for (const stairs of land.flights) if (storyOf(stairs) === land.level || storyOf(stairs) === land.level - 1) {
    const { long, wide: across } = sizeOf(stairs);
    if (Math.hypot(stairs.x - at.x, stairs.z - at.z) < long + wide && meet(box, { x: stairs.x, z: stairs.z, way: (Number(stairs.state.turn) || 0) * 2 + (formOf(stairs.state) ? 1 : 0), wide: across / 2, deep: long / 2 })) return { why: 'The stairs are in the way' };
  }
  const seen = new Set<Thing>();
  for (const { x, z } of tilesAround(box, wide + 1)) for (const thing of land.thingsOn(x, z)) {
    if (seen.has(thing) || but.has(thing.id) || thing.id === at.on) continue;
    seen.add(thing);
    const other = standsOf(thing), { grid, name } = thingInfo(thing.kind);
    if (other) {
      if (isRug(other.piece) !== rug || other.on && but.has(other.on)) continue;
      const over = heightOf(land, other), room = roomOf(other.piece);
      if (!rug && (high - 0.03 < over + room.low || low + 0.03 > over + room.high)) continue;
      if (meet(box, boxOf(other))) return { why: `${room.name} is in the way`, by: thing.id };
    } else if (at.on || hangs(piece) || grid === 'floor') continue;
    else if (grid === 'edge') {
      const door = thing.kind === 'door' || thing.kind === 'stone_gate', turned = Number(thing.state.turn) % 2 ? 2 : 0;
      if (formOf(thing.state) ? pathOf(thing, 14).some(p => farFromBox(box, p) < (door && !rug ? DOOR_ROOM : WALL_THICK)) : meet(box, { x: thing.x, z: thing.z, way: turned, wide: 0.5, deep: door && !rug ? DOOR_ROOM : WALL_THICK })) return door ? { why: 'That would block the door' } : { why: 'A wall is in the way' };
    } else {
      const thick = thing.kind === 'pickup' || thing.kind === 'loot' ? thing.state.gone ? 0 : 0.12 : solidRadius(thing);
      if (thick > 0 && !(rug && thick < 0.2) && [at, ...[[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => outOf(at, { x: x! * own.x, z: z! * own.z }))].some(from => farFromBox(box, nearestOn(thing, from)) < thick)) return { why: `${name} is in the way` };
    }
  }
  if (!rug && !at.on && !hangs(piece)) for (const p of people) if (((p as { story?: number }).story ?? 0) === land.level && farFromBox(box, p) < PLAYER_RADIUS * 0.8) return { why: 'Someone is standing here' };
  return null;
}
function* tilesAround({ x, z }: Spot, far: number): Generator<Spot> { for (let tz = Math.floor(z - far); tz <= Math.floor(z + far); tz++) for (let tx = Math.floor(x - far); tx <= Math.floor(x + far); tx++) yield { x: tx, z: tz }; }

/** Moves a piece that reaches into straight walls out of them, so that it slides along a wall instead of being refused. */
export function besideWalls(land: Land, at: Stands): Stands {
  let { x, z } = at;
  const reach = reachOf(at), middle = { x, z };
  for (let pass = 0; pass < 2; pass++) for (const tile of tilesAround({ x, z }, Math.max(reach.x, reach.z) + 0.6)) for (const wall of land.thingsOn(tile.x, tile.z)) {
    if (thingInfo(wall.kind).grid !== 'edge' || formOf(wall.state)) continue;
    const alongZ = Number(wall.state.turn) % 2 === 1, thick = WALL_THICK;
    if (alongZ) { if (Math.abs(wall.z - z) < 0.5 + reach.z - HAIR && Math.abs(wall.x - x) < reach.x + thick) x = wall.x + (middle.x < wall.x ? -1 : 1) * (reach.x + thick + 0.001); }
    else if (Math.abs(wall.x - x) < 0.5 + reach.x - HAIR && Math.abs(wall.z - z) < reach.z + thick) z = wall.z + (middle.z < wall.z ? -1 : 1) * (reach.z + thick + 0.001);
  }
  return { ...at, x, z };
}
