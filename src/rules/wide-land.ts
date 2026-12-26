// The wide land: about twice the ground, with everything further apart, and a first trail that people follow before all of it opens.
// wide-map.ts says what lies where. Here trees make room for it.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { seenFrom } from './hollow';
import type { Wild } from './forest';
import type { Scenery, WorldMap } from './map';
import { CLEARED, FIRST_TRAIL, REGIONS, WIDE_CAIRNS, WIDE_GARDENS, WIDE_GLADE, WIDE_PLACES } from './wide-map';

/** Tiles along each side. */
export const WIDE = 432;
/** Gaps that nobody could get out of, filled as in solid-rocks.ts. */
export const WIDE_GAPS: readonly (readonly [number, number])[] = [];

type Point = readonly [x: number, z: number];
interface Open { readonly x: number; readonly z: number; readonly radius: number }
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

/** Open ground for the puzzles, in the areas, and in the parts of the first trail that had trees. */
export const OPEN: readonly Open[] = [
  ...Object.entries(WIDE_GARDENS).map(([, [x, z]]): Open => ({ x, z, radius: 5 })),
  ...CLEARED.map(([x, z, radius]): Open => ({ x, z, radius })),
  ...Object.values(WIDE_CAIRNS).map(([x, z]): Open => ({ x, z, radius: 5.5 })),
  ...REGIONS.flatMap(({ x, z, open }): Open[] => (open ? [{ x, z, radius: open }] : [])),
];
/** Whether a pond would cover any of it. */
export const inTheWay = (points: readonly Point[]) => {
  const x = points.reduce((sum, p) => sum + p[0], 0) / points.length, z = points.reduce((sum, p) => sum + p[1], 0) / points.length;
  return [...OPEN, WIDE_GLADE].some(o => length(o.x - x, o.z - z) < o.radius + 7);
};
/** How far up the screen a treetop hides what is behind it, and how far to the sides. */
const HIDES = 5, CROWN = 1.2;
/** Tiles to a line through some points. */
function toLine(points: readonly Point[], x: number, z: number) {
  let near = 99;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1]!, [bx, bz] = points[i]!, dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    near = Math.min(near, length(ax + dx * t - x, az + dz * t - z));
  }
  return near;
}

/** The same land where trees, bushes and rocks have made room. Everything that stays keeps its place and number. */
export function withOpenings(land: WorldMap): WorldMap {
  const old = land.wild!, isTree = (s: Scenery) => s.kind === 'oak' || s.kind === 'hollowtree';
  const clear = (s: Scenery) => OPEN.every(o => {
    if (Math.abs(s.x - o.x) > o.radius + 8 || Math.abs(s.z - o.z) > o.radius + 8) return true;
    const [right, up] = seenFrom(o, s.x, s.z);
    // The nearest that any part of a tree comes, from its foot to its top.
    return isTree(s) ? length(right, up > 0 ? up : Math.min(0, up + HIDES)) >= o.radius + CROWN : length(right, up) >= o.radius || (s.kind === 'bush' && o.radius > 8 && length(right, up) > o.radius * 0.75);
  });
  // Nothing big stands on the ways through the hedge, and no trunk in it.
  const free = (s: Scenery) => s.kind === 'boulder' || (FIRST_TRAIL.trails.every(({ spots }) => toLine(spots, s.x, s.z) > (isTree(s) ? 2.4 : 1.6)) && FIRST_TRAIL.doors.every(({ at, to }) => length(at[0] - s.x, at[1] - s.z) > 2.6 && length(to[0] - s.x, to[1] - s.z) > 2.6));
  const stays = (s: Scenery) => s.kind === 'vine' || (clear(s) && free(s));
  const wild: Wild = {
    ...old,
    // Flowers on the open ground, and the woods as they were a little further out.
    woods: (x, z) => {
      let out = 1;
      for (const o of OPEN) if (o.radius > 5 && Math.abs(x - o.x) < o.radius + 5 && Math.abs(z - o.z) < o.radius + 5) out = Math.min(out, Math.max(0, (length(x - o.x, z - o.z) - o.radius) / 4));
      return old.woods(x, z) * out;
    },
    scenery: (cx, cz) => old.scenery(cx, cz).filter(stays),
  };
  return { ...land, scenery: land.scenery.filter(stays), wild };
}
/** The same land, which now says where everything is. */
export const withPlaces = (land: WorldMap): WorldMap => ({ ...land, places: WIDE_PLACES });
