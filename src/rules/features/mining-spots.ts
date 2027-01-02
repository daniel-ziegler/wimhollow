// Where rocks to mine stand: plain ones all over the forest, amber a bit further out, silver mostly up on the mountain and a few on the way there, rose quartz all over the Mushroom Hollow, and nightglass only in its Glowing Deeps.
import { onRoots } from '../big-trunks';
import { chance } from '../forest';
import type { Land } from '../land';
import { ROCK_WIDE, type Ore } from '../mining';
import { climbSpots } from '../climb';
import { fromMountain } from '../mountain';
import { far } from '../numbers';
import { arrivalOn } from '../waterfall';
import { share, type Place } from './area-mix';
import { inHollow, open, spread, type Hides, type Spot } from './gathering-spots';
import { isOut } from './gathering-wide';
import { asideOf } from './off-paths';

/** How many stand in each place, and how many more close to where people arrive, so that nobody has to search for their first one. None is closer than `from`: at the beginning there is only stone, and amber comes a little later. */
const ROCKS: Readonly<Record<'stone' | 'amber', { near: number; from: number; within: number; amounts: { readonly [P in Place]?: number } }>> = {
  stone: { near: 3, from: 0, within: 55, amounts: { meadow: 10, brook: 7, birches: 3, giants: 2, flowers: 2 } },
  amber: { near: 4, from: 95, within: 150, amounts: { meadow: 5, giants: 9, 'region-honey': 3, birches: 2 } },
};
/** The same for the two of the Hollow. Nobody needs those early, so none is close to anything on purpose. */
const DEEP: Readonly<Record<'rose_quartz' | 'nightglass', { readonly [P in Place]?: number }>> = {
  rose_quartz: { hollow: 5, caps: 4, shelves: 3, puffs: 3, glow: 2 }, nightglass: { glow: 8 },
};
/** The few silver rocks before the mountain, close to a path in the first areas past the start. They need the Amber Pickaxe, so there is a reason to make it, and it is the way to the rose quartz of the Hollow. All of them once give just enough for a Silver Pickaxe. */
const EARLY_SILVER: { readonly [P in Place]?: number } = { hollow: 3, birches: 1, giants: 1 };
/** So close to a path, in tiles, that people see them as they walk by. */
const BY_PATH = 7;
/** In the mountain's own tiles, see mountain.ts. All were looked at in the game: level, in plain sight, with room to stand beside. */
const SILVER: readonly (readonly [u: number, v: number])[] = [
  [-13, 32.5], [-13.5, 12.5], [6.5, 10.5], [-8, 3], [10.5, 1], [-11.5, -8], [-10.5, -21],
  [49.5, -1], [58, 5], [81.5, 32], [106.5, -1.5], [136, 2],
];
/** Room to stand all around it. */
const AROUND = 1.35, APART = 9;
export const roomAround = (land: Land, { x, z }: Spot) => land.isFree(x, z, 0.75) && Array.from({ length: 8 }, (_, i) => i * Math.PI / 4).every(a => land.isFree(x + Math.sin(a) * AROUND, z + Math.cos(a) * AROUND));

/** Between a rock and the roots of a giant trunk or stump, so that it doesn't stick in one. */
const OFF_ROOTS = ROCK_WIDE + 0.35;
export const inRoots = (land: Land, spot: Spot) => onRoots(land.map, spot, OFF_ROOTS);
/** The closest place beside the roots for a rock that stands in them, or null if there is none. Take the rock away first, because it would be in its own way. */
export function besideRoots(land: Land, closed: Parameters<typeof open>[1], hides: Hides, { x, z }: Spot): Spot | null {
  const free = open(land, closed, hides), { wild } = land.map;
  for (let away = 0.5; away <= 8; away += 0.5) for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, spot = { x: x + Math.cos(a) * away, z: z + Math.sin(a) * away };
    if (wild && (wild.shore(spot.x, spot.z) < 1.6 || wild.path(spot.x, spot.z) < 2.2)) continue;
    if (roomAround(land, spot) && !inRoots(land, spot) && free(spot)) return spot;
  }
  return null;
}

export function rockSpots(land: Land, closed: Parameters<typeof open>[1], hides: Hides): Record<Ore, Spot[]> & { /** Those of the silver that aren't on the mountain. */ early: Spot[] } {
  const { wild, size, mantis } = land.map, spots: Spot[] = [], dusky: Spot[] = [], start = arrivalOn(land.map);
  // None in the Seamantis's glade, where people need all the room for the fight.
  if (wild) for (let z = 0; z < size; z += 3) for (let x = 0; x < size; x += 3) {
    const spot = { x: x + chance(x, z, 811) * 3, z: z + chance(x, z, 812) * 3 };
    if (wild.shore(spot.x, spot.z) > 1.6 && wild.path(spot.x, spot.z) > 2.2 && isOut(land, spot) && !(mantis && far(mantis, spot) < mantis.radius + 3)) { const deep = inHollow(land, spot); if (deep === 0) spots.push(spot); else if (deep > 0.9) dusky.push(spot); }
  }
  const free = open(land, closed, hides), taken: Spot[] = [];
  const clear = (s: Spot) => taken.every(t => far(t, s) > APART) && roomAround(land, s) && free(s);
  const found = (['stone', 'amber'] as const).map((ore, i) => {
    const { near, from, within, amounts } = ROCKS[ore], out = spots.filter(s => far(s, start) >= from), first = spread(out.filter(s => far(s, start) < within), near, 14, 821 + i, clear);
    taken.push(...first);
    const all = [...first, ...share(land, out, amounts, 831 + i, clear, 60)];
    taken.push(...all);
    return all;
  });
  const [rose, night] = (['rose_quartz', 'nightglass'] as const).map((ore, i) => { const all = share(land, dusky, DEEP[ore], 841 + i, clear, 60); taken.push(...all); return all; });
  const early = wild ? share(land, [...spots, ...dusky].filter(s => wild.path(s.x, s.z) < BY_PATH), EARLY_SILVER, 851, clear, 60).map(s => asideOf(land, s, ROCK_WIDE)) : [];
  const silver = (land.map.mountain === 'climb' ? climbSpots('dawnsilver').map(s => asideOf(land, s, ROCK_WIDE)) : land.map.mountain ? SILVER.map(([u, v]) => fromMountain(u, v)) : []).filter(s => roomAround(land, s) && !closed.some(c => far(c, s) < c.radius + 1));
  return { stone: found[0]!, amber: found[1]!, dawnsilver: [...silver, ...early], rose_quartz: rose!, nightglass: night!, early };
}
