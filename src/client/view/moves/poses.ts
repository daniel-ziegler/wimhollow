// The way with drawn-out key poses: for each swing a few poses, each shaped as a whole and as strong as it can be, and when each is reached.
// In between, every part goes along a smooth curve through its poses, and not all of them arrive together: the feet and hips lead, the head looks where it goes, and the blade, the free arm and the glow come after.
import { PARTS, near, type Body, type PartOf } from './body';

export interface Key { /** When it is reached, in milliseconds. */ at: number; /** Every part stops for a moment here. */ stops?: boolean; pose: Partial<Body> }
/** How much later than its poses a part comes, in milliseconds. Before a blow lands, less than that, see `late`. */
const AFTER: Partial<Record<PartOf, number>> = { lx: -22, ly: -22, lz: -22, lturn: -22, rx: -22, ry: -22, rz: -22, rturn: -22, x: -16, z: -16, twist: -12, drop: -10, side: 10, headYaw: -26, headLean: 14, headSide: 22, freeYaw: 26, freeElev: 34, freeFar: 26, give: 6 };

const COIL = -1.4;
export const SWINGS: readonly (readonly Key[])[] = [
  // One: coiled over the back foot with the free hand pointing at them, then a step through and the whole body goes after the blade.
  [
    { at: 50, pose: { twist: COIL, lean: -0.06, drop: 3.4, side: -0.2, x: -2.6, z: -2.2, give: 0.07, headYaw: 0.9, headLean: 0.05, yaw: -2.6, elev: 0.5, armYaw: -2, armElev: 0.1, far: 1.05, freeYaw: 0.35, freeElev: 0, freeFar: 1.15, free: 1, lz: 3, rz: -4, rx: -1, rturn: -0.6 } },
    { at: 100, pose: { twist: 0.25, lean: 0.26, drop: 2, side: 0, x: 0, z: 3.4, give: -0.09, headYaw: 0.1, yaw: -0.2, elev: 0.06, armYaw: 0.25, armElev: 0, far: 1.42, freeYaw: 1.4, freeElev: -0.1, freeFar: 1.1, lz: 1, ry: 2.4, rz: 2, rturn: 0 } },
    { at: 142, pose: { twist: 1.3, lean: 0.3, drop: 3, side: 0.2, x: 2.4, z: 4, give: 0.02, headYaw: -0.75, yaw: 2.05, elev: -0.14, armYaw: 1.55, armElev: -0.1, far: 1.3, freeYaw: 2.5, freeElev: 0.1, freeFar: 1.15, lz: -2.5, ry: 0, rz: 5.5, rturn: 0.35, lturn: 0.5 } },
    { at: 215, pose: { twist: 1.62, lean: 0.24, drop: 3.4, side: 0.26, x: 3.2, z: 3.6, give: 0.08, headYaw: -1.05, headSide: -0.1, yaw: 2.85, elev: 0.12, armYaw: 1.9, armElev: 0.05, far: 1.12, freeYaw: 2.9, freeElev: 0.35, freeFar: 1.1 } },
    { at: 330, stops: true, pose: { twist: 1.35, lean: 0.18, drop: 2.6, side: 0.16, x: 2.4, z: 2.8, give: 0.02, headYaw: -0.85, headSide: 0, yaw: 2.5, elev: 0.2, armYaw: 1.75, armElev: 0, far: 1.08, freeYaw: 2.6, freeElev: -0.25, freeFar: 1.05 } },
    { at: 560, stops: true, pose: { twist: 1.2, lean: 0.14, drop: 2, side: 0.12, x: 2, z: 2, give: 0, yaw: 2.4, elev: 0.1, armElev: -0.15, freeElev: -0.45 } },
  ],
  // Two: straight out of the first, back across from low to high, stepping with the other foot.
  [
    { at: 52, pose: { twist: 1.6, lean: 0.12, drop: 4.2, side: 0.24, x: 3, z: 0.5, give: 0.1, headYaw: -1, yaw: 2.7, elev: -0.35, armYaw: 1.95, armElev: -0.3, far: 1.05, freeYaw: 1.4, freeElev: -0.2, freeFar: 1.05, free: 1, lz: -3.5, rz: 4.5 } },
    { at: 116, pose: { twist: -0.1, lean: 0.2, drop: 1.4, side: 0, x: 0, z: 3.6, give: -0.1, headYaw: 0, yaw: 0.15, elev: 0.02, armYaw: -0.35, armElev: 0, far: 1.42, freeYaw: 0.9, freeElev: 0.1, freeFar: 1.1, ly: 2.4, lz: 1.5, rz: 2 } },
    { at: 156, pose: { twist: -1.15, lean: 0.12, drop: 0.8, side: -0.2, x: -2.6, z: 3.6, give: -0.03, headYaw: 0.75, yaw: -2, elev: 0.42, armYaw: -1.5, armElev: 0.25, far: 1.3, freeYaw: 0.6, freeElev: 0.25, freeFar: 1.2, ly: 0, lz: 5.5, rz: -2.5, lturn: -0.35, rturn: -0.5 } },
    { at: 232, pose: { twist: -1.5, lean: 0.04, drop: 1.4, side: -0.28, x: -3.4, z: 2.8, give: 0.03, headYaw: 1.05, headSide: 0.1, yaw: -2.75, elev: 0.75, armYaw: -1.9, armElev: 0.4, far: 1.12, freeYaw: 0.3, freeElev: 0.2 } },
    { at: 345, stops: true, pose: { twist: -1.25, lean: 0.06, drop: 2, side: -0.18, x: -2.6, z: 2, give: 0.02, headYaw: 0.9, headSide: 0, yaw: -2.4, elev: 0.5, armYaw: -1.75, armElev: 0.15, far: 1.08, freeYaw: 0.5, freeElev: -0.1 } },
    { at: 570, stops: true, pose: { twist: -1.1, lean: 0.08, drop: 1.8, side: -0.12, x: -2, z: 1.4, give: 0, yaw: -2.3, elev: 0.35, armElev: 0, freeElev: -0.35 } },
  ],
  // Three: deep into the knees, up and off the ground with the sword behind the head, and all of it comes down.
  [
    { at: 105, pose: { twist: -0.9, lean: 0.3, drop: 6, side: -0.12, x: -1.5, z: -1, give: 0.17, headYaw: 0.65, headLean: -0.2, yaw: -2.5, elev: -0.25, armYaw: -1.9, armElev: -0.35, far: 1.05, freeYaw: -0.4, freeElev: -0.5, freeFar: 1, free: 1, lz: 2.5, rz: -3.5, hop: 0 } },
    { at: 235, pose: { twist: -0.6, lean: -0.36, drop: -1.5, side: -0.06, x: -0.6, z: 0, give: -0.13, headYaw: 0.4, headLean: 0.25, roll: 0.6, yaw: -2.75, elev: 0.75, armYaw: -2.2, armElev: 1, far: 1.35, freeYaw: 0.5, freeElev: 0.75, freeFar: 1.25, lz: 1, rz: -2.5, hop: 4.5, glow: 0 } },
    { at: 342, stops: true, pose: { twist: -0.55, lean: -0.5, drop: -1.2, side: -0.05, x: -0.5, z: 0.6, give: -0.1, headYaw: 0.35, headLean: 0.35, roll: 0.97, yaw: -2.9, elev: 0.37, armYaw: -2.5, armElev: 1.1, far: 1.45, freeYaw: 0.4, freeElev: 0.95, freeFar: 1.3, lz: 0, rz: -3, hop: 7, glow: 1 } },
    { at: 400, pose: { twist: 0.45, lean: 0.62, drop: 4, side: 0.04, x: 0.4, z: 4.6, give: 0.08, headYaw: -0.25, headLean: -0.35, roll: -0.99, yaw: 0.19, elev: -0.3, armYaw: 0, armElev: -0.3, far: 1.42, freeYaw: 2.2, freeElev: 0, freeFar: 1.1, lz: -4, rz: 6, hop: 0, glow: 1 } },
    { at: 455, pose: { twist: 0.6, lean: 0.62, drop: 5, side: 0.05, x: 0.5, z: 5, give: 0.13, headYaw: -0.35, headLean: -0.25, roll: -0.99, yaw: 0.19, elev: -0.42, armElev: -0.5, far: 1.38, freeYaw: 2.6, freeElev: 0.6, glow: 0.3 } },
    { at: 560, stops: true, pose: { twist: 0.5, lean: 0.5, drop: 4.2, side: 0.03, z: 4.2, give: 0.06, headLean: -0.3, armElev: -0.42, freeYaw: 2.5, freeElev: 0.05, glow: 0 } },
    { at: 700, stops: true, pose: { twist: 0.45, lean: 0.46, drop: 4, z: 4, give: 0.05, roll: -0.99, yaw: 0.19, elev: -0.34, freeElev: -0.2 } },
    { at: 930, stops: true, pose: { twist: -0.4, lean: 0.1, drop: 1.6, side: 0, x: 0, z: 0.5, give: 0, headYaw: 0.3, headLean: 0, roll: 0, yaw: -1.4, elev: 0.2, armYaw: -1.1, armElev: -0.5, far: 1.08, freeYaw: 1.2, freeElev: -0.6, lz: 1.5, rz: -1.5, lturn: 0, rturn: 0 } },
  ],
];

