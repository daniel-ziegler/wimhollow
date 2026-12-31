// Where a thing may stand. The server decides with this, and the browser uses it to show what will be allowed.
import { PLAYER_RADIUS } from './config';
import type { Land } from './land';
import { tileAt } from './map';
import { nearestOn, solidRadius, thingInfo, type Thing, type ThingKind } from './things';
import { DIAGONAL, formOf, isLarge, pathOf, STRAIGHT, tilesThrough, TURNS, type Form } from './wall-forms';

export interface Spot { x: number; z: number }
/** turn and form are for the state of walls and doors: with form 0, turn is 0 along x and 1 along z. See wall-forms.ts for the others. */
export interface Place extends Spot { turn?: number; form?: Form }

/** The edge of a tile that is nearest to a point in it. */
export function edgeAt(x: number, z: number): Spot & { turn: number } {
  const alongX = Math.abs(z - Math.round(z)), alongZ = Math.abs(x - Math.round(x));
  return alongX <= alongZ ? { x: Math.floor(x) + 0.5, z: Math.round(z), turn: 0 } : { x: Math.round(x), z: Math.floor(z) + 0.5, turn: 1 };
}
/**
 * form and turn: how a wall is to stand. A straight one turns by itself, to the edge that is nearest.
 * A floor with the form DIAGONAL is turned by 45 degrees. It lies around a corner of the grid, and each of its sides is as long as one diagonal wall.
 */
export const placeOf = (kind: ThingKind, x: number, z: number, form: Form = STRAIGHT, turn = 0): Place => {
  const { grid } = thingInfo(kind);
  if (grid === 'edge' && form) return { ...(isLarge(form) ? { x: Math.round(x), z: Math.round(z) } : { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 }), turn: turn % TURNS[form], form };
  if ((grid === 'floor' || grid === 'roof') && form) return { x: Math.round(x), z: Math.round(z), turn: kind === 'stairs' ? turn % 4 : kind === 'roof' ? turn % 2 : 0, form: DIAGONAL };
  if (kind === 'roof') return { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5, turn: turn % 2 };
  if (kind === 'stairs') return { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5, turn: turn % 4 };
  return grid === 'edge' ? edgeAt(x, z) : grid ? { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 } : { x, z };
};

/** Whether anyone is in the way of a thing this thick. */
export function touches(people: Iterable<Spot>, thing: Thing, radius: number): boolean {
  for (const p of people) { const at = nearestOn(thing, p); if (Math.hypot(p.x - at.x, p.z - at.z) < radius + PLAYER_RADIUS) return true; }
  return false;
}

/** The floor on this tile, or the wall or door on this edge. */
export const pieceAt = (land: Land, grid: 'floor' | 'edge' | 'roof', { x, z }: Spot): Thing | undefined =>
  land.thingsOn(Math.floor(x), Math.floor(z)).find(t => thingInfo(t.kind).grid === grid && t.x === x && t.z === z);

/** Whether a floor is turned by 45 degrees. */
export const isTurned = (floor: Pick<Thing, 'state'>) => formOf(floor.state) === DIAGONAL;
/** Whether a floor lies under a spot. */
export const covers = (floor: Pick<Thing, 'x' | 'z' | 'state'>, { x, z }: Spot) => (isTurned(floor) ? Math.abs(x - floor.x) + Math.abs(z - floor.z) <= 1 : Math.floor(floor.x) === Math.floor(x) && Math.floor(floor.z) === Math.floor(z));
/** The turned floors that cover half of a tile. There is room for two, at corners across from each other. */
export const turnedOver = (land: Land, tx: number, tz: number): Thing[] =>
  [[0, 0], [1, 0], [0, 1], [1, 1]].flatMap(([dx, dz]) => { const floor = pieceAt(land, 'floor', { x: tx + dx!, z: tz + dz! }); return floor ? [floor] : []; });
