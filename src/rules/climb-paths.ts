// The painted paths of the larger mountain. Its pictures have them, so this says where they run to whoever has to know: what stands up there keeps off them, and the Spirit Mount follows them (client/steed/paths.ts).
import { CLIMB_AREAS, type ClimbId } from './climb';
import { fromMountain } from './mountain';

type Point = readonly [u: number, v: number];
/** Where the painted paths of the larger mountain run, in the tiles of each area: `ways` and `joins` of concept/biome-climb-….js. */
const CLIMB_WAYS: { readonly [id in ClimbId]: readonly (readonly (readonly [u: number, v: number])[])[] } = {
  foot: [[[0, 40], [1, 28], [-8, 16], [-30, 6], [-50, 4], [-64.3, 5], [-64.3, 1]], [[-8, 16], [14, 13], [40, 17], [68, 19]], [[3, 14], [8, 4], [8, -3]], [[8, -10], [20, -16], [38, -18]]],
  bridges: [[[-40, 28], [-28, 27], [-21, 24]], [[-8, 8], [-2, 5], [10, 4]], [[25, 6.5], [33, 8], [42, 8]], [[42, 8], [45, 7.3], [48, 6.5], [53, 6.3]]],
  springs: [[[-70, 13], [-56, 14], [-40, 16], [-26, 26], [6, 30], [22, 22], [16, -2], [-4, -16], [-13.5, -30], [-13.5, -38]], [[16, -2], [22, -4], [22, -8]], [[22, -16], [34, -22]], [[-79, 14.8], [-76, 14.1], [-73, 13.3], [-69, 13.1], [-65, 13.4]]],
  larch: [[[53.5, 38], [52, 28], [40, 20], [22, 13], [8, 2], [6, -14], [0, -30], [-12.5, -42]], [[8, 2], [-8, 8], [-26, 8], [-34, 6], [-34, 2]], [[-34, -6], [-38, -13], [-50, -16]]],
  firs: [[[7.8, 44], [6, 34], [18, 24], [40, 26], [62, 24], [87.8, 22], [87.8, 17]], [[18, 24], [30, 6], [44, -14], [53.8, -30], [53.8, -38]], [[6, 34], [-8, 18], [-24, 8], [-24, 3]], [[-24, -5], [-34, -14], [-50, -18]]],
  lake: [[[-55.8, 8], [-50, 4], [-42, 10], [-34, 18], [-22, 25], [0, 29], [22, 28], [40, 22]]],
  peaks: [[[-42.4, 38], [-41, 28], [-34, 18], [-34, 10]], [[-41, 28], [-20, 25], [4, 27], [16, 27]], [[-34, 2], [-26, -2], [-14, 2], [-8, -4]], [[-8, -12], [2, -16], [14, -13], [18, -14]], [[18, -21.5], [22, -25]]],
  crystal: [[[-4.1, 46], [-6, 32], [-2, 18], [8, 4], [14, -8]], [[-6, 32], [-28, 20], [-46, 14], [-52, 5]], [[-2, 18], [22, 16], [46, 14], [62, 6]]],
};

/** Spots along a smooth line through all of these, about two tiles apart. */
function smooth(points: readonly Point[]): Point[] {
  const at = (i: number): Point => points[i] ?? (i < 0 ? beyond(points[0]!, points[1]!) : beyond(points[points.length - 1]!, points[points.length - 2]!)), line: Point[] = [points[0]!];
  for (let i = 0; i + 1 < points.length; i++) {
    // A centripetal Catmull-Rom curve, which never loops or overshoots.
    const p = [at(i - 1), at(i), at(i + 1), at(i + 2)] as const, t = [0]; for (let n = 1; n < 4; n++) t.push(t[n - 1]! + Math.sqrt(apart(p[n - 1]!, p[n]!)));
    const mix = (a: Point, b: Point, from: number, to: number, now: number): Point => { const k = (now - from) / (to - from); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
    for (let n = 1, all = Math.ceil(apart(p[1], p[2]) / 2); n <= all; n++) {
      const now = t[1]! + (t[2]! - t[1]!) * n / all, a = mix(p[0], p[1], t[0]!, t[1]!, now), b = mix(p[1], p[2], t[1]!, t[2]!, now), c = mix(p[2], p[3], t[2]!, t[3]!, now);
      line.push(mix(mix(a, b, t[0]!, t[2]!, now), mix(b, c, t[1]!, t[3]!, now), t[1]!, t[2]!, now));
    }
  }
  return line;
}
const apart = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]), beyond = (end: Point, before: Point): Point => [2 * end[0] - before[0], 2 * end[1] - before[1]];

const CELL = 8, NEAR = 3, keyOf = (i: number, j: number) => (i + 500) * 4096 + j + 500;
type Piece = readonly [ax: number, az: number, dx: number, dz: number];
let cells: Map<number, Piece[]> | null = null;
function laid(): Map<number, Piece[]> {
  const all = new Map<number, Piece[]>();
  for (const [id, ways] of Object.entries(CLIMB_WAYS) as [ClimbId, (typeof CLIMB_WAYS)[ClimbId]][]) for (const way of ways) {
    const line = smooth(way).map(([u, v]) => fromMountain(CLIMB_AREAS[id].u + u, CLIMB_AREAS[id].v + v));
    line.slice(1).forEach((b, n) => {
      const a = line[n]!, piece = [a.x, a.z, b.x - a.x, b.z - a.z] as const;
      for (let i = Math.floor((Math.min(a.x, b.x) - NEAR) / CELL); i <= (Math.max(a.x, b.x) + NEAR) / CELL; i++) for (let j = Math.floor((Math.min(a.z, b.z) - NEAR) / CELL); j <= (Math.max(a.z, b.z) + NEAR) / CELL; j++) { const k = keyOf(i, j), there = all.get(k); if (there) there.push(piece); else all.set(k, [piece]); }
    });
  }
  return all;
}
/** Tiles to the middle of the nearest of those, or 99 a few tiles from any. Only for land whose `mountain` is 'climb'. */
export function climbPath(x: number, z: number): number {
  let least = 99;
  for (const [ax, az, dx, dz] of (cells ??= laid()).get(keyOf(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    least = Math.min(least, Math.hypot(ax + dx * t - x, az + dz * t - z));
  }
  return least;
}
