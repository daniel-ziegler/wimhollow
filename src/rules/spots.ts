// Where a thing may stand. The server decides with this, and the browser uses it to show what will be allowed.
import { PLAYER_RADIUS } from './config';
import type { Land } from './land';
import { tileAt } from './map';
import { thingInfo, type Thing, type ThingKind } from './things';

export interface Spot { x: number; z: number }

/** Whether a solid circle here would touch someone. */
export function touches(people: Iterable<Spot>, { x, z }: Spot, radius: number): boolean {
  for (const p of people) if (Math.hypot(p.x - x, p.z - z) < radius + PLAYER_RADIUS) return true;
  return false;
}

/** The floor on a tile, or the wall or door on it. */
export const pieceAt = (land: Land, grid: 'floor' | 'wall', x: number, z: number): Thing | undefined =>
  land.thingsOn(Math.floor(x), Math.floor(z)).find(t => thingInfo(t.kind).grid === grid);

/** See Adventure.spotFor(). */
export function spotFor(land: Land, people: Iterable<Spot>, kind: ThingKind, x: number, z: number): Spot | null {
  const { grid, radius, state } = thingInfo(kind), tx = Math.floor(x), tz = Math.floor(z);
  const spot = grid ? { x: tx + 0.5, z: tz + 0.5 } : { x, z };
  const tile = tileAt(land.map, spot.x, spot.z);
  if (tile === undefined || tile === 'water') return null;
  if (grid && pieceAt(land, grid, x, z)) return null;
  // A floor may go under people and walls, but not under trees.
  if (grid === 'floor') return land.standing(tx, tz).length ? null : spot;
  if (!land.isFree(spot.x, spot.z, 0.3)) return null;
  const solid = typeof radius === 'number' ? radius : radius(state);
  return solid > 0 && touches(people, spot, solid) ? null : spot;
}
