// Where rocks to mine stand. Each region has one kind that people go there for (Tobias asked for that): plain rocks in the woods and at the brook, amber at the Giant Trees, silver in the Birch Grove
// and above all up on the mountain, rose quartz in the Giant Flowers. From the Mushroom Hollow inwards they come in bands, in the order of the pickaxes (BANDS): amber, silver, rose quartz, and nightglass in the Glowing Deeps.
// In every region more of them stand where the land is rocky (rocky.ts), and amber in a few places with four or five together.
import { onRoots } from '../big-trunks';
import { chance } from '../forest';
import type { Land } from '../land';
import { ROCK_WIDE, type Ore } from '../mining';
import { climbSpots } from '../climb';
import { fromMountain } from '../mountain';
import { far } from '../numbers';
import { arrivalOn } from '../waterfall';
import { placeOf, share, type Place } from './area-mix';
import { inHollow, open, shuffled, spread, type Hides, type Spot } from './gathering-spots';
import { isOut } from './gathering-wide';
import { rockyAt, ROCKY } from './rocky';
import { asideOf } from './off-paths';

/** How many stand in each place, and how many more close to where people arrive, so that nobody has to search for their first one. None is closer than `from`: at the beginning there is only stone, and amber comes a little later. */
const ROCKS: Readonly<Record<'stone' | 'amber', { near: number; from: number; within: number; amounts: { readonly [P in Place]?: number } }>> = {
  stone: { near: 3, from: 0, within: 55, amounts: { meadow: 10, brook: 7, birches: 3, giants: 2, flowers: 2 } },
  amber: { near: 4, from: 95, within: 150, amounts: { meadow: 4, giants: 14, hollow: 10, 'region-honey': 3 } },
};
/** The same for the two that come last. Nobody needs those early, so none is close to anything on purpose. */
const DEEP: Readonly<Record<'rose_quartz' | 'nightglass', { readonly [P in Place]?: number }>> = {
  rose_quartz: { puffs: 6, shelves: 5, caps: 3, flowers: 4 }, nightglass: { glow: 8 },
};
/** On land from before the eight areas, all rose quartz is in the one Hollow there is. */
const ROSE_BEFORE: { readonly [P in Place]?: number } = { hollow: 5 };
/** The silver before the mountain, which needs the Amber Pickaxe, so there is a reason to make it, and it is the way to the rose quartz. None in the first round part of the Hollow. */
const EARLY_SILVER: { readonly [P in Place]?: number } = { birches: 4, hollow: 5, caps: 4, puffs: 3 };
/** How far from the middle of the Mushroom Hollow's first part each of them stands, in tiles, on the divided land, where people walk from there to the Glowing Deeps. So silver is always between amber and rose quartz. */
const HOLLOW_MIDDLE = { x: 315, z: 285 }, BANDS: { readonly [O in Ore]?: readonly [from: number, to: number] } = { amber: [0, 125], dawnsilver: [138, 262], rose_quartz: [288, 999] };
/** The regions that the bands go through, and how far amber and rose quartz keep from each other everywhere else. */
const INWARDS: readonly Place[] = ['hollow', 'caps', 'shelves', 'puffs'], KEEP_OFF = 90;
/** The woods go around the whole land. So far from where people arrive there is no amber in them any more, because silver and rose quartz begin. */
const WOODS_TO = 420;
/** So close to a path, in tiles, that people see them as they walk by. Amber and silver outside of rocky ground stand there. */
const BY_PATH = 7;
/** How much of what a region has stands on its rocky ground, this many together, this far apart there, and this far between two such places. */
const LEAN = 0.6, TOGETHER = 3, CLOSE = 4.5, WITHIN = 11, BETWEEN = 40;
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
/** Whether people get away from a spot, and so to it: rocks and cliffs leave small pockets that nobody can walk into. */
export function isReachable(land: Land, { x, z }: Spot, away = 14): boolean {
  const seen = new Set<number>([0]), next: [number, number][] = [[0, 0]], WIDE = 1000;
  // The rock itself may already stand there, so the first steps don't count what is in the way.
  for (const [a, b] of next) for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const p = a + i, q = b + k, key = q * WIDE + p, px = x + p * 0.5, pz = z + q * 0.5, far = Math.hypot(p, q) * 0.5;
    if (seen.has(key)) continue;
    seen.add(key);
    if (far > 1.2 && !land.isFree(px, pz, 0.3)) continue;
    if (far > away) return true;
    next.push([p, q]);
  }
  return false;
}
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

