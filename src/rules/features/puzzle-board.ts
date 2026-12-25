// The fence puzzle: a garden of raised beds, with furrows between them where a fence can stand.
// You draw one fence from the start post to the chest. It never touches itself, and it must keep every mouse from every seed.
// A drawn fence is a list of corners, beginning at the start post.

type Point = readonly [x: number, y: number];
export interface Board {
  /** Corners, where furrows meet. The board is 1000 wide and 1000 deep. */
  at: readonly Point[];
  /** Furrows. sides are the beds left and right of it, or -1 outside the garden. */
  lines: readonly { a: number; b: number; via: readonly Point[]; sides: readonly [number, number] }[];
  beds: readonly { loop: readonly number[]; middle: Point }[];
  start: number; end: number;
  /** The beds they are in. */
  seeds: readonly number[]; mice: readonly number[];
}

/** Found by a search and checked in tests/puzzle.test.ts: it has exactly one answer. */
export const THICKET: Board = {
  at: [[753,370],[637,448],[462,343],[717,89],[981,549],[670,634],[321,941],[75,559],[354,634],[382,816],[235,355],[807,883],[189,133],[312,63],[596,923],[558,809]],
  lines: [
    { a: 0, b: 1, via: [[692,401]], sides: [0,1] },
    { a: 1, b: 2, via: [[553,382]], sides: [0,12] },
    { a: 2, b: 3, via: [[599,196]], sides: [0,10] },
    { a: 0, b: 3, via: [[758,234]], sides: [0,11] },
    { a: 4, b: 5, via: [[825,585]], sides: [1,4] },
    { a: 1, b: 5, via: [[675,539]], sides: [1,12] },
    { a: 0, b: 4, via: [[863,480]], sides: [1,11] },
    { a: 6, b: 7, via: [[278,935],[218,919],[164,891],[117,847],[81,790],[64,723],[66,648]], sides: [2,-1] },
    { a: 7, b: 8, via: [[206,641]], sides: [2,3] },
    { a: 8, b: 9, via: [[341,730]], sides: [2,7] },
    { a: 6, b: 9, via: [[364,884]], sides: [2,6] },
    { a: 7, b: 10, via: [[162,478]], sides: [3,9] },
    { a: 2, b: 10, via: [[348,357]], sides: [3,5] },
    { a: 2, b: 8, via: [[403,481]], sides: [3,12] },
    { a: 4, b: 11, via: [[956,657],[918,728],[882,790],[848,842]], sides: [4,-1] },
    { a: 5, b: 11, via: [[724,758]], sides: [4,8] },
    { a: 12, b: 13, via: [[264,80]], sides: [5,-1] },
    { a: 2, b: 13, via: [[409,195]], sides: [5,10] },
    { a: 10, b: 12, via: [[202,249]], sides: [5,9] },
    { a: 6, b: 14, via: [[430,954],[548,936]], sides: [6,-1] },
    { a: 9, b: 15, via: [[470,815]], sides: [6,7] },
    { a: 14, b: 15, via: [[576,867]], sides: [6,8] },
    { a: 5, b: 8, via: [[520,617]], sides: [7,12] },
    { a: 5, b: 15, via: [[590,711]], sides: [7,8] },
    { a: 11, b: 14, via: [[760,904],[700,912]], sides: [8,-1] },
    { a: 7, b: 12, via: [[57,444],[53,364],[70,301],[94,248],[122,203],[158,160]], sides: [9,-1] },
    { a: 3, b: 13, via: [[618,28],[536,28],[417,46]], sides: [10,-1] },
    { a: 3, b: 4, via: [[802,151],[853,198],[895,248],[924,306],[943,373],[964,454]], sides: [11,-1] },
  ],
  beds: [
    { loop: [0,1,2,3], middle: [646, 305] },
    { loop: [4,5,1,0], middle: [757, 506] },
    { loop: [6,7,8,9], middle: [216, 767] },
    { loop: [7,10,2,8], middle: [275, 511] },
    { loop: [4,11,5], middle: [814, 701] },
    { loop: [12,13,2,10], middle: [309, 239] },
    { loop: [14,6,9,15], middle: [465, 881] },
    { loop: [9,8,5,15], middle: [445, 721] },
    { loop: [11,14,15,5], middle: [662, 826] },
    { loop: [7,12,10], middle: [141, 349] },
    { loop: [13,3,2], middle: [504, 140] },
    { loop: [0,3,4], middle: [845, 337] },
    { loop: [2,1,5,8], middle: [522, 503] },
  ],
  start: 6, end: 4, seeds: [3,10,8], mice: [0,2,12],
};

