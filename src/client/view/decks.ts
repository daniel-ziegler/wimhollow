// How high what people built carries whoever stands on it: raised floors and stairs. The rules say how high (rules/house.ts), and the ground of the picture asks here.
import { DECK, highAt, lifts } from '../../rules/house';
import type { Land } from '../../rules/land';
import { turnedOver } from '../../rules/spots';
import type { Thing } from '../../rules/things';

let land: Land | null = null;
export const standOn = (on: Land) => { land = on; };
export const builtAt = (x: number, z: number) => (land && land.raises > 0 ? highAt(land, x, z) : 0);
/** How far above the ground a piece begins: a wall on the edge of a raised floor stands on it, and a raised floor has its boards up there. */
export function baseOf({ kind, x, z, state }: Pick<Thing, 'kind' | 'x' | 'z' | 'state'>): number {
  if (kind === 'stairs') return 0;
  if (kind === 'floor') return state.up === true ? DECK : 0;
  if (!land || !land.raises) return 0;
  const on = land, up = (px: number, pz: number) => { const tx = Math.floor(px), tz = Math.floor(pz); return [...on.thingsOn(tx, tz), ...turnedOver(on, tx, tz)].some(t => t.kind === 'floor' && lifts(t)); };
  return [[0.1, 0.1], [-0.1, 0.1], [0.1, -0.1], [-0.1, -0.1]].some(([dx, dz]) => up(x + dx!, z + dz!)) ? DECK : 0;
}
