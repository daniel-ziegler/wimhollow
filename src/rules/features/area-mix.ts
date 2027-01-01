// What each area of the wide land has of its own: how many of each thing lie in it, and which enemies live there. Becca chose this on a map of the whole world.
// The basics, such as stone and branches, lie nearly everywhere. Each area has one or two things more of than any other, and an enemy that is most at home there.
import { AREAS, type AreaId } from '../areas-map';
import type { Land } from '../land';
import { onMountain } from '../mountain';
import { far } from '../numbers';
import { atOnce, shuffled, spreadOut, type Spot } from './gathering-spots';
import { hedgeOf, OUTSIDE, stageAt } from './grove';
import type { ImpKind } from './kinds';

/** Behind the hedge of the first trail, the green forest without a name, the first part of the Mushroom Hollow, the eight large areas, and the small ones with one kind of enemy (REGIONS in wide-map.ts). */
export type Place = 'start' | 'meadow' | 'hollow' | AreaId | `region-${string}`;
export function placeOf({ map }: Land, at: Spot): Place {
  const region = map.places?.regions.find(r => far(r, at) < r.radius), area = AREAS[map.wild?.area?.(at.x, at.z) ?? -1];
  return hedgeOf(map).clearings.length && stageAt(map, at) !== OUTSIDE ? 'start' : region ? `region-${region.id}` : area ? area.id : (map.wild?.hollow?.(at.x, at.z) ?? 0) > 0.5 ? 'hollow' : 'meadow';
}

type Amounts = { readonly [P in Place]?: number };
/** How many of each thing there are in each place. The old spirit has a riddle about each place (../riddles.ts), so change those too. Raise SPREAD after a change here or to the outline of the land, so that worlds people already play in get it too. */
export const AMOUNTS = {
  branch: { meadow: 60, giants: 8, birches: 12, flowers: 3, brook: 4 },
  stone: { meadow: 22, giants: 3, birches: 3, flowers: 3, brook: 14, 'region-down': 2 },
  // Most of them close to the start, where people need them first.
  gem_seed: { meadow: 14, flowers: 4, birches: 2, 'region-down2': 1 },
  // A rare find, see ACORNS in plenty.ts. Raise its round after a change here or to rose_truffle, not SPREAD.
  golden_acorn: { meadow: 1, giants: 3, 'region-camp2': 1 },
  // Those beside ponds don't count: each pond has none, one or two by its size, see `reedsAtPonds` in gathering-wide.ts.
  reed: { meadow: 14, brook: 22 },
  // For bags, and only here, close to Ondalo's beach: see gathering-wide.ts. Each further person in a group brings as many again (gathering-more.ts).
  brook_flax: { brook: 14 },
  // Glowcaps are in GLOWCAPS in plenty.ts.
  // Golden acorns in the Hollow, see HOLLOW in gathering.ts. Beside those of the first part of it, which `truffleSpots` in crow.ts picks.
  rose_truffle: { caps: 2 },
  moon_moss: { hollow: 6, caps: 2, shelves: 12, 'region-bells': 1 },
  // Of the crops, each of these is one find, mostly a single plant (`PATCH` in wild-crops.ts). Becca wants them to be a rarer find everywhere. Raise PATCHES in wild-crops.ts after a change to them, not SPREAD.
  // Tobias wants each to have one home where people know to look for it, and only the carrots also grow a little in the meadow, close to the start. What grows as each kind is in WILD_CROPS in crops.ts.
  wild_dewberry: { meadow: 14, brook: 4 },
  wild_starberry: { meadow: 9 },
  wild_unicorn_carrot: { meadow: 3 },
  wild_acorn_squash: { giants: 6 },
  // These two are unicorn carrots and bilberries now.
  wild_elderberry: { birches: 6 },
  wild_bellsquash: { flowers: 7 },
  wild_lantern_gourd: {},
  wild_moonmorel: {},
  wild_bilberry: { hollow: 3, puffs: 2 },
  wild_button_squash: {},
  wild_buckwheat: { puffs: 4 },
  wild_heartbeet: { shelves: 6 },
  wild_moon_truffle: {},
} as const satisfies { readonly [thing: string]: Amounts };
/** Saved with a world, as the note `gathering:spread`: which round of the amounts it has. */
export const SPREAD = 7;

/** Takes as many of the spots in each place as belong there, as far from each other as that many can be. */
export const share = (...of: Parameters<typeof shareSlowly>) => atOnce(shareSlowly(...of));
/** The same, resting again and again, for while people play. */
export function* shareSlowly(land: Land, spots: readonly Spot[], amounts: Amounts, salt: number, clear: (spot: Spot) => boolean, widest = 32): Generator<void, Spot[]> {
  const known = new Map<Spot, boolean>(), isClear = (spot: Spot) => { let is = known.get(spot); if (is === undefined) known.set(spot, is = clear(spot)); return is; };
  const there = new Map<Place, Spot[]>();
  for (const [i, spot] of spots.entries()) { if (i % 300 === 299) yield; const place = placeOf(land, spot); if (!(place in amounts)) continue; const list = there.get(place); if (list) list.push(spot); else there.set(place, [spot]); }
  const all: Spot[] = [];
  for (const [place, most] of Object.entries(amounts)) {
    const here = shuffled(there.get(place as Place) ?? [], salt);
    let found: Spot[] = [];
    for (let apart = widest; apart > 1.4; apart *= 0.8) { const next = yield* spreadOut(here, most!, apart, isClear); if (next.length > found.length) found = next; if (found.length === most) break; }
    all.push(...found);
  }
  return all;
}

