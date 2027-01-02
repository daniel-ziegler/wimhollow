// Where the land is rocky by itself: large rocks that stand together, steps down in the land, and cliffs above the sea. Ore gathers there (mining-spots.ts), and small boulders stay there (boulders.ts), so that people learn to read the land.
import type { Land } from '../land';
import type { Scenery, WorldMap } from '../map';
import { GREATS } from '../solid-rocks';
import type { Spot } from './gathering-spots';

/** How far a rock reaches from its middle, in tiles. */
export const wideOf = ({ shape, size }: Scenery) => (shape === undefined ? 0.72 : GREATS[shape]!.wide) * size;
/** From this on it counts as a large one, and as rocky ground. */
const LARGE = 1.1;
export const ROCKY = 1, FACE = 2;
/** How far around a spot counts, in tiles: large rocks, steps, and the edge of a cliff. */
const AROUND = 9, BY_STEP = 7, BY_CLIFF = 9, CELL = 12;

/** Large rocks (weight 1, or more for huge ones) and points along every step, by squares of CELL tiles. */
type Marks = Map<number, { x: number; z: number; counts: number; step: boolean }[]>;
const known = new WeakMap<WorldMap, Marks>(), cell = (a: number, b: number) => (b + 500) * 10_000 + a + 500;
function marksOf(map: WorldMap): Marks {
  let marks = known.get(map);
  if (marks) return marks;
  known.set(map, marks = new Map());
  const put = (x: number, z: number, counts: number, step: boolean) => { const key = cell(Math.floor(x / CELL), Math.floor(z / CELL)), all = marks!.get(key); if (all) all.push({ x, z, counts, step }); else marks!.set(key, [{ x, z, counts, step }]); };
  for (const s of map.scenery) if ((s.kind === 'rock' || s.kind === 'boulder') && wideOf(s) > LARGE) put(s.x, s.z, Math.min(2, wideOf(s) / 1.5), false);
  for (const { rim, bank } of map.wild?.drops ?? []) for (const [x, z] of rim) put(x, z, bank ? 1 : FACE, true);
  return marks;
}
/** How rocky the land is around a spot, from 0. It goes by the land as it was made, so it is the same whatever people take away. */
export function rockyAt({ map }: Pick<Land, 'map'>, { x, z }: Spot): number {
  const marks = marksOf(map), a = Math.floor(x / CELL), b = Math.floor(z / CELL), coast = map.wild?.coast;
  let rocks = 0, step = 0;
  for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (const m of marks.get(cell(a + i, b + k)) ?? []) {
    const away = Math.hypot(m.x - x, m.z - z);
    if (m.step) { if (away < BY_STEP) step = Math.max(step, m.counts); } else if (away < AROUND) rocks += m.counts;
  }
  const cliff = coast && coast.land(x, z) < BY_CLIFF && coast.sand(x, z) <= 0 && coast.misty(x, z) < 0.2 ? 1 : 0;
  return rocks + step + cliff;
}
