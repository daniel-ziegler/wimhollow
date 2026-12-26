// The Boulder Brook since `wide-4`: a river that winds much more, and where people get across it. Old stone bridges, rows of stepping stones and shallow water take turns.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import type { Deck } from './decks';
import { noise } from './forest';
import { along } from './trail';

type Point = readonly [x: number, z: number];
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
const BENDS: readonly Point[] = [
  [292, 382], [280, 388], [268, 384], [256, 392], [258, 406], [270, 414], [272, 428], [258, 436], [242, 434], [230, 444], [236, 458], [248, 466], [244, 480], [228, 482], [218, 494], [226, 507], [242, 508], [256, 508], [262, 520],
  [258, 534], [250, 546], [258, 558], [273, 560], [281, 570], [272, 579], [268, 586], [276.4, 594.3], [285, 602], [286, 614], [274, 622], [266, 634], [274, 646], [290, 648], [300, 660], [294, 674], [280, 678], [270, 690], [278, 704], [288, 716], [280, 730], [276, 742],
];
/** What the river keeps to: the broken bridge, and where the path wades through it. */
const KEPT: readonly Point[] = [[276.4, 594.3], [260, 520]];
const WOUND: readonly Point[] = along(BENDS, 9).map(([x, z]) => {
  const free = Math.min(1, ...KEPT.map(([a, b]) => Math.max(0, length(x - a, z - b) - 4) / 8));
  return [x + (noise(x / 7.5, z / 7.5, 751) - 0.5) * 8 * free, z + (noise(x / 7.5, z / 7.5, 752) - 0.5) * 8 * free];
});
/** The middle of the river from its beginning to its end, about every tile and a half. Smaller bends lie on the larger ones.
 * Every point goes halfway to the middle of the two beside it, a few times, so that no bend is a corner. */
export const COURSE: readonly Point[] = [0, 1, 2].reduce((line: readonly Point[]) => line.map(([x, z], i): Point => { const a = line[i - 1], b = line[i + 1]; return a && b ? [x / 2 + (a[0] + b[0]) / 4, z / 2 + (a[1] + b[1]) / 4] : [x, z]; }), WOUND);
/** How far the water has come at each of those points, in tiles. */
export const RUN: readonly number[] = COURSE.reduce<number[]>((all, [x, z], i) => { const before = COURSE[i - 1]; all.push(before ? all[i - 1]! + length(x - before[0], z - before[1]) : 0); return all; }, []);

/** The two bridges as they are painted, by how they are turned: from left to right on the screen, and up to the right. */
const TURNS = [[0.7431, 0.6691], [0.0528, 0.9986]] as const;
const HALF_LONG = 4.4, HALF_WIDE = 1.05, HUMP = 1.12;
export const bridgeAt = (x: number, z: number, turn: 0 | 1): Deck => ({ x, z, cos: TURNS[turn][0], sin: TURNS[turn][1], long: HALF_LONG, wide: HALF_WIDE, high: HUMP });
export const STONE = { wide: 0.68, high: 0.18, apart: 1.08 } as const;
/** What stops people along the sides of a bridge, at size 1 and as area-solids.json has it. */
export const sidesOf = (turn: 0 | 1): (readonly [x: number, z: number, r: number])[] => {
  const [cos, sin] = TURNS[turn], all: [number, number, number][] = [];
  for (let i = -9; i <= 9; i++) for (const side of [-1.14, 1.14]) all.push([i * 0.4 * cos + side * sin, -i * 0.4 * sin + side * cos, 0.24]);
  return all;
};
/** Spots along the middle of a bridge. */
export const floorOf = (turn: 0 | 1): (readonly [x: number, z: number])[] => Array.from({ length: 9 }, (_, i) => [(i - 4) * 0.95 * TURNS[turn][0], (4 - i) * 0.95 * TURNS[turn][1]]);

export interface Crossing { readonly kind: 'bridge' | 'steps' | 'ford'; readonly x: number; readonly z: number; /** The way the water runs there. */ readonly dx: number; readonly dz: number; readonly turn: 0 | 1 }
const EVERY = 21, ORDER = ['steps', 'bridge', 'ford', 'bridge', 'steps', 'bridge', 'ford'] as const;
/** Every way across. taken: how far something else is that a crossing would be in the way of. */
export function crossings(taken: (x: number, z: number) => number, size: number): Crossing[] {
  const found: Crossing[] = [];
  let next = 0;
  for (let from = 8; from < RUN.at(-1)!; from += EVERY) {
    const kind = ORDER[next % ORDER.length]!;
    let best: Crossing | null = null, least = 9;
    COURSE.forEach(([x, z], i) => {
      const before = COURSE[i - 2], after = COURSE[i + 2];
      if (RUN[i]! < from || RUN[i]! > from + EVERY - 7 || !before || !after || x < 12 || z < 12 || x > size - 12 || z > size - 12 || taken(x, z) < 9) return;
      const long = length(after[0] - before[0], after[1] - before[1]), dx = (after[0] - before[0]) / long, dz = (after[1] - before[1]) / long;
      const bent = (RUN[i + 2]! - RUN[i - 2]!) / long - 1;
      TURNS.forEach(([cos, sin], turn) => {
        // How much of the bridge would run along the water instead of across it.
        const off = bent * 3 + (kind === 'bridge' ? Math.abs(dx * cos - dz * sin) : turn);
        if (off < least) { least = off; best = { kind, x, z, dx, dz, turn: turn as 0 | 1 }; }
      });
    });
    if (!best) continue;
    found.push(kind === 'bridge' && least > 0.36 ? { ...(best as Crossing), kind: 'steps' } : best); next++;
  }
  return found;
}