/** On the mountain, in its own tiles, see mountain.ts. Picked where the painted ground is level and nothing hides it, which only the drawing knows: ice in the snow, and reeds beside the water. */
export const ON_WIDE_MOUNTAIN: { readonly [thing: string]: readonly (readonly [u: number, v: number])[] } = {
  edelweiss: [
    [15,9.5], [-6.5,-7.5], [-11,11.5], [-20,-21.5], [1.5,27.5], [12.5,-6], // first
    [41.2,32.0], [13.2,28.7], [42.8,22.8], [17.5,17.2], [13.3,42.2], // pillars
    [129.8,3.7], [135.8,16.2], [157.2,-3.3], [143.5,3.5], // lake
  ],
  ice_shard: [
    [-22,-14.5], [-16,-6], [0,-24], [17,-5.5], // first
    [94.5,-3.3], [110.2,-4.5], [85.5,-5.2], [101.0,-15.5], [102.7,1.5], // firs
    [127.7,30.0], [98.8,33.2], [114.5,35.0], [120.2,29.7], [123.2,26.2], [124.0,30.0], [118.8,34.8], [96.0,32.0], // crystal
  ],
  cloudberry: [
    [13.6,9.2], [-9.6,11], [-2.2,-20.2], [11.2,-6.6], // first
    [63.8,5.7], [52.8,-1.8], [57.3,-11.2], [42.3,4.5], [47.8,-11.3], // larch
    [69.2,33.8], [71.8,17.8], [58.3,33.2], [86.3,24.3], [81.8,32.2], // springs
  ],
  stone: [
    [44.2,32.5], [33.3,30.8], [19.2,26.5], // pillars
    [52.2,5.0], [72.7,-1.0], // larch
    [85.5,29.5], [60.8,33.3], [72.3,32.3], // springs
    [78.8,-2.8], [92.5,-1.5], // firs
    [110.3,30.2], [110.5,20.3], [101.0,24.0], [124.2,34.0], [118.8,26.2], [128.2,25.3], // crystal
    [135.8,4.3], [159.5,-1.7], // lake
    [-0.9,2.4], [-11.3,-23.6], // first
  ],
  branch: [
    [56.3,-0.7], [68.3,-2.2], [52.2,-12.0], [40.7,2.2], [42.3,13.8], [47.2,-4.2], // larch
    [94.8,-8.2], [83.8,-2.7], [108.8,-1.2], [93.5,1.2], [97.8,-17.0], [115.3,-11.5], // firs
  ],
  reed: [
    [67.8,29.7], [55.3,25.2], [70.0,20.8], [80.3,28.3], [61.7,30.8], [74.8,21.5], // springs
    [153.5,-6.8], [131.2,-1.8], // lake
  ],
};

/** Which enemies live in each large area, by how many of ten homes. Elsewhere it is up to the habits in kinds/. */
export const LIVES: { readonly [P in Place]?: { readonly [K in ImpKind]?: number } } = {
  giants: { cub: 5, thistlurk: 3, imp: 2 },
  // Chanterelles like to grow under birches, and a Whirligill is one.
  birches: { whirl: 5, imp: 3, cub: 1, thistlurk: 1 },
  flowers: { hive: 6.5, imp: 3.5 },
  // What a Totterstack drops is a stone, so it fits between the boulders.
  brook: { imp: 5, totter: 3, cub: 1, thistlurk: 1 },
  caps: { totter: 9, whirl: 1 },
  glow: { bellstilt: 10 },
  // As if they had felled the trees.
  shelves: { imp: 7, totter: 3 },
  puffs: { whirl: 10 },
};

/** The six areas around the first part of the mountain, with their middles in its own tiles, and who lives there. The bridges are too narrow for a fight, and the hot springs are a place to rest. */
export const PEAKS: readonly { readonly id: string; readonly u: number; readonly v: number; readonly homes: readonly ImpKind[] }[] = [
  { id: 'pillars', u: 26, v: 28, homes: [] }, { id: 'larch', u: 52, v: -5, homes: ['oompaw', 'oompaw', 'oompaw'] },
  { id: 'springs', u: 70, v: 23.5, homes: [] }, { id: 'firs', u: 95, v: -10, homes: ['fleecer', 'fleecer', 'fleecer'] },
  { id: 'crystal', u: 111, v: 23.5, homes: ['moletain', 'moletain'] }, { id: 'lake', u: 142, v: -7, homes: ['fleecer', 'oompaw', 'moletain'] },
];
/** Which of them a place on the mountain is in, or null for the first part. */
export function peakAt(at: Spot) {
  const { u, v } = onMountain(at.x, at.z);
  return u < 12 || (u < 32 && v < 17) ? null : PEAKS.reduce((best, p) => (Math.hypot(p.u - u, p.v - v) < Math.hypot(best.u - u, best.v - v) ? p : best));
}
