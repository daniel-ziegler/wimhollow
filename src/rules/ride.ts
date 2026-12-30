// The ride in a canoe, from getting in to stepping out on the sand. The server and every browser work out the same ride from when it began, so nothing has to be sent on the way and it runs evenly everywhere.
import type { River } from './brook';
import { between, clamp } from './numbers';

type Point = readonly [x: number, z: number];
/** from: how far down the lane the canoe lies. off: how far beside its middle, to the side that `aside` counts up on. x and z: where the person got in from. berth: where on the beach it ends. fast: how fast it goes at most, which is less for whoever would arrive together with somebody else. */
export interface Ride { readonly from: number; readonly off: number; readonly x: number; readonly z: number; readonly berth: number; readonly fast: number }
/** How fast it goes, in tiles a second, how many seconds it takes to get there and to stop, and how many it takes to get in and out. */
export const RIDE = { fast: 14, starts: 2, stops: 2.6, in: 0.65, out: 0.65 } as const;

interface Lane { readonly points: readonly Point[]; readonly run: readonly number[]; readonly end: number; /** Where people step out. */ readonly out: Point }
/** Where canoes come to lie, side by side with their bows on the sand, so that no two are ever in each other. The first is the end of the river's own `landing`. These are the others, from there up the river: how far from where people step out of the first one, and which way they point. */
const BESIDE = { x: 1.7, z: 0.2, each: 1.5, many: 5, way: -0.4 } as const;
export const BERTHS = 1 + BESIDE.many;
/** Half of how long a canoe is, how far in front of its middle people step out, how far before its place it leaves the middle of the river, and how wide it turns. */
const LONG = 1.62, OUT = 2.5, TURNS = 4, BENDS = 1.5;
const lanes = new WeakMap<River, Map<number, Lane>>();
const laneFrom = (points: readonly Point[], out: Point): Lane => {
  const run: number[] = [];
  points.forEach(([x, z], i) => { const before = points[i - 1]; run.push(before ? run[i - 1]! + Math.hypot(x - before[0], z - before[1]) : 0); });
  return { points, run, end: run.at(-1)!, out };
};
/** The way a canoe takes: the middle of the river, and at its end over to its place at the sand. All of them are the same until shortly before that. */
export function laneOf(river: River, berth = 0): Lane | null {
  if (!river.ride) return null;
  let all = lanes.get(river);
  if (!all) lanes.set(river, all = new Map());
  const known = all.get(berth), lane = known ?? (berth ? besideFirst(laneOf(river)!, river.ride.out, berth) : firstLane(river, river.ride));
  if (!known) all.set(berth, lane);
  return lane;
}
function besideFirst(first: Lane, [outX, outZ]: Point, berth: number): Lane {
  const x = outX + BESIDE.x + BESIDE.each * (berth - 1), z = outZ + BESIDE.z, dx = Math.sin(BESIDE.way), dz = Math.cos(BESIDE.way);
  // The last point of the river's middle that is this far up from it.
  let last = first.points.length - 1;
  while (last > 0 && first.points[last]![0] < x + TURNS) last--;
  const [ax, az] = first.points[last]!, { way } = laneAt(first, first.run[last]!), long = Math.hypot(ax - x, az - z);
  const bend = Array.from({ length: 16 }, (_, i): Point => {
    const t = (i + 1) / 16, u = 1 - t, a = u * u * (1 + 2 * t), b = t * t * (3 - 2 * t), c = u * u * t * long, d = -t * t * u * long * BENDS;
    return [a * ax + b * x + c * Math.sin(way) + d * dx, a * az + b * z + c * Math.cos(way) + d * dz];
  });
  return laneFrom([...first.points.slice(0, last + 1), ...bend], [x + dx * OUT, z + dz * OUT]);
}
/** Where a canoe lies at the end of a lane: its two ends. */
export function berthOf(lane: Lane): readonly [Point, Point] {
  const { x, z, way } = laneAt(lane, lane.end), dx = Math.sin(way) * LONG, dz = Math.cos(way) * LONG;
  return [[x - dx, z - dz], [x + dx, z + dz]];
}
/** Whether something here would be in the way of canoes: anywhere on their way, where they lie, or where people step out. */
export function inCanoesWay(river: River | undefined, x: number, z: number, room: number): boolean {
  if (!river?.ride) return false;
  for (let berth = 0; berth < BERTHS; berth++) {
    const lane = laneOf(river, berth)!, near = laneAt(lane, onLane(lane, x, z).at);
    if ([[near.x, near.z] as const, lane.out, berthOf(lane)[1]].some(([a, b]) => Math.hypot(a - x, b - z) < room)) return true;
  }
  return false;
}
function firstLane(river: River, ride: NonNullable<River['ride']>): Lane {
  const { leaves, landing } = ride, last = river.course.findIndex(([x], i) => x < leaves && river.run[i]! > 100);
  let points: Point[] = [...river.course.slice(0, last), ...landing];
  // A few rounds of evening out, so that it never turns sharply. Both ends stay.
  for (let k = 0; k < 6; k++) points = points.map(([x, z], i): Point => { const a = points[i - 1], b = points[i + 1]; return a && b ? [x / 2 + (a[0] + b[0]) / 4, z / 2 + (a[1] + b[1]) / 4] : [x, z]; });
  return laneFrom(points, ride.out);
}
function on({ points, run, end }: Lane, at: number): Point {
  const s = Math.max(0, Math.min(end, at));
  let low = 0, high = run.length - 1;
  while (high - low > 1) { const mid = (low + high) >> 1; if (run[mid]! <= s) low = mid; else high = mid; }
  const [ax, az] = points[low]!, [bx, bz] = points[high]!, k = (s - run[low]!) / Math.max(1e-6, run[high]! - run[low]!);
  return [ax + (bx - ax) * k, az + (bz - az) * k];
}
/** Where the lane is this far down, and which way it runs there. */
export function laneAt(lane: Lane, at: number): { x: number; z: number; way: number } {
  const [ax, az] = on(lane, at - 1.1), [bx, bz] = on(lane, at + 1.1), [x, z] = on(lane, at);
  return { x: x / 2 + (ax + bx) / 4, z: z / 2 + (az + bz) / 4, way: Math.atan2(bx - ax, bz - az) };
}
/** The point of the lane that is nearest to a spot: how far down it is, and how far beside it the spot lies. */
export function onLane(lane: Lane, x: number, z: number): { at: number; off: number } {
  let least = Infinity, best = 0;
  lane.points.forEach(([a, b], i) => { const far = Math.hypot(a - x, b - z); if (far < least) { least = far; best = lane.run[i]!; } });
  for (let step = 0.8; step > 0.02; step /= 2) for (const d of [-step, step]) { const p = laneAt(lane, best + d), far = Math.hypot(p.x - x, p.z - z); if (far < least) { least = far; best += d; } }
  const p = laneAt(lane, best);
  return { at: Math.max(0, Math.min(lane.end, best)), off: (x - p.x) * Math.cos(p.way) - (z - p.z) * Math.sin(p.way) };
}
/** How many seconds a ride takes in all. */
export function lasts(lane: Lane, ride: Pick<Ride, 'from' | 'fast'>) { const { far, fast } = pace(lane, ride); return RIDE.in + far / fast + (RIDE.starts + RIDE.stops) / 2 + RIDE.out; }
/** How fast it has to go from there to take this many seconds in all. */
export const fastFor = (lane: Lane, from: number, seconds: number) => Math.min(RIDE.fast, Math.max(0.5, lane.end - from) / Math.max(0.1, seconds - RIDE.in - RIDE.out - (RIDE.starts + RIDE.stops) / 2));
const pace = (lane: Lane, { from, fast }: Pick<Ride, 'from' | 'fast'>) => { const far = Math.max(0.5, lane.end - from); return { far, fast: Math.min(fast, far / ((RIDE.starts + RIDE.stops) / 2)) }; };