export interface Point { at: number; v: number; stops: boolean }
const ways = new WeakMap<readonly Key[], Map<PartOf, Point[]>>();
/** The poses that say something about a part. The others leave it out, and it goes on its way. */
function pointsOf(keys: readonly Key[], part: PartOf): Point[] {
  let known = ways.get(keys);
  if (!known) ways.set(keys, known = new Map());
  let points = known.get(part);
  if (!points) known.set(part, points = keys.flatMap(({ at, stops, pose }) => (pose[part] === undefined ? [] : [{ at, v: pose[part], stops: stops === true }])));
  return points;
}
/** Forget the curves, after a pose was changed. */
export const reshape = (keys: readonly Key[]) => { ways.delete(keys); };
export function curve(points: readonly Point[], first: number, ms: number): number {
  // Asked for each part of everybody who fights in every picture, so it makes no lists.
  if (ms < 0) return first;
  let n = 0; while (n < points.length && points[n]!.at <= ms) n++;
  if (n === points.length) return n ? points[n - 1]!.v : first;
  const b = points[n]!, a = points[n - 1], from = a ? a.at : 0, v = a ? a.v : first, long = b.at - from, t = (ms - from) / long;
  // As steep at a pose as between its neighbors, and level where it turns around, so that nothing swings past a pose unless one says so.
  const u = t * t, w = u * t;
  return (2 * w - 3 * u + 1) * v + (w - 2 * u + t) * slope(points, n - 1, first) * long + (3 * u - 2 * w) * b.v + (w - u) * slope(points, n, first) * long;
}
/** How steep a curve is at one of its poses. */
function slope(points: readonly Point[], i: number, first: number): number {
  const p = points[i], r = points[i + 1];
  if (!p || p.stops || !r) return 0;
  const q = points[i - 1], qAt = q ? q.at : 0, s = (p.v - (q ? q.v : first)) / (p.at - qAt), e = (r.v - p.v) / (r.at - p.at);
  if (s * e <= 0) return 0;
  const w = (r.at - p.at) / (r.at - qAt);
  return Math.sign(s) * Math.min(Math.abs(s * w + e * (1 - w)), 2.6 * Math.min(Math.abs(s), Math.abs(e)));
}
/** blade: the way of the blade while a swing comes down from above, in place of the poses. */
export function posedAt(move: number, ms: number, from: Body, blade: ((ms: number) => Pick<Body, 'yaw' | 'elev' | 'roll'> | null) | null = null): Body {
  const keys = SWINGS[move]!, start = near(from, { ...from, ...keys[0]!.pose }), out = {} as Body;
  for (const part of PARTS) {
    // Early in the swing there is no room to be late.
    const late = (AFTER[part] ?? 0) * Math.min(1, ms / 60);
    out[part] = curve(pointsOf(keys, part), start[part], Math.max(0, ms - late));
  }
  return { ...out, ...blade?.(ms) };
}
