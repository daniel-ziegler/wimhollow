// Ground heaped against the stones of a small ruin, so that they settle into it without a hard line. As `earth` in view/ruin/ruin.ts, for any ruin and where it stands.
import { noise } from '../../../rules/forest';

/** What stands in the ground, as boxes seen from above, in hundredths of a tile. */
export type Foot = readonly number[];
const STEP = 0.1;

/** Adds one ruin's ground to a list of points and faces. mound: how high it is heaped. `to` turns a place in the ruin into one in the world. */
export function heap(feet: readonly Foot[], mound: number, seed: number, to: (x: number, z: number) => readonly [number, number], spots: number[], faces: number[]) {
  if (!feet.length) return;
  const boxes = feet.map(f => f.map(v => v / 100)), least = (n: number) => Math.min(...boxes.map(b => b[n]!)), most = (n: number) => Math.max(...boxes.map(b => b[n]!));
  const x0 = least(0) - 1, z0 = least(2) - 1, across = Math.ceil((most(3) + 1 - x0) / STEP), down = Math.ceil((most(5) + 1 - z0) / STEP), first = spots.length / 3, high = new Float32Array(across * down);
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const x = x0 + i * STEP, z = z0 + j * STEP, rough = noise(x * 2.1 + 40, z * 2.1 + 40, 3 + seed), fine = noise(x * 6 + 40, z * 6 + 40, 4);
    let up = Math.min(0.15, (rough - 0.58) * 0.75);
    for (const [ax, ay, az, bx, by, bz] of boxes as [number, number, number, number, number, number][]) {
      const off = Math.hypot(Math.max(ax - x, 0, x - bx), Math.max(az - z, 0, z - bz)), reach = 0.24 + 0.46 * rough;
      if (off < reach) { const t = 1 - off / reach; up = Math.max(up, (0.08 + 0.42 * rough * rough + 0.13 * fine) * Math.min(1, (by - Math.max(0, ay)) * 3.2) * t * t * (3 - 2 * t)); }
    }
    up = up * mound * Math.min(1, Math.max(0, Math.min(i, j, across - 1 - i, down - 1 - j) / 4)) - 0.02;
    high[j * across + i] = up;
    const [a, b] = to(x, z); spots.push(a, up, b);
  }
  for (let j = 0; j < down - 1; j++) for (let i = 0; i < across - 1; i++) {
    const a = j * across + i;
    if ([a, a + 1, a + across, a + across + 1].some(c => high[c]! > 0.001)) { const p = first + a; faces.push(p, p + across, p + 1, p + 1, p + across, p + across + 1); }
  }
}