/** The floor under a spot. A turned one lies on top. */
export const floorAt = (land: Land, at: Spot): Thing | undefined => {
  const x = Math.floor(at.x), z = Math.floor(at.z);
  return turnedOver(land, x, z).find(f => covers(f, at)) ?? pieceAt(land, 'floor', { x: x + 0.5, z: z + 0.5 });
};
/** The turn of a diagonal wall that stands on the side of a turned floor in this tile, or null without one. */
export function sideIn(land: Land, tx: number, tz: number): 0 | 1 | null {
  const floor = turnedOver(land, tx, tz)[0];
  return floor ? ((floor.x - tx + floor.z - tz) % 2 ? 1 : 0) : null;
}
/** Why a turned floor can't lie around this corner, or null. */
function turnedWhy(land: Land, { x, z }: Spot, grid: 'floor' | 'roof'): WhyNot | null {
  if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => pieceAt(land, grid, { x: x + dx!, z: z + dz! }))) return () => `It would lie over another turned ${grid}`;
  for (const dx of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) {
    const at = { x: x + dx, z: z + dz }, tile = tileAt(land.map, at.x, at.z);
    if (tile === undefined || tile === 'water') return () => WET;
    if (land.steep(at.x, at.z)) return () => STEEP;
    if (land.standing(Math.floor(at.x), Math.floor(at.z)).some(s => Math.abs(s.x - x) + Math.abs(s.z - z) < 1.1)) return () => TREE_IN_THE_WAY;
  }
  return null;
}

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

/** Why something can't go somewhere, in words for players. Only worked out when someone asks, because places are tried by the hundred. */
export type WhyNot = () => string;
export const TREE_IN_THE_WAY = 'A tree, bush or rock is in the way', SOMEONE_HERE = 'Someone is standing here', NO_SECOND = 'There’s one here already';
const WET = 'Too close to the water', STEEP = 'It’s too steep here', WALL_IN_THE_WAY = 'Another wall is in the way';
/** What makes `isFree` say no, without walls and doors. */
function blocked(land: Land, { x, z }: Spot, radius: number): string {
  if (land.beyond(x, z) ? !land.hasRoom(x, z, radius) : land.steep(x, z)) return land.beyond(x, z) ? 'There isn’t enough room here' : STEEP;
  if (!land.beyond(x, z) && !land.dry(x, z)) return WET;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const thing of land.thingsOn(Math.floor(x) + dx, Math.floor(z) + dz)) {
    const wide = solidRadius(thing), at = nearestOn(thing, { x, z });
    if (wide > 0 && thingInfo(thing.kind).grid !== 'edge' && Math.hypot(at.x - x, at.z - z) < wide + radius) return `${thingInfo(thing.kind).name} is in the way`;
  }
  return TREE_IN_THE_WAY;
}

/** See Adventure.spotFor(). */
export function spotFor(land: Land, people: Iterable<Spot>, kind: ThingKind, x: number, z: number, form: Form = STRAIGHT, turn = 0, instead?: Thing): Place | null {
  const spot = spotOrWhy(land, people, kind, x, z, form, turn, instead);
  return typeof spot === 'function' ? null : spot;
}
/** The same, with the reason when there is none. */
export function spotOrWhy(land: Land, people: Iterable<Spot>, kind: ThingKind, x: number, z: number, form: Form = STRAIGHT, turn = 0, instead?: Thing): Place | WhyNot {
  const { grid, radius, state } = thingInfo(kind), place = placeOf(kind, x, z, form, turn), tile = tileAt(land.map, place.x, place.z);
  if (tile === undefined || tile === 'water') return () => WET;
  const there = grid && pieceAt(land, grid, place);
  if (there && there !== instead) return () => (there.kind === kind ? NO_SECOND : `${thingInfo(there.kind).name} is in the way`);
  if ((grid === 'floor' || grid === 'roof') && place.form) return turnedWhy(land, place, grid) ?? place;
  if (grid === 'floor' && turnedOver(land, Math.floor(x), Math.floor(z)).length === 2) return () => NO_SECOND;
  // A floor may go under people and walls, but not under trees.
  if (grid === 'floor' || grid === 'roof') return land.standing(Math.floor(x), Math.floor(z)).length ? () => TREE_IN_THE_WAY : land.steep(place.x, place.z) ? () => STEEP : place;
  const solid = typeof radius === 'number' ? radius : radius(state), thing: Thing = { id: 0, kind, x: place.x, z: place.z, state: { turn: place.turn ?? 0, form } };
  if (grid === 'edge') {
    // It may meet other walls, so only the rest counts, all along it.
    if (crosses(land, thing, instead)) return () => WALL_IN_THE_WAY;
    const spots = form ? pathOf(thing, isLarge(form) ? 9 : 5).slice(1, -1) : [-0.4, 0, 0.4].map(far => ({ x: place.x + (place.turn ? 0 : far), z: place.z + (place.turn ? far : 0) }));
    for (const at of spots) if (!land.isFree(at.x, at.z, solid, false)) return () => blocked(land, at, solid);
  } else if (!land.isFree(place.x, place.z, 0.3)) return () => blocked(land, place, 0.3);
  return solid > 0 && touches(people, thing, solid) ? () => SOMEONE_HERE : place;
}
