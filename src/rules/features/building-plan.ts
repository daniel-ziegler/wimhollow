// What the builder's wand may do, for the server to decide and for the browser to show before you press.
import { REACH } from '../config';
import type { Items } from '../items';
import type { Land } from '../land';
import { CAIRNS_REACH } from './cairns';
import { hides } from './gathering';
import { reachOf } from './puzzle-board';
import { ALL_GARDENS } from './puzzle-places';
import { pieceAt, placeOf, spotFor, touches, type Place, type Spot } from '../spots';
import { nearestOn, solidRadius, type Thing } from '../things';
import { arrivalOn } from '../waterfall';

export const PIECES = ['wall', 'floor', 'door', 'storage_chest'] as const;
export type Piece = (typeof PIECES)[number];
export const isPiece = (value: unknown): value is Piece => (PIECES as readonly unknown[]).includes(value);
/** Taking a piece back returns this. */
export const costOf = (piece: Piece): Items => ({ branch: piece === 'storage_chest' ? 4 : 1 });
/** Where a piece goes: walls and doors on the nearest edge, floors and chests in the middle of the tile. */
export const placeFor = (piece: Piece, x: number, z: number): Place => placeOf(piece === 'storage_chest' ? 'floor' : piece, x, z);

/** A puzzle and its chest need their ground, the Wartlock needs its own, and new people need a way out of the start. */
const GARDEN_ROOM = 1.2, START_ROOM = 1.5;
/** Plants and things to pick up keep this much room beside a wall. */
const PLANT_ROOM = 0.3;

/** Where a piece would stand. A door may take the place of a wall, which costs nothing. */
export interface Plan extends Place { instead?: Thing }

export const inReach = (from: Spot, { x, z }: Spot, slack = 0) => Math.hypot(x - from.x, z - from.z) <= REACH + slack;

/** Null if there is no room. This doesn't look at who asks, or what they carry. */
export function planFor(land: Land, people: Iterable<Spot>, piece: Piece, x: number, z: number): Plan | null {
  const place = placeFor(piece, x, z), there = piece === 'door' ? pieceAt(land, 'edge', place) : undefined;
  if (there?.kind === 'wall') return { ...place, instead: there };
  const spot = spotFor(land, people, piece, place.x, place.z);
  if (!spot) return null;
  const { boss, arena, mantis, ram } = land.map, start = arrivalOn(land.map), stands: Thing = { id: 0, kind: piece, x: spot.x, z: spot.z, state: { turn: spot.turn ?? 0 } };
  if (piece !== 'floor' && Math.hypot(start.x - spot.x, start.z - spot.z) < START_ROOM) return null;
  for (const open of [boss, arena, mantis, ram]) if (open && Math.hypot(open.x - spot.x, open.z - spot.z) < open.radius + 0.5) return null;
  // Under a treetop nobody would find it again.
  if (piece === 'storage_chest' && land.map.scenery.some(s => !land.felled.has(s.id) && hides(s, spot.x, spot.z))) return null;
  for (const t of land.things.values()) {
    const garden = t.kind === 'garden' && ALL_GARDENS.find(g => g.id === t.state.board);
    if (garden && Math.hypot(t.x - spot.x, t.z - spot.z) < reachOf(garden) + GARDEN_ROOM) return null;
    if (t.kind === 'cairns' && Math.hypot(t.x - spot.x, t.z - spot.z) < CAIRNS_REACH) return null;
    // A rock that was mined comes back, and so does a tree.
    if ((t.kind === 'ore_rock' || t.kind === 'wood_tree') && Math.hypot(t.x - spot.x, t.z - spot.z) < 1.4) return null;
    if (t.kind !== 'pickup' && t.kind !== 'loot' && t.kind !== 'gem_plant') continue;
    if (piece === 'floor' ? Math.floor(t.x) === Math.floor(x) && Math.floor(t.z) === Math.floor(z) : Math.hypot(t.x - nearestOn(stands, t).x, t.z - nearestOn(stands, t).z) < PLANT_ROOM + (piece === 'storage_chest' ? solidRadius(stands) : 0)) return null;
  }
  return spot;
}

/** A door can only shut when nobody stands in it. */
export const doorwayClear = (door: Thing, people: Iterable<Spot>) => !touches(people, door, solidRadius({ ...door, state: { ...door.state, open: false } }));
