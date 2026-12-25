// What the builder's wand may do, for the server to decide and for the browser to show before you press.
import { REACH } from '../config';
import type { Items } from '../items';
import type { Land } from '../land';
import { CAIRNS_REACH } from './cairns';
import { GARDENS, reachOf } from './puzzle-board';
import { pieceAt, placeOf, spotFor, touches, type Place, type Spot } from '../spots';
import { nearestOn, solidRadius, type Thing } from '../things';

export const PIECES = ['wall', 'floor', 'door'] as const;
export type Piece = (typeof PIECES)[number];
export const isPiece = (value: unknown): value is Piece => (PIECES as readonly unknown[]).includes(value);
/** For any piece. Taking one back returns it. */
export const COST: Items = { branch: 1 };

/** A puzzle and its chest need their ground, the Wartlock needs its own, and new people need a way out of the start. */
const GARDEN_ROOM = 1.2, START_ROOM = 1.5;
/** Plants and things to pick up keep this much room beside a wall. */
const PLANT_ROOM = 0.3;

/** Where a piece would stand. A door may take the place of a wall, which costs nothing. */
export interface Plan extends Place { instead?: Thing }

export const inReach = (from: Spot, { x, z }: Spot, slack = 0) => Math.hypot(x - from.x, z - from.z) <= REACH + slack;

/** Null if there is no room. This doesn't look at who asks, or what they carry. */
export function planFor(land: Land, people: Iterable<Spot>, piece: Piece, x: number, z: number): Plan | null {
  const place = placeOf(piece, x, z), there = piece === 'door' ? pieceAt(land, 'edge', place) : undefined;
  if (there?.kind === 'wall') return { ...place, instead: there };
  const spot = spotFor(land, people, piece, x, z);
  if (!spot) return null;
  const { spawn, boss, arena } = land.map, stands: Thing = { id: 0, kind: piece, x: spot.x, z: spot.z, state: { turn: spot.turn ?? 0 } };
  if (piece !== 'floor' && Math.hypot(spawn.x - spot.x, spawn.z - spot.z) < START_ROOM) return null;
  for (const open of [boss, arena]) if (open && Math.hypot(open.x - spot.x, open.z - spot.z) < open.radius + 0.5) return null;
  for (const t of land.things.values()) {
    const garden = t.kind === 'garden' && GARDENS.find(g => g.id === t.state.board);
    if (garden && Math.hypot(t.x - spot.x, t.z - spot.z) < reachOf(garden) + GARDEN_ROOM) return null;
    if (t.kind === 'cairns' && Math.hypot(t.x - spot.x, t.z - spot.z) < CAIRNS_REACH) return null;
    if (t.kind !== 'pickup' && t.kind !== 'loot' && t.kind !== 'gem_plant') continue;
    if (piece === 'floor' ? Math.floor(t.x) === Math.floor(x) && Math.floor(t.z) === Math.floor(z) : Math.hypot(t.x - nearestOn(stands, t).x, t.z - nearestOn(stands, t).z) < PLANT_ROOM) return null;
  }
  return spot;
}

/** A door can only shut when nobody stands in it. */
export const doorwayClear = (door: Thing, people: Iterable<Spot>) => !touches(people, door, solidRadius({ ...door, state: { ...door.state, open: false } }));
