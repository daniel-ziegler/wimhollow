// What the builder's wand may do, for the server to decide and for the browser to show before you press.
import { REACH } from '../config';
import type { Items } from '../items';
import type { Land } from '../land';
import { pieceAt, spotFor, touches, type Spot } from '../spots';
import { solidRadius, type Thing } from '../things';

export const PIECES = ['wall', 'floor', 'door'] as const;
export type Piece = (typeof PIECES)[number];
export const isPiece = (value: unknown): value is Piece => (PIECES as readonly unknown[]).includes(value);
/** For any piece. Taking one back returns it. */
export const COST: Items = { branch: 1 };

/** A puzzle and its chest need their ground, and new people need a way out of the start. */
const GARDEN_ROOM = 5, START_ROOM = 2;

/** Where a piece would stand. A door may take the place of a wall, which costs nothing. */
export interface Plan extends Spot { instead?: Thing }

export const inReach = (from: Spot, { x, z }: Spot, slack = 0) => Math.hypot(Math.floor(x) + 0.5 - from.x, Math.floor(z) + 0.5 - from.z) <= REACH + slack;

/** Null if there is no room. This doesn't look at who asks, or what they carry. */
export function planFor(land: Land, people: Iterable<Spot>, piece: Piece, x: number, z: number): Plan | null {
  const there = pieceAt(land, 'wall', x, z);
  if (piece === 'door' && there?.kind === 'wall') return { x: there.x, z: there.z, instead: there };
  const spot = spotFor(land, people, piece, x, z);
  if (!spot) return null;
  if (land.thingsOn(Math.floor(x), Math.floor(z)).some(t => t.kind === 'pickup' || t.kind === 'gem_plant')) return null;
  for (const t of land.things.values()) if (t.kind === 'garden' && Math.hypot(t.x - spot.x, t.z - spot.z) < GARDEN_ROOM) return null;
  const { spawn } = land.map;
  return piece !== 'floor' && Math.hypot(spawn.x - spot.x, spawn.z - spot.z) < START_ROOM ? null : spot;
}

/** A door can only shut when nobody stands in it. */
export const doorwayClear = (door: Thing, people: Iterable<Spot>) => !touches(people, door, solidRadius({ ...door, state: { ...door.state, open: false } }));
