// Where a thing may stand. The server decides with this, and the browser uses it to show what will be allowed.
import { PLAYER_RADIUS } from './config';
import { Cuts, enclosed } from './enclosed';
import type { Land } from './land';
import { tileAt } from './map';
import { exitsOf, isFlight, isOn, spotsOn, storyOf, TOP_STORY } from './flights';
import { nearestOn, solidRadius, thingInfo, type Thing, type ThingKind } from './things';
import { DIAGONAL, formOf, isLarge, meets, pathOf, STRAIGHT, tilesThrough, TURNS, type Form } from './wall-forms';

export interface Spot { x: number; z: number }
/** In tiles. Anything bigger counts as open ground. */
const LARGEST_ROOM = 900;
/** On which story someone is. */
const levelOf = (person: Spot) => Number((person as { story?: number }).story) || 0;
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
  // Stairs lie around the middle of a tile either way.
  if (kind === 'stairs') return { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5, turn: turn % 4, ...(form && { form: DIAGONAL }) };
  if ((grid === 'floor' || grid === 'roof') && form) return { x: Math.round(x), z: Math.round(z), turn: kind === 'roof' ? turn % 2 : 0, form: DIAGONAL };
  if (kind === 'roof') return { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5, turn: turn % 2 };
  return grid === 'edge' ? edgeAt(x, z) : grid ? { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 } : { x, z };
};

/** Whether anyone is in the way of a thing this thick. */
export function touches(people: Iterable<Spot>, thing: Thing, radius: number): boolean {
  for (const p of people) { if (levelOf(p) !== storyOf(thing)) continue; const at = nearestOn(thing, p); if (Math.hypot(p.x - at.x, p.z - at.z) < radius + PLAYER_RADIUS) return true; }
  return false;
}

/** The floor on this tile, or the wall or door on this edge. */
export const pieceAt = (land: Land, grid: 'floor' | 'edge' | 'roof', { x, z }: Spot): Thing | undefined =>
  land.thingsOn(Math.floor(x), Math.floor(z)).find(t => thingInfo(t.kind).grid === grid && t.x === x && t.z === z && !isFlight(t));

/** Whether a floor is turned by 45 degrees. */
export const isTurned = (floor: Pick<Thing, 'state'>) => formOf(floor.state) === DIAGONAL;
/** Whether a floor lies under a spot. */
export const covers = (floor: Pick<Thing, 'x' | 'z' | 'state'>, { x, z }: Spot) => (isTurned(floor) ? Math.abs(x - floor.x) + Math.abs(z - floor.z) <= 1 : Math.floor(floor.x) === Math.floor(x) && Math.floor(floor.z) === Math.floor(z));
/** The turned floors that cover half of a tile. There is room for two, at corners across from each other. */
export const turnedOver = (land: Land, tx: number, tz: number): Thing[] =>
  [[0, 0], [1, 0], [0, 1], [1, 1]].flatMap(([dx, dz]) => { const floor = pieceAt(land, 'floor', { x: tx + dx!, z: tz + dz! }); return floor ? [floor] : []; });
/** The floor under a spot. A turned one lies on top, and of two the one that was there first. */
export const floorAt = (land: Land, at: Spot): Thing | undefined => {
  const x = Math.floor(at.x), z = Math.floor(at.z);
  return turnedOver(land, x, z).filter(f => covers(f, at)).sort((a, b) => a.id - b.id)[0] ?? pieceAt(land, 'floor', { x: x + 0.5, z: z + 0.5 });
};
/** The turn of a diagonal wall that stands on the side of a turned floor in this tile, or null without one. */
export function sideIn(land: Land, tx: number, tz: number): 0 | 1 | null {
  const floor = turnedOver(land, tx, tz)[0];
  return floor ? ((floor.x - tx + floor.z - tz) % 2 ? 1 : 0) : null;
}
/** Why a turned floor can't lie around this corner, or null. */
function turnedWhy(land: Land, { x, z }: Spot, grid: 'floor' | 'roof'): WhyNot | null {
  for (const dx of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) {
    const at = { x: x + dx, z: z + dz }, tile = tileAt(land.map, at.x, at.z);
    if (tile === undefined || tile === 'water') return () => WET;
    if (land.steep(at.x, at.z)) return () => STEEP;
    if (land.standing(Math.floor(at.x), Math.floor(at.z)).some(s => Math.abs(s.x - x) + Math.abs(s.z - z) < 1.1)) return () => TREE_IN_THE_WAY;
  }
  // Each of those four lies over a quarter of it. A floor fills what is left between them, see shownOf() in floor-parts.ts.
  const others = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => pieceAt(land, grid, { x: x + dx!, z: z + dz! })).length;
  return others > (grid === 'floor' ? 3 : 0) ? () => (grid === 'floor' ? OVER_TURNED : 'It would lie over another turned roof') : null;
}
/** Whether an upper story carries a floor here, whatever lies beside it: over the story below, and not where stairs come up. */
export const holdsTurned = (land: Land, tile: Pick<Thing, 'x' | 'z' | 'state'>): boolean => isHeld(land.on(land.level - 1), tile) && !isOverStairs(land, tile);

