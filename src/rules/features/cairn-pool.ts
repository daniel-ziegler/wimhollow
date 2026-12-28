// More cairn puzzles. puzzle-places.ts says where each of them lies, and what it teaches is in teaches.ts.
// All of them were found by trying thousands of random piles. The first person who played the whole pool found those with the crow a step harder than the rest.
import type { Step } from './cairn-stones';

/** One small step for each twist, to come before the first puzzle that has it. */
export const CAIRN_WARMUPS = {
  small: { marks: 2, sizes: 3, spots: [[2, 11, 12], [3, 13, 1], []], small: [2], warmup: true },
  crow: { marks: 2, sizes: 3, spots: [[1, 3], [2, 13], [11, 12]], crow: 0, warmup: true },
} as const satisfies Record<string, Step>;

/** Three that lead up to the real ones: 7, 10 and 13 moves at best, where the last of STEPS takes 18. */
export const CAIRN_EASY: readonly Step[] = [
  { marks: 2, sizes: 3, spots: [[2, 11], [12, 3], [13, 1]] },
  { marks: 3, sizes: 3, spots: [[22, 13, 11], [12, 2], [1, 21], [3, 23]] },
  { marks: 3, sizes: 3, spots: [[12, 22, 13], [3, 23], [2, 11], [21, 1]] },
];

export const CAIRN_POOL: readonly Step[] = [
  // The rules as they are. First joins that lead the wrong way, then an empty slab beside tall piles, then four marks of three stones.
  { marks: 3, sizes: 4, spots: [[3, 22, 11], [1, 21, 13], [23, 4, 24], [12, 2, 14]] },
  { marks: 3, sizes: 4, spots: [[3, 24, 4, 11, 1], [12, 22, 14, 2], [23, 13, 21], []] },
  { marks: 4, sizes: 3, spots: [[22, 1, 31], [11, 21, 13], [2, 32, 12], [3, 23, 33]] },
  // A small slab: with a stone on it, then empty, then two of them.
  { marks: 3, sizes: 4, spots: [[23, 24, 14, 22], [13, 4, 2, 3], [12, 1, 21], [11]], small: [3] },
  { marks: 3, sizes: 4, spots: [[22, 3, 24, 14], [12, 21, 23, 11], [13, 1, 2, 4], []], small: [3] },
  { marks: 3, sizes: 4, spots: [[3, 14, 23, 1, 24], [2, 11, 13, 21, 22], [12, 4], []], small: [2, 3] },
  // The crow, which makes these a step harder. In the second and third, stones that have locked must be taken apart again.
  { marks: 3, sizes: 4, spots: [[14, 4, 23], [11, 24, 12], [13, 22, 3], [1, 2, 21]], crow: 0 },
  { marks: 3, sizes: 4, spots: [[14, 23, 3], [4, 21, 22], [1, 24, 12], [13, 2, 11]], crow: 3 },
  { marks: 4, sizes: 3, spots: [[33, 1, 12], [22, 23, 13], [21, 31, 3], [32, 2, 11]], crow: 0 },
  // The crow and a small slab.
  { marks: 3, sizes: 4, spots: [[2, 12, 22, 23], [11, 1, 13, 4], [3, 14, 24, 21], []], small: [3], crow: 3 },
];
