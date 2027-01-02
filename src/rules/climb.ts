// The eight areas of the larger mountain in the divided land, their levels (the ones that Becca gave them, on the way to 16: see `LEVELS` in hard-places.ts), and what stands and lives in each.
// Where anything can stand is in climb-spots.json, which "python3 concept/pack-climb.py" writes: level ground that people get to, with nothing in front of it.
import type { ImpKind } from './features/kinds';
import type { Spot } from './hollow';
import list from './climb-spots.json';
import type { WorldMap } from './map';
import { fromMountain, mountainOf, onMountain } from './mountain';

/** Things that lie, grow or stand there. */
type Kind = 'edelweiss' | 'ice_shard' | 'cloudberry' | 'stone' | 'branch' | 'reed' | 'dawnsilver';
interface Area {
  /** Its middle, half its width and half its depth in the mountain's own tiles, as CLIMB in concept/picture.js. */
  readonly u: number; readonly v: number; readonly wide: number; readonly deep: number;
  readonly level: number;
  /** Who lives there, one home each. */
  readonly homes: readonly ImpKind[];
  readonly things: { readonly [K in Kind]?: number };
}
const many = (of: number, ...kinds: ImpKind[]) => Array.from({ length: of }, (_, i) => kinds[i % kinds.length]!);
export const CLIMB_AREAS = {
  foot: { u: -19.7, v: -37.9, wide: 82, deep: 39, level: 6, homes: many(4, 'oompaw'), things: { edelweiss: 7, cloudberry: 5, stone: 6, branch: 6, dawnsilver: 2 } },
  larch: { u: -137.5, v: -81.3, wide: 80, deep: 44.7, level: 6, homes: many(6, 'oompaw'), things: { cloudberry: 7, branch: 8, edelweiss: 3, stone: 4, dawnsilver: 3 } },
  // Too narrow for a fight.
  bridges: { u: 103, v: -46, wide: 40, deep: 44, level: 6, homes: [], things: { stone: 4, cloudberry: 3, edelweiss: 3, dawnsilver: 1 } },
  // For the most part a place to rest.
  springs: { u: 224, v: -52.8, wide: 73, deep: 42, level: 6, homes: many(3, 'oompaw', 'moletain'), things: { cloudberry: 8, reed: 6, edelweiss: 5, stone: 4, dawnsilver: 2 } },
  firs: { u: -157.8, v: -168, wide: 95, deep: 51.5, level: 8, homes: many(7, 'fleecer', 'fleecer', 'oompaw'), things: { ice_shard: 9, branch: 8, stone: 4, cloudberry: 3, dawnsilver: 3 } },
  lake: { u: -14.2, v: -163.9, wide: 62, deep: 39, level: 8, homes: many(4, 'fleecer', 'oompaw', 'moletain'), things: { ice_shard: 5, reed: 7, edelweiss: 5, stone: 3, dawnsilver: 1 } },
  crystal: { u: 199.7, v: -178.8, wide: 88, deep: 48.7, level: 8, homes: many(7, 'moletain'), things: { ice_shard: 13, stone: 8, edelweiss: 3, dawnsilver: 6 } },
  peaks: { u: -61.6, v: -254.6, wide: 101, deep: 44.7, level: 10, homes: many(8, 'fleecer', 'moletain', 'oompaw'), things: { ice_shard: 11, edelweiss: 5, stone: 5, dawnsilver: 5 } },
} as const satisfies { readonly [id: string]: Area };
export type ClimbId = keyof typeof CLIMB_AREAS;
const ALL = Object.entries(CLIMB_AREAS) as [ClimbId, Area][];

const LAKE = { u: -14, v: -161 } as const;
/** Of these plants only so much of what an area has really grows, rounded up, because Becca wants wild plants to be a rarer find. The other spots stay empty, so that nothing else up there moves to another place. */
const RARE_UP: { readonly [K in Kind]?: number } = { edelweiss: 0.5, cloudberry: 0.5 };
/** What is where, in the mountain's own tiles. Each spot is used once: enemies get the first ones, which lie furthest apart, then things take turns. */
const placed = (() => {
  const things: { [K in Kind]: Spot[] } = { edelweiss: [], ice_shard: [], cloudberry: [], stone: [], branch: [], reed: [], dawnsilver: [] }, homes: { readonly at: Spot; readonly kind: ImpKind; readonly area: ClimbId }[] = [];
  const free = new Map<ClimbId, readonly Spot[]>();
  for (const [id, area] of ALL) {
    const left = [...list[id].spots] as [u: number, v: number, snowy: number][];
    // Not right where people arrive over the bridge from the start.
    const homely = left.filter(([u, v]) => Math.hypot(u + 19.7, v + 4.3) > 26);
    for (const kind of area.homes) { const next = homely.shift(); if (!next) break; left.splice(left.indexOf(next), 1); homes.push({ at: fromMountain(next[0], next[1]), kind, area: id }); }
    const wanted = Object.entries(area.things) as [Kind, number][], most = Math.max(...wanted.map(([, n]) => n));
    for (let i = 0; i < most; i++) for (const [thing, n] of wanted) {
      if (i >= n) continue;
      // Ice lies in the snow, and reeds stand near the lake.
      const best = thing === 'ice_shard' ? left.find(s => s[2]) : thing === 'reed' && id === 'lake' ? left.reduce((a, b) => (Math.hypot(a[0] - LAKE.u, a[1] - LAKE.v) < Math.hypot(b[0] - LAKE.u, b[1] - LAKE.v) ? a : b)) : left[0], next = best ?? left[0];
      if (!next) break;
      left.splice(left.indexOf(next), 1); if (i < Math.ceil(n * (RARE_UP[thing] ?? 1))) things[thing].push(fromMountain(next[0], next[1]));
    }
    free.set(id, left.map(([u, v]) => fromMountain(u, v)));
  }
  return { things, homes, free };
})();
/** Level ground in each area where nothing of this list is, such as for hiding places. */
export const CLIMB_FREE: ReadonlyMap<ClimbId, readonly Spot[]> = placed.free;
/** Where all of one thing lies up there. */
export const climbSpots = (thing: string): readonly Spot[] => (Object.hasOwn(placed.things, thing) ? placed.things[thing as Kind] : []);
export const CLIMB_HOMES = placed.homes;
/** On level ground that is open all around: a shrine at the foot, one beside the lake and one at the springs, and where two thistlehogs rest. */
export const CLIMB_SHRINES: readonly Spot[] = [{ x: -55.5, z: -25.5 }, fromMountain(34.6, -153.8), fromMountain(181.8, -68.6)];
export const CLIMB_HOGS: readonly Spot[] = [fromMountain(268.2, -32.2), fromMountain(238.6, -53)];

/** Which of them a place is in, or null where that isn't on the larger mountain. */
export function climbAt(map: Pick<WorldMap, 'mountain'>, x: number, z: number): ClimbId | null {
  if (map.mountain !== 'climb' || !mountainOf(map).isBeyond(x, z)) return null;
  const { u, v } = onMountain(x, z), away = ({ u: a, v: b, wide, deep }: Area) => Math.max(Math.abs(u - a) / wide, Math.abs(v - b) / deep);
  return ALL.reduce((best, next) => (away(next[1]) < away(best[1]) ? next : best))[0];
}
