// Finding a way around trees, rocks, water and walls, for enemies that chase someone far.
import type { Land } from '../land';

interface Spot { x: number; z: number; /** There is no way to the place itself, only nearer to it. */ short?: true; /** How far from the place that way ends, in tiles. */ left?: number }

/** Whether someone can walk there in a straight line. */
export function straight(land: Land, from: Spot, to: Spot): boolean {
  const long = Math.hypot(to.x - from.x, to.z - from.z), parts = Math.ceil(long / 0.3);
  for (let i = 1; i < parts; i++) if (!land.isFree(from.x + (to.x - from.x) * i / parts, from.z + (to.z - from.z) * i / parts)) return false;
  return true;
}

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, BLOCKED = -2;

/** Where to walk first to get to a place, or as near to it as one can. It looks no further than `most` tiles from the start. */
export function wayAround(land: Land, from: Spot, to: Spot, most = 30): Spot {
  if (straight(land, from, to)) return to;
  const wide = most * 2 + 1, x0 = Math.floor(from.x) - most, z0 = Math.floor(from.z) - most, start = most * wide + most;
  const cameFrom = new Int32Array(wide * wide).fill(-1), steps = new Int32Array(wide * wide), done = new Uint8Array(wide * wide), at = (i: number): Spot => ({ x: x0 + i % wide + 0.5, z: z0 + Math.floor(i / wide) + 0.5 });
  const off = (i: number) => Math.hypot(x0 + i % wide + 0.5 - to.x, z0 + Math.floor(i / wide) + 0.5 - to.z);
  // Tiles that lead toward the place come first, so that it seldom has to look at the whole land around. The way it finds is still a shortest one.
  const goalX = Math.floor(to.x) - x0, goalZ = Math.floor(to.z) - z0;
  let toward = [start], aside: number[] = [], best = start, least = off(start);
  cameFrom[start] = start;
  for (;;) {
    if (!toward.length) { if (!aside.length) break; toward = aside.reverse(); aside = []; }
    const i = toward.pop()!;
    if (done[i]) continue;
    done[i] = 1;
    const a = i === start ? from : at(i), column = i % wide, row = Math.floor(i / wide), gap = off(i);
    if (gap < least) { best = i; least = gap; }
    if (least <= 0.75) break;
    for (const [dx, dz] of SIDES) {
      const c = column + dx, r = row + dz, next = r * wide + c;
      if (c < 0 || c >= wide || r < 0 || r >= wide || done[next] || cameFrom[next] === BLOCKED || (cameFrom[next] !== -1 && steps[next]! <= steps[i]! + 1)) continue;
      const b = at(next);
      if (cameFrom[next] === -1 && !land.isFree(b.x, b.z)) { cameFrom[next] = BLOCKED; continue; }
      if (!straight(land, a, b)) continue;
      cameFrom[next] = i; steps[next] = steps[i]! + 1;
      (Math.abs(c - goalX) + Math.abs(r - goalZ) < Math.abs(column - goalX) + Math.abs(row - goalZ) ? toward : aside).push(next);
    }
  }
  // The furthest step of the way that it can walk to without a turn.
  let step = best;
  while (step !== start && cameFrom[step] !== start && !straight(land, from, at(step))) step = cameFrom[step]!;
  if (step === start) return to;
  return least <= 0.75 ? at(step) : { ...at(step), short: true, left: least };
}
