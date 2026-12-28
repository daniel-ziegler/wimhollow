// Where a thing may stand. The server decides with this, and the browser uses it to show what will be allowed.
import { PLAYER_RADIUS } from './config';
import type { Land } from './land';
import { tileAt } from './map';
import { nearestOn, thingInfo, type Thing, type ThingKind } from './things';
import { LARGE_CURVE, pathOf, STRAIGHT, tilesThrough, TURNS, type Form } from './wall-forms';

export interface Spot { x: number; z: number }
/** turn and form are for the state of walls and doors: with form 0, turn is 0 along x and 1 along z. See wall-forms.ts for the others. */
export interface Place extends Spot { turn?: number; form?: Form }

/** The edge of a tile that is nearest to a point in it. */
export function edgeAt(x: number, z: number): Spot & { turn: number } {
  const alongX = Math.abs(z - Math.round(z)), alongZ = Math.abs(x - Math.round(x));
  return alongX <= alongZ ? { x: Math.floor(x) + 0.5, z: Math.round(z), turn: 0 } : { x: Math.round(x), z: Math.floor(z) + 0.5, turn: 1 };
}
/** form and turn: how a wall is to stand. A straight one turns by itself, to the edge that is nearest. */
export const placeOf = (kind: ThingKind, x: number, z: number, form: Form = STRAIGHT, turn = 0): Place => {
  const { grid } = thingInfo(kind);
  if (grid === 'edge' && form) return { ...(form === LARGE_CURVE ? { x: Math.round(x), z: Math.round(z) } : { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 }), turn: turn % TURNS[form], form };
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

/** Whether a wall or door would go through another. Each tile has room for one slanting or curved wall, and a large curve goes over two edges between tiles. */
function crosses(land: Land, wall: Thing, but?: Thing): boolean {
  const tiles = tilesThrough(wall);
  if (!tiles.length) {
    const across = Number(wall.state.turn) % 2 ? [0.5, 0] as const : [0, 0.5] as const, cutBy = (side: number) => land.cutOn(Math.floor(wall.x + across[0] * side), Math.floor(wall.z + across[1] * side)), cut = cutBy(1);
    return cut !== undefined && cut === cutBy(-1);
  }
  return tiles.some(({ x, z }) => { const cut = land.cutOn(x, z); return cut !== undefined && cut !== but; })
    || tiles.some(a => tiles.some(b => Math.abs(a.x - b.x) + Math.abs(a.z - b.z) === 1 && land.edge(a.x, a.z, b.x - a.x, b.z - a.z) !== undefined));
}

/** See Adventure.spotFor(). */
export function spotFor(land: Land, people: Iterable<Spot>, kind: ThingKind, x: number, z: number, form: Form = STRAIGHT, turn = 0, instead?: Thing): Place | null {
  const { grid, radius, state } = thingInfo(kind), place = placeOf(kind, x, z, form, turn), tile = tileAt(land.map, place.x, place.z);
  if (tile === undefined || tile === 'water') return null;
  const there = grid && pieceAt(land, grid, place);
  if (there && there !== instead) return null;
  // A floor may go under people and walls, but not under trees.
  if (grid === 'floor') return land.standing(Math.floor(x), Math.floor(z)).length || land.steep(place.x, place.z) ? null : place;
  const solid = typeof radius === 'number' ? radius : radius(state), thing: Thing = { id: 0, kind, x: place.x, z: place.z, state: { turn: place.turn ?? 0, form } };
  if (grid === 'edge') {
    // It may meet other walls, so only the rest counts, all along it.
    if (crosses(land, thing, instead)) return null;
    const spots = form ? pathOf(thing, form === LARGE_CURVE ? 9 : 5).slice(1, -1) : [-0.4, 0, 0.4].map(far => ({ x: place.x + (place.turn ? 0 : far), z: place.z + (place.turn ? far : 0) }));
    for (const at of spots) if (!land.isFree(at.x, at.z, solid, false)) return null;
  } else if (!land.isFree(place.x, place.z, 0.3)) return null;
  return solid > 0 && touches(people, thing, solid) ? null : place;
}
