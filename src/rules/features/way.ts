// Finding a way around trees, rocks, water and walls, for enemies that chase someone far.
import type { Land } from '../land';

interface Spot { x: number; z: number }

/** Whether someone can walk there in a straight line. */
export function straight(land: Land, from: Spot, to: Spot): boolean {
  const long = Math.hypot(to.x - from.x, to.z - from.z), parts = Math.ceil(long / 0.3);
  for (let i = 1; i < parts; i++) if (!land.isFree(from.x + (to.x - from.x) * i / parts, from.z + (to.z - from.z) * i / parts)) return false;
  return true;
}

/** Where to walk first to get to a place, or as near to it as one can. It looks no further than `most` tiles from the start. */
export function wayAround(land: Land, from: Spot, to: Spot, most = 30): Spot {
  if (straight(land, from, to)) return to;
  const wide = most * 2 + 1, x0 = Math.floor(from.x) - most, z0 = Math.floor(from.z) - most, start = most * wide + most;
  const cameFrom = new Int32Array(wide * wide).fill(-1), at = (i: number): Spot => ({ x: x0 + i % wide + 0.5, z: z0 + Math.floor(i / wide) + 0.5 });
  const off = (i: number) => Math.hypot(at(i).x - to.x, at(i).z - to.z);
  const queue = [start];
  let best = start;
  cameFrom[start] = start;
  for (let n = 0; n < queue.length && off(best) > 0.75; n++) {
    const i = queue[n]!, a = i === start ? from : at(i), column = i % wide, row = Math.floor(i / wide);
    if (off(i) < off(best)) best = i;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const next = i + dz * wide + dx;
      if (column + dx < 0 || column + dx >= wide || row + dz < 0 || row + dz >= wide || cameFrom[next] !== -1) continue;
      const b = at(next);
      if (!land.isFree(b.x, b.z) || !straight(land, a, b)) continue;
      cameFrom[next] = i; queue.push(next);
    }
  }
  // The furthest step of the way that it can walk to without a turn.
  let step = best;
  while (step !== start && cameFrom[step] !== start && !straight(land, from, at(step))) step = cameFrom[step]!;
  return step === start ? to : at(step);
}
