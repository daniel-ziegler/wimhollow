// The low pools of the Hot Springs on the larger mountain, which people climb into and wade through. Only people do: for enemies, animals, the Spirit Mount and whatever is put down they stay closed.
// Where the water and the stone lie is worked out ahead by concept/pools-room.py into pools-room.json. Both sides walk by this, so like mountain.ts it may only use + - * / and square roots.
import { onMountain } from './mountain';
import data from './pools-room.json';

const unpack = (text: string) => {
  const list = new Uint8Array(data.wide * data.deep); let k = 0;
  for (const [, level, many] of text.matchAll(/([a-z])(\d*)/g)) { const n = many ? Number(many) : 1; list.fill(level!.charCodeAt(0) - 97, k, k + n); k += n; }
  return list;
};
const SHORE = unpack(data.shore), ROOMS = data.rooms.map(unpack), FAR = -data.outside * data.shoreStep;
/** In tiles from the shore, less than 0 outside: where the climb over a rim begins, where its top is, and from where on they stand in the water up to their eyes. */
export const RIM = { from: -0.6, top: -0.12, sunk: 0.4 } as const;
/** How high the water lies, and the top of the rim around it. */
export const POOL = { water: 0.3, rim: 0.42 } as const;
/** What is left of their speed on a rim and in the water. */
const PACE = { rim: 0.3, water: 0.48 } as const;
/** Someone on dry ground climbs in only if they walk toward the water, at most about this far aside (1 is straight). Whoever walks along a pool stays outside. */
const STRAIGHT = 0.6;

function read(list: Uint8Array, u: number, v: number) {
  const { left, back, each, wide, deep } = data, a = Math.min(wide - 1.001, Math.max(0, (u - left) / each - 0.5)), b = Math.min(deep - 1.001, Math.max(0, (v - back) / each - 0.5)), i = Math.floor(a), j = Math.floor(b), x = a - i, y = b - j, k = j * wide + i;
  return (list[k]! * (1 - x) + list[k + 1]! * x) * (1 - y) + (list[k + wide]! * (1 - x) + list[k + wide + 1]! * x) * y;
}
const placeOf = (u: number, v: number) => data.at.findIndex(([a, b]) => u - a! > data.left && u - a! < data.left + data.wide * data.each && v - b! > data.back && v - b! < data.back + data.deep * data.each);
const shoreIn = (u: number, v: number) => { const at = data.at[placeOf(u, v)]; return at ? read(SHORE, u - at[0]!, v - at[1]!) * data.shoreStep + FAR : FAR; };
/** How far inside the shore of the nearest pool that people get into a place is, in tiles. Less than 0 is outside, and -1 is anywhere else. */
export const shoreAt = (x: number, z: number) => { const { u, v } = onMountain(x, z); return shoreIn(u, v); };
/** The room around a spot for someone who may climb in, in the mountain's own tiles, or null away from the pools. */
export const roomIn = (u: number, v: number): number | null => { const n = placeOf(u, v), at = data.at[n]; return at ? read(ROOMS[n]!, u - at[0]!, v - at[1]!) * data.step : null; };
const on = (from: number, to: number, x: number) => Math.min(1, Math.max(0, (x - from) / (to - from)));
/** What is left of someone's speed there. */
export const paceAt = (shore: number) => 1 - (1 - PACE.rim) * on(RIM.from, RIM.from + 0.15, shore) + (PACE.water - PACE.rim) * on(RIM.sunk - 0.15, RIM.sunk + 0.1, shore);
/** Whether a step from one place to another may use a pool: they are in it or on its rim already, or walk right at it. */
export function climbs(from: { x: number; z: number }, to: { x: number; z: number }): boolean {
  const a = onMountain(from.x, from.z), b = onMountain(to.x, to.z), there = shoreIn(b.u, b.v);
  if (there <= FAR + 0.05) return false;
  const here = shoreIn(a.u, a.v);
  if (here > RIM.from) return true;
  if (there <= RIM.from) return false;
  const e = 0.3, du = shoreIn(b.u + e, b.v) - shoreIn(b.u - e, b.v), dv = shoreIn(b.u, b.v + e) - shoreIn(b.u, b.v - e), u = b.u - a.u, v = b.v - a.v;
  return du * u + dv * v > STRAIGHT * Math.sqrt((du * du + dv * dv) * (u * u + v * v));
}
