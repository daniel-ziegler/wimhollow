// How a hit throws an enemy that has `thrown` in its Kind: from where whoever hit it saw it, the way they struck, and always just as far.
// The browser of whoever hits works out the same throw at the very moment that the blow lands, and doesn't wait for the server. So both sides use this file.
import type { Land } from '../../land';

type Spot = { readonly x: number; readonly z: number };
/** tiles: how far. ms: how long it takes. flies: it flies off, and whoever it meets is stunned with it. */
export interface Throw { readonly tiles: number; readonly ms: number; readonly flies: boolean }
/** A throw on its way. at: when it began. by, saw: whose blow it was, and which moment they saw then. short: something solid ended it sooner. met: whom it flew into. */
export interface Thrown extends Throw { readonly from: Spot; readonly to: Spot; readonly at: number; readonly by: number; readonly saw: number; readonly short: boolean; readonly met: Set<number>; /** Through the air and at an even speed, over everyone's head: see features/greatsword.ts. */ readonly aloft?: true }

/** How much of the way is behind it, after this part of the time: fast at first, and then slower and slower. */
export const wayOf = (part: number) => { const left = 1 - Math.max(0, Math.min(1, part)); return 1 - left * left; };
export const alongThrow = (from: Spot, to: Spot, part: number): Spot => { const q = wayOf(part); return { x: from.x + (to.x - from.x) * q, z: from.z + (to.z - from.z) * q }; };

const STRIDE = 0.1;
/** Where it ends: straight on, and right in front of the first tree, wall or water. */
export function endOf(land: Pick<Land, 'isFree'>, from: Spot, dir: number, tiles: number): Spot & { short: boolean } {
  const dx = Math.sin(dir), dz = Math.cos(dir);
  let far = 0;
  while (far < tiles) {
    const next = Math.min(tiles, far + STRIDE);
    if (!land.isFree(from.x + dx * next, from.z + dz * next)) break;
    far = next;
  }
  return { x: from.x + dx * far, z: from.z + dz * far, short: far < tiles };
}
