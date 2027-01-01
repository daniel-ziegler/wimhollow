// Where the moon shows in the water at night. The build asks this too (land-maps.ts), so nothing here may need a browser.
import type { WorldMap } from '../../../rules/map';

const LEAST_DEPTH = 1.1, APART = 9; // tiles from the shore, and between two moons
/** Where the moon shows in the water: in the middle of each pool that is big enough. */
export function moonsIn({ size, wild }: WorldMap, shore = wild!.shore): { x: number; z: number; size: number }[] {
  const deep: { x: number; z: number; far: number }[] = [], found: { x: number; z: number; size: number }[] = [];
  for (let z = 0.5; z < size; z++) for (let x = 0.5; x < size; x++) { const far = -shore(x, z); if (far > LEAST_DEPTH) deep.push({ x, z, far }); }
  // By squares as wide as the moons are apart, so that each place only asks those around it. Land in a wide sea has hundreds of moons, and asking all of them took ten seconds.
  const across = Math.ceil(size / APART) + 2, squares: { x: number; z: number }[][] = [];
  for (const { x, z, far } of deep.sort((a, b) => b.far - a.far)) {
    const at = (Math.floor(z / APART) + 1) * across + Math.floor(x / APART) + 1;
    let free = true;
    for (let dz = -across; dz <= across && free; dz += across) for (let dx = -1; dx <= 1 && free; dx++) free = squares[at + dz + dx]?.every(m => Math.hypot(m.x - x, m.z - z) > APART) ?? true;
    if (!free) continue;
    const moon = { x, z, size: Math.min(0.62, far * 0.32) };
    found.push(moon); (squares[at] ??= []).push(moon);
  }
  return found;
}
