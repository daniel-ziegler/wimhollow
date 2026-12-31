// The ground of the puzzles' clearings: short grass all over, as Becca asked. Elsewhere some patches of cleared ground are worn down to earth.
import { CAVES, risesOn } from '../../../rules/cave';
import type { WorldMap } from '../../../rules/map';

/** Up to where no patch of earth shows, and from where on patches are as everywhere, in tiles from the middle of the puzzle. */
const GRASS = 13, AS_EVER = 16;
const known = new WeakMap<WorldMap, readonly (readonly [x: number, z: number])[]>();
function puzzlesOf(map: WorldMap) {
  let all = known.get(map);
  if (!all) known.set(map, all = risesOn(map) ? [...Object.values(map.places?.gardens ?? {}), ...Object.values(map.places?.cairns ?? {}), ...CAVES.flatMap(({ x, z }) => (x === undefined || z === undefined ? [] : [[x, z] as const]))].map(([x, z]) => [x, z] as const) : []);
  return all;
}

/** How far the ground is worn to earth here, from 0 to 1, given how far it would be without a puzzle there. */
export function wornByPuzzles(map: WorldMap, x: number, z: number, worn: number): number {
  if (worn <= 0) return worn;
  let near = AS_EVER;
  for (const [a, b] of puzzlesOf(map)) near = Math.min(near, Math.hypot(x - a, z - b));
  return worn * Math.max(0, (near - GRASS) / (AS_EVER - GRASS));
}
