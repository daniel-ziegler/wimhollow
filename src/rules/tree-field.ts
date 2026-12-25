// For the tree concept art only: an open field with one tree in it, and a small grove of all the designs.
import { chance, CHUNK, noise, type Wild } from './forest';
import type { Scenery, WorldMap } from './map';

export const LONE: Scenery = { id: 7, kind: 'oak', x: 44, z: 68, radius: 0.36, size: 1.08, look: 7 };
export const GROVE = { x: 88, z: 64 };
/** Across and down the screen from the middle of the grove, the design, and the size. */
const STAND: readonly (readonly [number, number, number, number])[] = [
  [-9.6, -5.4, 2, 1.1], [-4.3, -6.4, 4, 0.98], [1.4, -4.6, 6, 1.14], [7.2, -6.6, 1, 1.02], [11.6, -2.6, 2, 0.95],
  [-7, 0.8, 1, 1.12], [6.4, 1.2, 3, 1.06], [-12.6, 3.6, 5, 1.02], [-3.4, 6.6, 3, 0.94], [3.4, 8.2, 5, 1.1], [11.4, 6.4, 4, 1.05], [-9.4, 9.4, 6, 0.96],
];
const trees: Scenery[] = [LONE, ...STAND.map(([across, down, look, size], i): Scenery => ({ id: 100 + i * 7, kind: 'oak', radius: 0.36, size, look,
  x: GROVE.x + across * 0.743 + down * 0.669, z: GROVE.z - across * 0.669 + down * 0.743 }))];

export function treeField(size = 128): WorldMap {
  const inGrove = (x: number, z: number) => Math.hypot(x - GROVE.x, z - GROVE.z) < 19 ? 0.45 : 0;
  const wild: Wild = { path: () => 99, shore: () => 99, woods: inGrove, calm: (x, z) => Math.hypot(x - LONE.x + 2, z - LONE.z + 2) < 7.5 + 3 * noise(x * 0.3, z * 0.3, 3) || noise(x * 0.16, z * 0.16, 4) < 0.6, scenery: (cx, cz) => trees.filter(t => Math.floor(t.x / CHUNK) === cx && Math.floor(t.z / CHUNK) === cz),
    // A little worn earth around each foot, uneven, so that the roots show.
    bare: (x, z) => Math.max(0, ...trees.map(t => 0.98 - Math.hypot(x - t.x - 0.2, z - t.z - 0.2) * (t.look === 7 ? 0.72 : 0.27) + (noise(x * 1.7, z * 1.7, 9) - 0.5) * 0.45 - 0.12 * chance(t.id, 1, 2))) };
  return { size, tiles: Array.from({ length: size * size }, () => 'grass' as const), scenery: trees, spawn: { x: LONE.x + 1.75, z: LONE.z - 0.3 }, wild };
}
