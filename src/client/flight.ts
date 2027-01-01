// The flight of what a patch throws: one straight line at one speed, from its first moment to its last. Nothing in here can wait, bend or get faster.
export interface Spot { x: number; y: number; z: number }
/** way: where it flies, as an angle. aims: how far it is to where it was aimed, in tiles. */
export interface Flight { readonly from: Spot; readonly y: number; readonly way: number; readonly aims: number; readonly speed: number; readonly at: number }
/** Nearer than this, where it was aimed says nothing about the way. */
const CLOSE = 0.5;

export function flight(from: Spot, to: Spot, way: number, speed: number, at: number): Flight {
  const x = to.x - from.x, z = to.z - from.z, long = Math.hypot(x, z), own = long > CLOSE && x * Math.sin(way) + z * Math.cos(way) > 0;
  return { from, y: to.y, way: own ? Math.atan2(x, z) : way, aims: long, speed, at };
}
/** How far it has come, in tiles. */
export const goneIn = (f: Flight, now: number): number => Math.max(0, now - f.at) * f.speed / 1000;
export const spotOf = (f: Flight, gone: number): Spot => ({ x: f.from.x + Math.sin(f.way) * gone, y: f.from.y + (f.y - f.from.y) * Math.min(1, gone / Math.max(1, f.aims)), z: f.from.z + Math.cos(f.way) * gone });
/** How far along its way this lies, never behind where it began. */
export const upTo = (f: Flight, to: { x: number; z: number }): number => Math.max(0, (to.x - f.from.x) * Math.sin(f.way) + (to.z - f.from.z) * Math.cos(f.way));
