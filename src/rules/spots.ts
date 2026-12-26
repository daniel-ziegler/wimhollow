// Where a thing may stand. The server decides with this, and the browser uses it to show what will be allowed.
import { PLAYER_RADIUS } from './config';
import type { Land } from './land';
import { tileAt } from './map';
import { nearestOn, thingInfo, type Thing, type ThingKind } from './things';

export interface Spot { x: number; z: number }
/** turn is for the state of walls and doors: 0 along x, 1 along z. */
export interface Place extends Spot { turn?: 0 | 1 }

/** The edge of a tile that is nearest to a point in it. */
export function edgeAt(x: number, z: number): Required<Place> {
  const alongX = Math.abs(z - Math.round(z)), alongZ = Math.abs(x - Math.round(x));
  return alongX <= alongZ ? { x: Math.floor(x) + 0.5, z: Math.round(z), turn: 0 } : { x: Math.round(x), z: Math.floor(z) + 0.5, turn: 1 };
}
export const placeOf = (kind: ThingKind, x: number, z: number): Place => {
  const { grid } = thingInfo(kind);
  return grid === 'edge' ? edgeAt(x, z) : grid ? { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 } : { x, z };
};

/** Whether anyone is in the way of a thing this thick. */
export function touches(people: Iterable<Spot>, thing: Thing, radius: number): boolean {
  for (const p of people) { const at = nearestOn(thing, p); if (Math.hypot(p.x - at.x, p.z - at.z) < radius + PLAYER_RADIUS) return true; }
  return false;
}

/** The floor on this tile, or the wall or door on this edge. */
export const pieceAt = (land: Land, grid: 'floor' | 'edge', { x, z }: Spot): Thing | undefined =>
  land.thingsOn(Math.floor(x), Math.floor(z)).find(t => thingInfo(t.kind).grid === grid && t.x === x && t.z === z);

/** See Adventure.spotFor(). */
export function spotFor(land: Land, people: Iterable<Spot>, kind: ThingKind, x: number, z: number): Place | null {
  const { grid, radius, state } = thingInfo(kind), place = placeOf(kind, x, z), tile = tileAt(land.map, place.x, place.z);
  if (tile === undefined || tile === 'water') return null;
  if (grid && pieceAt(land, grid, place)) return null;
  // A floor may go under people and walls, but not under trees.
  if (grid === 'floor') return land.standing(Math.floor(x), Math.floor(z)).length || land.steep(place.x, place.z) ? null : place;
  const solid = typeof radius === 'number' ? radius : radius(state), thing: Thing = { id: 0, kind, x: place.x, z: place.z, state: { turn: place.turn ?? 0 } };
  if (grid === 'edge') {
    // It may meet other walls, so only the rest counts, all along it.
    for (const far of [-0.4, 0, 0.4]) if (!land.isFree(place.x + (place.turn ? 0 : far), place.z + (place.turn ? far : 0), solid, false)) return null;
  } else if (!land.isFree(place.x, place.z, 0.3)) return null;
  return solid > 0 && touches(people, thing, solid) ? null : place;
}