/** Spots just outside the four sides of a floor or roof tile. */
export const around = (tile: Pick<Thing, 'x' | 'z' | 'state'>, far: number): Spot[] => {
  const h = isTurned(tile) ? Math.SQRT1_2 : 0.5, c = isTurned(tile) ? Math.SQRT1_2 : 1, s = isTurned(tile) ? Math.SQRT1_2 : 0, out = h + far;
  return [[out, 0], [-out, 0], [0, out], [0, -out]].map(([a, b]) => ({ x: tile.x + a! * c + b! * s, z: tile.z - a! * s + b! * c }));
};
/** Spots all over a floor or roof tile. */
export const inside = (tile: Pick<Thing, 'x' | 'z' | 'state'>): Spot[] => [{ x: tile.x, z: tile.z }, ...around(tile, -0.12), ...around(tile, -0.3)];
/** The stairs that go through a spot of this story: those that begin on it, and those that come up to it. */
export const stairsAt = (land: Land, at: Spot, spare = 0): Thing | undefined => { for (const t of land.flights) if ((storyOf(t) === land.level || storyOf(t) === land.level - 1) && isOn(t, at, spare)) return t; return undefined; };
/**
 * Whether stairs from the story below need all of this tile. Slanting ones can lie half a tile off from turned floors. They take only some quarters of such a floor then,
 * and the rest of it is there, right up to the stairs (shownOf in floor-parts.ts leaves those quarters out).
 */
function isOverStairs(land: Land, tile: Pick<Thing, 'x' | 'z' | 'state'>): boolean {
  const over = inside(tile).flatMap(at => { const stairs = stairsAt(land, at); return stairs && storyOf(stairs) < land.level ? [stairs] : []; });
  return over.length > 0 && (!isTurned(tile) || over.some(stairs => !formOf(stairs.state)) || [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([dx, dz]) => over.some(stairs => isOn(stairs, { x: tile.x + dx!, z: tile.z + dz! }))));
}
/** Whether a wall of this story stands on the way from one spot to another. */
function isParted(land: Land, from: Spot, to: Spot): boolean {
  const far = Math.hypot(to.x - from.x, to.z - from.z), dx = (to.x - from.x) / far, dz = (to.z - from.z) / far;
  for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++) for (const wall of land.thingsOn(Math.floor(from.x) + ox, Math.floor(from.z) + oz)) if (thingInfo(wall.kind).grid === 'edge') { const at = meets(wall, from, dx, dz); if (at !== null && at <= far) return true; }
  return false;
}
/**
 * Why a floor can't be on an upper story, or null. It goes on from the landing of stairs or from a floor beside it, and never past a wall of the story below,
 * so it stays in the house. It can also begin at such a wall, on the side where the story below has a floor.
 */
