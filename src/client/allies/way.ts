// The way around fences, water and cliffs, for players that the computer plays.
import type { Land } from '../../rules/land';

interface Spot { x: number; z: number }
const STEP = 0.5, TURNS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** Whether somebody can walk straight there. */
export function isStraight(land: Land, from: Spot, to: Spot): boolean {
  const long = Math.hypot(to.x - from.x, to.z - from.z), parts = Math.ceil(long / 0.15);
  for (let i = 1; i < parts; i++) if (!land.canWalk(from.x + (to.x - from.x) * i / parts, from.z + (to.z - from.z) * i / parts)) return false;
  return true;
}
/** Where somebody can turn up next to a person: only where one could walk straight to them, never past a wall or down a cliff. */
export function beside(land: Land, { x, z }: Spot, nth: number): Spot {
  for (const [a, b] of [[1.4, 1], [-1.4, 1], [1.4, -0.6], [-1.4, -0.6], [0, 1.4], [0, -1.4], [0.8, 0], [-0.8, 0]] as const) { const at = { x: x + (nth % 2 ? a : -a), z: z + b }; if (land.isFree(at.x, at.z) && isStraight(land, { x, z }, at)) return at; }
  return { x, z };
}
/** Where to go first on the shortest way to within `near` of a spot, or null when there is none nearby. It is as far along that way as one can walk straight. */
export function wayTo(land: Land, from: Spot, to: Spot, near: number, most = 6000): Spot | null {
  // Steps are counted from far outside the land, because half of it lies below 0.
  const key = (i: number, j: number) => (i + 5000) * 10_000 + j + 5000, iOf = (k: number) => Math.floor(k / 10_000) - 5000, jOf = (k: number) => k % 10_000 - 5000, spot = (k: number): Spot => ({ x: iOf(k) * STEP, z: jOf(k) * STEP }), first = key(Math.round(from.x / STEP), Math.round(from.z / STEP));
  const back = new Map<number, number>([[first, -1]]), queue = [first], free = (i: number, j: number) => land.canWalk(i * STEP, j * STEP);
  for (let head = 0; head < queue.length && head < most; head++) {
    const now = queue[head]!, i = iOf(now), j = jOf(now);
    if (Math.hypot(i * STEP - to.x, j * STEP - to.z) < near) {
      const path = [now];
      for (let at = back.get(now)!; at !== -1; at = back.get(at)!) path.push(at);
      // The first of them is the spot that one is on.
      return spot(path.slice(0, -1).find((k, n) => n >= path.length - 2 || (path.length - n < 14 && isStraight(land, from, spot(k)))) ?? now);
    }
    for (const [di, dj] of TURNS) {
      const k = key(i + di, j + dj);
      if (back.has(k) || !free(i + di, j + dj) || (di && dj && !(free(i + di, j) && free(i, j + dj)))) continue;
      back.set(k, now); queue.push(k);
    }
  }
  return null;
}
