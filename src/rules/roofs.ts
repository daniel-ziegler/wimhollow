// The shape of a roof. People lay it tile by tile, and it rises from its edges by itself: how high it is at a point follows from how far that is from the nearest tile without roof. So a house gets a roof with four slopes, whatever its size.
import type { Thing } from './things';

/** How far it looks for the edge, in tiles. Larger roofs are flat in their middle. */
const FAR = 5;
const key = (x: number, z: number) => x * 100_003 + z;
export type Roofs = ReadonlySet<number>;
export const roofsOf = (roofs: Iterable<Pick<Thing, 'x' | 'z'>>): Set<number> => { const all = new Set<number>(); for (const { x, z } of roofs) all.add(key(Math.floor(x), Math.floor(z))); return all; };
export const hasRoof = (roofs: Roofs, x: number, z: number) => roofs.has(key(Math.floor(x), Math.floor(z)));
/** The nine points of a tile where its height is known: rows along z, each along x. */
const HALVES = [0, 0.5, 1] as const;
/** How far each of those points is from the edge, in halves of a tile, as a word. Tiles with the same word look the same. */
export function roofWord(roofs: Roofs, x: number, z: number): string {
  const tx = Math.floor(x), tz = Math.floor(z), away = [0, 0, 0, 0, 0, 0, 0, 0, 0].fill(FAR);
  for (let dz = -FAR; dz <= FAR; dz++) for (let dx = -FAR; dx <= FAR; dx++) {
    if (roofs.has(key(tx + dx, tz + dz))) continue;
    for (let i = 0; i < 9; i++) { const px = HALVES[i % 3]!, pz = HALVES[Math.floor(i / 3)]!, far = Math.max(dx - px, px - dx - 1, dz - pz, pz - dz - 1, 0); if (far < away[i]!) away[i] = far; }
  }
  return away.map(far => (far * 2).toString(16)).join('');
}
/** All tiles of the roof that covers a spot, or null under open sky. */
export function roofOver(roofs: Roofs, x: number, z: number): Set<number> | null {
  if (!hasRoof(roofs, x, z)) return null;
  const found = new Set<number>([key(Math.floor(x), Math.floor(z))]), todo = [[Math.floor(x), Math.floor(z)] as const];
  for (let at = todo.pop(); at; at = todo.pop()) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const k = key(at[0] + dx, at[1] + dz); if (roofs.has(k) && !found.has(k)) { found.add(k); todo.push([at[0] + dx, at[1] + dz]); } }
  return found;
}
