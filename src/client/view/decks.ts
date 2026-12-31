// How high what people built carries whoever stands on it: raised floors, stairs and upper stories. The rules say how high (rules/house.ts), and the ground of the picture asks here.
import { STORY, storyOf } from '../../rules/flights';
import { DECK, deckHigh, highAt, lifts } from '../../rules/house';
import type { Land } from '../../rules/land';
import { turnedOver } from '../../rules/spots';
import type { Thing } from '../../rules/things';

let land: Land | null = null;
/** Where you stand, and on which story. */
let you: { x: number; z: number; story: number } = { x: 0, z: 0, story: 0 };
export const standOn = (on: Land) => { land = on; };
export const youAre = (at: { x: number; z: number; story?: number }) => { you = { x: at.x, z: at.z, story: at.story ?? 0 }; };
/** Whoever draws something at your own feet need not say on which story: right where you are it is yours, and anywhere else the ground. */
const HERE = 0.35;
export const builtAt = (x: number, z: number, story = you.story && Math.hypot(x - you.x, z - you.z) < HERE ? you.story : 0) => (land && (story || land.raises > 0 || land.flights.size) ? highAt(land, x, z, story) : 0);
/** How high the floor of a story is, or a raised floor on the ground. Unlike builtAt() it leaves out the stairs. */
export const floorHigh = (x: number, z: number, story: number) => (story ? story * STORY : land && land.raises > 0 ? deckHigh(land, x, z) : 0);
/** How far above the ground a piece begins: a wall on the edge of a raised floor stands on it, and a raised floor has its boards up there. */
export function baseOf(thing: Pick<Thing, 'kind' | 'x' | 'z' | 'state'>): number {
  const { kind, x, z, state } = thing, story = storyOf(thing);
  if (story) return story * STORY;
  if (kind === 'stairs') return 0;
  if (kind === 'floor') return state.up === true ? DECK : 0;
  if (!land || !land.raises) return 0;
  const on = land, up = (px: number, pz: number) => { const tx = Math.floor(px), tz = Math.floor(pz); return [...on.thingsOn(tx, tz), ...turnedOver(on, tx, tz)].some(t => t.kind === 'floor' && lifts(t)); };
  return [[0.1, 0.1], [-0.1, 0.1], [0.1, -0.1], [-0.1, -0.1]].some(([dx, dz]) => up(x + dx!, z + dz!)) ? DECK : 0;
}