// ---- where it lies ----
/** Beside the road, a little way from where people arrive. The spot fits the land called forest-1. */
export const GARDEN = { x: 73, z: 49.5, wide: 7, deep: 7.6 } as const;
// Right and down on the screen, along the ground, because the camera looks at the land turned by 42 degrees.
const RIGHT = [0.7431, -0.6691] as const, DOWN = [0.6691, 0.7431] as const;
export function toLand([x, y]: Point) {
  const across = (x / 1000 - 0.5) * GARDEN.wide, down = (y / 1000 - 0.5) * GARDEN.deep;
  return { x: GARDEN.x + across * RIGHT[0] + down * DOWN[0], z: GARDEN.z + across * RIGHT[1] + down * DOWN[1] };
}
export function toBoard(x: number, z: number): [number, number] {
  const dx = x - GARDEN.x, dz = z - GARDEN.z;
  return [((dx * RIGHT[0] + dz * RIGHT[1]) / GARDEN.wide + 0.5) * 1000, ((dx * DOWN[0] + dz * DOWN[1]) / GARDEN.deep + 0.5) * 1000];
}

// ---- rules ----
export const lineBetween = (board: Board, a: number, b: number) => board.lines.findIndex(l => (l.a === a && l.b === b) || (l.a === b && l.b === a));

/** The corners the fence may go to next. */
export function nextCorners(board: Board, fence: readonly number[]): number[] {
  const tip = fence.at(-1)!;
  if (tip === board.end) return [];
  return board.lines.flatMap(l => (l.a === tip ? [l.b] : l.b === tip ? [l.a] : [])).filter(c => !fence.includes(c));
}
/** Whether something that a browser sent, or a save held, is a fence that can stand here. */
export function isFence(board: Board, fence: unknown): fence is number[] {
  return Array.isArray(fence) && fence.length <= board.at.length && fence[0] === board.start
    && fence.every((c, i) => i === 0 || nextCorners(board, fence.slice(0, i)).includes(c));
}
export const isFinished = (board: Board, fence: readonly number[]) => fence.at(-1) === board.end;

export interface Raid { mouse: number; seed: number; /** Bed by bed, with the furrow it crosses into each. */ way: { bed: number; line: number }[] }
/** Each mouse that can reach a seed, with its shortest way there. None means that every seed is safe. */
export function raids(board: Board, fence: readonly number[]): Raid[] {
  const fenced = new Set(fence.slice(1).map((c, i) => lineBetween(board, fence[i]!, c))), found: Raid[] = [];
  board.mice.forEach((home, mouse) => {
    const from = new Map<number, { bed: number; line: number } | null>([[home, null]]), queue = [home];
    for (const bed of queue) {
      if (board.seeds.includes(bed)) {
        const way: Raid['way'] = [];
        for (let at = bed, step = from.get(at); step; at = step.bed, step = from.get(at)) way.unshift({ bed: at, line: step.line });
        found.push({ mouse, seed: board.seeds.indexOf(bed), way });
        return;
      }
      board.lines.forEach(({ sides: [p, q] }, line) => {
        const to = p === bed ? q : q === bed ? p : -1;
        if (to >= 0 && !fenced.has(line) && !from.has(to)) { from.set(to, { bed, line }); queue.push(to); }
      });
    }
  });
  return found;
}
/** Every fence from the start post to the chest. */
export function* allFences(board: Board, fence: number[] = [board.start]): Generator<number[]> {
  if (isFinished(board, fence)) { yield fence; return; }
  for (const corner of nextCorners(board, fence)) yield* allFences(board, [...fence, corner]);
}

/** Saved as text, because a thing's state is flat. */
export const fenceText = (fence: readonly number[]) => fence.join(' ');
export function readFence(board: Board, text: unknown): number[] {
  const fence = String(text).split(' ').map(Number);
  return isFence(board, fence) ? fence : [board.start];
}