/** Shares them out over the regions as `share` does, but most of them stand together on the rockiest ground of each. others: where the rest may stand. */
function gather(land: Land, spots: readonly Spot[], amounts: { readonly [P in Place]?: number }, salt: number, clear: (spot: Spot) => boolean, others: readonly Spot[] = spots, together = TOGETHER, lean = LEAN): Spot[] {
  const there = new Map<string, { spot: Spot; rocky: number }[]>(), all: Spot[] = [], rest: { [P in Place]?: number } = {};
  for (const spot of shuffled(spots, salt)) { const place = placeOf(land, spot); if (!(place in amounts)) continue; const rocky = rockyAt(land, spot); if (rocky < ROCKY) continue; const list = there.get(place); if (list) list.push({ spot, rocky }); else there.set(place, [{ spot, rocky }]); }
  for (const [place, most] of Object.entries(amounts) as [Place, number][]) {
    // Huge heaps count no more than good ones, or all of it would stand in the same corner.
    const here = (there.get(place) ?? []).map(s => ({ ...s, rocky: Math.min(6, Math.round(s.rocky)) })).sort((a, b) => b.rocky - a.rocky), wanted = Math.round(most * lean), middles: Spot[] = [], got: Spot[] = [];
    for (const { spot } of here) {
      if (got.length >= wanted) break;
      if (!middles.every(m => far(m, spot) > BETWEEN) || !clear(spot)) continue;
      middles.push(spot);
      const group = [spot];
      for (const o of here) { if (group.length >= together || got.length + group.length >= wanted) break; if (far(o.spot, spot) < WITHIN && group.every(g => far(g, o.spot) > CLOSE) && clear(o.spot)) group.push(o.spot); }
      got.push(...group);
    }
    all.push(...got); rest[place] = most - got.length;
  }
  return [...all, ...share(land, others, rest, salt + 7, s => all.every(t => far(t, s) > APART) && clear(s), 60)];
}

export function rockSpots(land: Land, closed: Parameters<typeof open>[1], hides: Hides): Record<Ore, Spot[]> & { /** Those of the silver that aren't on the mountain. */ early: Spot[] } {
  const { wild, size, mantis } = land.map, spots: Spot[] = [], dusky: Spot[] = [], start = arrivalOn(land.map);
  // None in the Seamantis's glade, where people need all the room for the fight.
  if (wild) for (let z = 0; z < size; z += 3) for (let x = 0; x < size; x += 3) {
    const spot = { x: x + chance(x, z, 811) * 3, z: z + chance(x, z, 812) * 3 };
    if (wild.shore(spot.x, spot.z) > 1.6 && wild.path(spot.x, spot.z) > 2.2 && isOut(land, spot) && !(mantis && far(mantis, spot) < mantis.radius + 3)) { const deep = inHollow(land, spot); if (deep === 0) spots.push(spot); else if (deep > 0.9) dusky.push(spot); }
  }
  const free = open(land, closed, hides), taken: Spot[] = [];
  const clear = (s: Spot) => taken.every(t => far(t, s) > APART) && roomAround(land, s) && free(s) && isReachable(land, s), everywhere = [...spots, ...dusky], byPath = (all: readonly Spot[]) => all.filter(s => wild!.path(s.x, s.z) < BY_PATH);
  const inBand = (ore: Ore) => (s: Spot) => { const band = BANDS[ore]; if (!wild?.start || !band || !INWARDS.includes(placeOf(land, s))) return true; const deep = far(HOLLOW_MIDDLE, s); return deep >= band[0] && deep <= band[1]; };
  const found = (['stone', 'amber'] as const).map((ore, i) => {
    const { near, from, within, amounts } = ROCKS[ore], out = (ore === 'amber' ? everywhere : spots).filter(s => far(s, start) >= from && inBand(ore)(s) && !(wild?.start && ore === 'amber' && far(s, start) > WOODS_TO && placeOf(land, s) === 'meadow')), first = spread(spots.filter(s => far(s, start) >= from && far(s, start) < within), near, 14, 821 + i, clear);
    taken.push(...first);
    const all = [...first, ...gather(land, out, amounts, 831 + i, clear, ore === 'amber' ? byPath(out) : out, ore === 'amber' ? 5 : TOGETHER, ore === 'amber' ? 0.75 : LEAN)];
    taken.push(...all);
    return all;
  });
  const [rose, night] = (['rose_quartz', 'nightglass'] as const).map((ore, i) => { const all = gather(land, everywhere.filter(inBand(ore)), ore === 'rose_quartz' && !wild?.area ? ROSE_BEFORE : DEEP[ore], 841 + i, s => clear(s) && !(wild?.start && ore === 'rose_quartz' && found[1]!.some(a => far(a, s) < KEEP_OFF))); taken.push(...all); return all; });
  const shiny = everywhere.filter(inBand('dawnsilver')), early = wild ? gather(land, shiny, EARLY_SILVER, 851, clear, byPath(shiny)).map(s => asideOf(land, s, ROCK_WIDE)) : [];
  const silver = (land.map.mountain === 'climb' ? climbSpots('dawnsilver').map(s => asideOf(land, s, ROCK_WIDE)) : land.map.mountain ? SILVER.map(([u, v]) => fromMountain(u, v)) : []).filter(s => roomAround(land, s) && !closed.some(c => far(c, s) < c.radius + 1));
  return { stone: found[0]!, amber: found[1]!, dawnsilver: [...silver, ...early], rose_quartz: rose!, nightglass: night!, early };
}