function carriedWhy(land: Land, tile: Pick<Thing, 'x' | 'z' | 'state'>): WhyNot | null {
  const below = land.on(land.level - 1), out = around(tile, 0.15), within = around(tile, -0.1);
  let outside = false;
  if (!isHeld(below, tile)) return () => 'There’s no room below it. Lay a floor there first';
  for (const [i, at] of out.entries()) if (floorAt(land, at)) { if (!isParted(below, at, within[i]!)) return null; outside = true; }
  for (const t of land.flights) if (storyOf(t) === land.level - 1) { const from = exitsOf(t, -0.1); for (const [i, at] of exitsOf(t, 0.15).entries()) if (covers(tile, at)) { if (!isParted(below, from[i]!, at)) return null; outside = true; } }
  return floorAt(below, tile) && isOnWall(below, tile) ? null : () => (outside ? 'This is outside the walls below' : 'A floor up here begins at the stairs or another floor');
}
/** Whether a floor over this tile would lie over the story below and not hang in the air: over a floor of it, or over a room that its walls close in. */
function isHeld(below: Land, tile: Pick<Thing, 'x' | 'z' | 'state'>, but?: Thing): boolean {
  const on = (at: Spot) => { const floor = floorAt(below, at); return (floor !== undefined && floor !== but) || below.cutOn(Math.floor(at.x), Math.floor(at.z)) !== undefined; };
  // What is past a wall of it isn't drawn.
  if (on(tile) && around(tile, -0.1).every(at => on(at) || isParted(below, tile, at))) return true;
  const walls = [...below.things.values()].filter(t => storyOf(t) === below.level && thingInfo(t.kind).grid === 'edge');
  return walls.length > 2 && enclosed(tile, new Cuts(walls.filter(t => formOf(t.state))), LARGEST_ROOM, (x, z) => pieceAt(below, 'edge', { x, z }) !== undefined, () => true) !== null;
}
/** Whether a tile reaches a wall of this story. */
function isOnWall(below: Land, tile: Pick<Thing, 'x' | 'z' | 'state'>): boolean {
  const holds = [...inside(tile), ...around(tile, 0.02)];
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const wall of below.thingsOn(Math.floor(tile.x) + dx, Math.floor(tile.z) + dz)) if (thingInfo(wall.kind).grid === 'edge' && holds.some(at => { const on = nearestOn(wall, at); return Math.hypot(on.x - at.x, on.z - at.z) < 0.16; })) return true;
  return false;
}
/** Why a floor or roof can't be on this story, or null. */
function storyWhy(land: Land, kind: ThingKind, tile: Pick<Thing, 'x' | 'z' | 'state'>): WhyNot | null {
  const all = inside(tile);
  if (kind === 'floor') {
    if (!land.level) return null;
    if (isOverStairs(land, tile)) return () => 'The stairs come up here';
    return carriedWhy(land, tile);
  }
  // Those that come up to this story have room under its roof.
  if (all.some(at => { const stairs = stairsAt(land, at); return stairs && storyOf(stairs) === land.level; })) return () => 'The stairs need this place';
  if (all.some(at => floorAt(land.on(land.level + 1), at))) return () => 'There’s a floor up there';
  return !land.level || [...all, ...around(tile, 0.3)].some(at => floorAt(land, at)) ? null : () => 'There’s no floor under it';
}
/** The roof that has to go for a floor over it, or for stairs up through it. It goes back in the bag. */
export function roofsFor(land: Land, piece: Pick<Thing, 'kind' | 'x' | 'z' | 'state'>): Thing[] {
  const under = piece.kind === 'stairs' ? land : piece.kind === 'floor' && land.level ? land.on(land.level - 1) : null, all = piece.kind === 'stairs' ? spotsOn(piece) : inside(piece), found = new Set<Thing>();
  if (under) for (const at of all) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) for (const t of under.thingsOn(Math.floor(at.x) + dx, Math.floor(at.z) + dz)) if (t.kind === 'roof' && covers(t, at)) found.add(t);
  return [...found];
}
/** The same stairs in another style. */
export const flightAt = (land: Land, { x, z }: Spot): Thing | undefined => { for (const t of land.flights) if (storyOf(t) === land.level && t.x === x && t.z === z) return t; return undefined; };
/** Why stairs can't go somewhere, or null. */
function stairsWhy(land: Land, people: Iterable<Spot>, stairs: Thing): WhyNot | null {
  if (land.level >= TOP_STORY) return () => 'This is as high as it goes';
  const all = spotsOn(stairs), up = land.on(land.level + 1);
  for (const at of all) {
    const tile = tileAt(land.map, at.x, at.z);
    if (land.level ? !floorAt(land, at) : tile === undefined || tile === 'water') return () => (land.level ? 'Stairs need floor all under them' : WET);
    if (land.steep(at.x, at.z)) return () => STEEP;
    if (stairsAt(land, at)) return () => 'Other stairs are in the way';
    if (floorAt(up, at)) return () => 'The floor above is in the way';
    if (land.standing(Math.floor(at.x), Math.floor(at.z)).some(s => Math.hypot(s.x - at.x, s.z - at.z) < Math.max(0.3, s.radius))) return () => TREE_IN_THE_WAY;
    const low = floorAt(land, at);
    if (low?.state.up === true) return () => 'A raised floor is in the way';
    if (!land.isFree(at.x, at.z, 0.05, false)) return () => blocked(land, at, 0.05);
  }
  for (const on of [land, up]) for (const at of all) for (const wall of on.thingsOn(Math.floor(at.x), Math.floor(at.z))) if (thingInfo(wall.kind).grid === 'edge' && pathOf(wall, 9).some(p => isOn(stairs, p, -0.1))) return () => WALL_IN_THE_WAY;
  for (const p of people) if (levelOf(p) === land.level && isOn(stairs, p, 0.1)) return () => SOMEONE_HERE;
  return null;
}
/** Why something can't be taken back right now, or null: what is upstairs needs its floor, and whoever is there the stairs. */
export function whyStay(land: Land, people: Iterable<Spot>, thing: Thing): WhyNot | null {
  const story = storyOf(thing);
  if (isFlight(thing)) { for (const p of people) if ((levelOf(p) === story && isOn(thing, p)) || (levelOf(p) > story && Math.hypot(p.x - thing.x, p.z - thing.z) < 15)) return () => 'Someone is still up there'; return null; }
  if (thing.kind === 'floor' && story < TOP_STORY && floorAt(land.on(story + 1), thing) && !isHeld(land.on(story), thing, thing)) return () => 'The floor above it would hang in the air';
  if (thing.kind !== 'floor' || !story) return null;
  for (const p of people) if (levelOf(p) === story && covers(thing, p)) return () => SOMEONE_HERE;
  const on = land.on(story);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const t of on.thingsOn(Math.floor(thing.x) + dx, Math.floor(thing.z) + dz)) if (!thingInfo(t.kind).grid && covers(thing, t)) return () => 'Something stands on it';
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
export const TREE_IN_THE_WAY = 'A tree, bush or rock is in the way', SOMEONE_HERE = 'Someone is standing here', NO_SECOND = 'There’s one here already', OVER_TURNED = 'It would lie over another turned floor';
const NO_FLOOR = 'There’s no floor here', WET = 'Too close to the water', STEEP = 'It’s too steep here', WALL_IN_THE_WAY = 'Another wall is in the way';
/** What makes `isFree` say no, without walls and doors. */
function blocked(land: Land, { x, z }: Spot, radius: number): string {
  if (land.level && ![[0.1, 0.1], [-0.1, 0.1], [0.1, -0.1], [-0.1, -0.1]].some(([dx, dz]) => floorAt(land, { x: x + dx!, z: z + dz! }))) return NO_FLOOR;
  if (land.beyond(x, z) ? !land.hasRoom(x, z, radius) : land.steep(x, z)) return land.beyond(x, z) ? 'There isn’t enough room here' : STEEP;
  if (!land.level && !land.beyond(x, z) && !land.dry(x, z)) return WET;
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
  if (kind === 'stairs') { const there = flightAt(land, place); if (there && there !== instead) return () => NO_SECOND; return stairsWhy(land, people, { id: 0, kind, x: place.x, z: place.z, state: { turn: place.turn ?? 0, form: place.form ?? STRAIGHT, tall: true } }) ?? place; }
  const there = grid && pieceAt(land, grid, place);
  if (there && there !== instead) return () => (there.kind === kind ? NO_SECOND : `${thingInfo(there.kind).name} is in the way`);
  if (grid === 'floor' || grid === 'roof') { const why = storyWhy(land, kind, { x: place.x, z: place.z, state: { form: place.form ?? STRAIGHT } }); if (why) return why; }
  if ((grid === 'floor' || grid === 'roof') && place.form) return turnedWhy(land, place, grid) ?? place;
  if (grid === 'floor' && turnedOver(land, Math.floor(x), Math.floor(z)).length === 2) return () => NO_SECOND;
  // A floor may go under people and walls, but not under trees.
  if (grid === 'floor' || grid === 'roof') return land.standing(Math.floor(x), Math.floor(z)).length ? () => TREE_IN_THE_WAY : land.steep(place.x, place.z) ? () => STEEP : place;
  const solid = typeof radius === 'number' ? radius : radius(state), thing: Thing = { id: 0, kind, x: place.x, z: place.z, state: { turn: place.turn ?? 0, form, story: land.level } };
  if (grid === 'edge') {
    // It may meet other walls, so only the rest counts, all along it.
    if (crosses(land, thing, instead)) return () => WALL_IN_THE_WAY;
    const spots = form ? pathOf(thing, isLarge(form) ? 9 : 5).slice(1, -1) : [-0.4, 0, 0.4].map(far => ({ x: place.x + (place.turn ? 0 : far), z: place.z + (place.turn ? far : 0) }));
    if (spots.some(at => stairsAt(land, at, -0.1))) return () => 'The stairs are in the way';
    // Upstairs it can stand right on a wall, also before there is a floor.
    const wall = land.level ? pieceAt(land.on(land.level - 1), 'edge', place) : undefined, carried = wall !== undefined && formOf(wall.state) === form && (!form || Number(wall.state.turn) === place.turn);
    for (const at of spots) if (!land.isFree(at.x, at.z, solid, false) && !(carried && blocked(land, at, solid) === NO_FLOOR)) return () => blocked(land, at, solid);
  } else if (stairsAt(land, place)) return () => 'The stairs are in the way';
  else if (!land.isFree(place.x, place.z, 0.3)) return () => blocked(land, place, 0.3);
  return solid > 0 && touches(people, thing, solid) ? () => SOMEONE_HERE : place;
}
