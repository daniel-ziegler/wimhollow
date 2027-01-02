// Upper stories of a home, and the stairs up to them. A flight of stairs is one piece, three tiles long and as high as the walls. Whoever goes up it is on the next story, where floors, walls, roofs and furniture go on.
// Everything that stands upstairs says on which story it is (`story` in its state). Without that it is on the ground. `Land.on(story)` is the land as someone on that story knows it.
import type { Thing } from './things';
import { formOf } from './wall-forms';

interface Spot { x: number; z: number }
type Flight = Pick<Thing, 'x' | 'z' | 'state'>;
/** How high one story is, in tiles: a wall, and the floor over it. */
export const STORY = 2.24;
/** The highest story there can be, from 0 on the ground. */
export const TOP_STORY = 3;
/** How thick the sides of the stairs are, which nobody walks through. */
export const RAIL = 0.08;
/** How long the landing at their upper end is. It is as high as the floor up there, and people leave it at its end and on both sides, so stairs can end at a wall. */
export const LANDING = 0.8;
/** Over this far from the upper end someone is upstairs, and this far down they are downstairs again. */
const UP = LANDING, DOWN = LANDING + 0.1;
export const storyOf = ({ state }: Pick<Thing, 'state'>): number => Number(state.story) || 0;
/** The large stairs. Older ones are one tile long and lead up to a raised floor (house.ts). */
export const isFlight = ({ kind, state }: Pick<Thing, 'kind' | 'state'>): boolean => kind === 'stairs' && state.tall === true;
export const sizeOf = ({ state }: Pick<Thing, 'state'>) => (formOf(state) ? { long: 2 * Math.SQRT2, wide: Math.SQRT2 } : { long: 3, wide: 1 });
/** Which way they go up, in radians, turned as shapes are drawn: 0 is toward -z. */
const wayOf = ({ state }: Pick<Thing, 'state'>) => (Number(state.turn) || 0) * Math.PI / 2 + (formOf(state) ? Math.PI / 4 : 0);
/** A spot in their own measures: u goes up from their lower end, v across from their middle. */
export function onFlight(stairs: Flight, { x, z }: Spot): { u: number; v: number } {
  const way = wayOf(stairs), s = Math.sin(way), c = Math.cos(way), dx = x - stairs.x, dz = z - stairs.z;
  return { u: -dx * s - dz * c + sizeOf(stairs).long / 2, v: dx * c - dz * s };
}
/** And back. */
export function offFlight(stairs: Flight, u: number, v: number): Spot {
  const way = wayOf(stairs), s = Math.sin(way), c = Math.cos(way), along = u - sizeOf(stairs).long / 2;
  return { x: stairs.x - along * s + v * c, z: stairs.z - along * c - v * s };
}
/** Whether a spot is on them. spare: less than 0 leaves out their edge. */
export function isOn(stairs: Flight, at: Spot, spare = 0): boolean {
  const { u, v } = onFlight(stairs, at), { long, wide } = sizeOf(stairs);
  return u > -spare && u < long + spare && Math.abs(v) < wide / 2 + spare;
}
/** How far up a spot on them is, from 0 to 1. */
export const riseAt = (stairs: Flight, at: Spot) => Math.max(0, Math.min(1, onFlight(stairs, at).u / (sizeOf(stairs).long - LANDING)));
/** The spots just beside their landing, where a floor can begin: at its end, and on both sides. far: how far from its edge. */
export function exitsOf(stairs: Flight, far: number): Spot[] {
  const { long, wide } = sizeOf(stairs);
  return [offFlight(stairs, long + far, 0), ...[-1, 1].map(s => offFlight(stairs, long - LANDING / 2, s * (wide / 2 + far)))];
}
/** The nearest point of what stops people: both sides, and the upper end for whoever is below. With `open` in the state, for whoever is upstairs, the landing has neither, and the lower end stops them, so that nobody walks into the opening. */
export function nearestOnFlight(stairs: Flight, to: Spot): Spot {
  const { u, v } = onFlight(stairs, to), { long, wide } = sizeOf(stairs), half = wide / 2, on = Math.max(0, Math.min(stairs.state.open === true ? long - LANDING : long, u)), side = v < 0 ? -half : half, across = Math.max(-half, Math.min(half, v));
  if (stairs.state.open === true && Math.hypot(u, v - across) < Math.hypot(u - on, v - side)) return offFlight(stairs, 0, across);
  return stairs.state.open !== true && Math.hypot(u - long, v - across) < Math.hypot(u - on, v - side) ? offFlight(stairs, long, across) : offFlight(stairs, on, side);
}
/** The story of someone here who was on `story`. */
export function storyHere(flights: Iterable<Thing>, at: Spot, story: number): number {
  for (const stairs of flights) {
    const low = storyOf(stairs);
    if ((low !== story && low + 1 !== story) || !isOn(stairs, at)) continue;
    const left = sizeOf(stairs).long - onFlight(stairs, at).u;
    return left < UP ? low + 1 : left > DOWN ? low : story;
  }
  return story;
}
/** Spots all over them, a little in from their edge. */
export function spotsOn(stairs: Flight): Spot[] {
  const { long, wide } = sizeOf(stairs), all: Spot[] = [];
  for (let u = 0.12; u < long; u += (long - 0.24) / 6 - 1e-9) for (const v of [-1, 0, 1]) all.push(offFlight(stairs, u, v * (wide / 2 - 0.12)));
  return all;
}
/** The tiles that they are found by. */
export const tilesUnder = (stairs: Flight): Spot[] => { const tiles = new Map<string, Spot>(); for (const { x, z } of spotsOn(stairs)) { const at = { x: Math.floor(x), z: Math.floor(z) }; tiles.set(`${at.x},${at.z}`, at); } return [...tiles.values()]; };