export interface Riding { x: number; z: number; facing: number; /** How high their feet are. */ y: number; /** How much they sit, from 0 to 1. */ sits: number; canoe: { x: number; z: number; way: number }; /** Tiles a second, and how fast it turns, in radians a second. */ speed: number; turns: number; done: boolean }
/** Everything about a ride so many seconds after it began. */
export function ridingAt(lane: Lane, ride: Ride, seconds: number): Riding {
  const { far, fast } = pace(lane, ride), t = seconds - RIDE.in, slows = far / fast + (RIDE.starts - RIDE.stops) / 2, end = slows + RIDE.stops;
  let gone: number, speed: number;
  if (t <= 0) { gone = 0; speed = 0; } else if (t < RIDE.starts) { gone = fast * t * t / (2 * RIDE.starts); speed = fast * t / RIDE.starts; }
  else if (t < slows) { gone = fast * (t - RIDE.starts / 2); speed = fast; } else { const left = Math.max(0, end - t); gone = far - fast * left * left / (2 * RIDE.stops); speed = fast * left / RIDE.stops; }
  const at = ride.from + gone, { x, z, way } = laneAt(lane, at), off = ride.off * (1 - between(0, 6, gone)), canoe = { x: x + Math.cos(way) * off, z: z - Math.sin(way) * off, way };
  const turned = laneAt(lane, at + 0.5).way - laneAt(lane, at - 0.5).way, turns = Math.atan2(Math.sin(turned), Math.cos(turned)) * speed;
  const gets = clamp(seconds / RIDE.in), leaves = clamp((t - end) / RIDE.out), { out } = lane;
  if (gets < 1) { const k = between(0, 1, gets); return { x: ride.x + (canoe.x - ride.x) * k, z: ride.z + (canoe.z - ride.z) * k, facing: gets < 0.6 ? Math.atan2(canoe.x - ride.x, canoe.z - ride.z) : way, y: 0.55 * Math.sin(Math.PI * gets) + 0.05 * k, sits: between(0.6, 1, gets), canoe, speed, turns, done: false }; }
  if (leaves > 0) { const k = between(0, 1, leaves); return { x: canoe.x + (out[0] - canoe.x) * k, z: canoe.z + (out[1] - canoe.z) * k, facing: Math.atan2(out[0] - canoe.x, out[1] - canoe.z), y: 0.5 * Math.sin(Math.PI * leaves) + 0.05 * (1 - k), sits: 1 - between(0, 0.4, leaves), canoe, speed, turns, done: leaves >= 1 }; }
  return { x: canoe.x, z: canoe.z, facing: way, y: 0.05, sits: 1, canoe, speed, turns, done: false };
}
