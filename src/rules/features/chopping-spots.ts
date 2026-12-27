// Where trees to cut stand: birches from the start on, oaks a little further out, and redwoods mostly among the Giant Trees.
import { WOOD_IDS, type Wood } from '../chopping';
import { chance } from '../forest';
import type { Land } from '../land';
import { far } from '../numbers';
import { arrivalOn } from '../waterfall';
import { share, type Place } from './area-mix';
import { inHollow, open, spread, type Hides, type Spot } from './gathering-spots';
import { isOut } from './gathering-wide';
import { roomAround } from './mining-spots';

/** How many stand in each place, and how many of them close to where people arrive, so that nobody has to search for their first one. */
const TREES: Readonly<Record<Wood, { near: number; within: number; amounts: { readonly [P in Place]?: number } }>> = {
  birch: { near: 4, within: 55, amounts: { meadow: 9, birches: 12, flowers: 3, brook: 3 } },
  oak: { near: 2, within: 80, amounts: { meadow: 9, giants: 4, brook: 5, flowers: 2 } },
  redwood: { near: 0, within: 0, amounts: { meadow: 3, giants: 10 } },
};
/** From one tree to the next, so that no treetop hides another trunk, and from anything that people built. */
const APART = 6, HOMES = 7;
const BUILT: ReadonlySet<string> = new Set(['wall', 'floor', 'door', 'storage_chest', 'workbench', 'planter', 'garden_plot']);

export function treeSpots(land: Land, closed: Parameters<typeof open>[1], hides: Hides): Record<Wood, Spot[]> {
  const { wild, size } = land.map, spots: Spot[] = [], start = arrivalOn(land.map), homes = [...land.things.values()].filter(t => BUILT.has(t.kind));
  if (wild) for (let z = 0; z < size; z += 3) for (let x = 0; x < size; x += 3) {
    const spot = { x: x + chance(x, z, 911) * 3, z: z + chance(x, z, 912) * 3 };
    if (wild.shore(spot.x, spot.z) > 1.8 && wild.path(spot.x, spot.z) > 2.4 && inHollow(land, spot) === 0 && isOut(land, spot)) spots.push(spot);
  }
  const free = open(land, closed, hides), taken: Spot[] = [];
  const clear = (s: Spot) => taken.every(t => far(t, s) > APART) && homes.every(h => far(h, s) > HOMES) && roomAround(land, s) && free(s);
  return Object.fromEntries(WOOD_IDS.map((wood, i) => {
    const { near, within, amounts } = TREES[wood], first = near ? spread(spots.filter(s => far(s, start) < within), near, 14, 921 + i, clear) : [];
    taken.push(...first);
    const all = [...first, ...share(land, spots, amounts, 931 + i, clear, 60)];
    taken.push(...all);
    return [wood, all];
  })) as Record<Wood, Spot[]>;
}
