// The fence puzzle: a garden of raised beds, with furrows between them where a fence can stand.
// You draw one fence from the start post to the chest, or to the striped post in the two small gardens that come first. It never touches itself, and it must keep every mouse from every seed.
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

/** The first garden: one mouse, one seed, and most fences work. It only shows how to draw one. */
export const FIRST: Board = {
  at: [[480,930],[520,85],[420,640],[585,390],[95,590],[905,455]],
  lines: [
    { a: 0, b: 4, via: [[270,885],[130,760]], sides: [0,-1] },
    { a: 1, b: 4, via: [[270,130],[120,330]], sides: [1,-1] },
    { a: 0, b: 5, via: [[720,890],[875,710]], sides: [2,-1] },
    { a: 1, b: 5, via: [[740,110],[880,260]], sides: [3,-1] },
    { a: 0, b: 2, via: [[425,790]], sides: [0,2] },
    { a: 2, b: 3, via: [[520,525]], sides: [1,2] },
    { a: 1, b: 3, via: [[585,235]], sides: [1,3] },
    { a: 2, b: 4, via: [[260,585]], sides: [0,1] },
    { a: 3, b: 5, via: [[745,455]], sides: [2,3] },
  ],
  beds: [
    { loop: [0,4,2], middle: [300, 735] },
    { loop: [4,1,3,2], middle: [330, 375] },
    { loop: [0,2,3,5], middle: [660, 650] },
    { loop: [1,5,3], middle: [725, 270] },
  ],
  start: 0, end: 1, seeds: [1], mice: [2],
};

/** The second: small, but only one fence works. It shows what the fence is for. */
export const SECOND: Board = {
  at: [[63,637],[104,222],[270,303],[307,562],[651,62],[698,542],[976,520],[706,937],[362,939]],
  lines: [
    { a: 0, b: 1, via: [[64,585],[61,466],[45,385],[48,318],[76,258]], sides: [0,-1] },
    { a: 1, b: 2, via: [[175,270]], sides: [0,6] },
    { a: 2, b: 3, via: [[311,432]], sides: [0,1] },
    { a: 0, b: 3, via: [[185,613]], sides: [0,5] },
    { a: 2, b: 4, via: [[470,205]], sides: [1,6] },
    { a: 4, b: 5, via: [[621,297]], sides: [1,2] },
    { a: 3, b: 5, via: [[502,551]], sides: [1,4] },
    { a: 4, b: 6, via: [[709,85],[767,125],[815,160],[850,197],[877,241],[902,296],[935,362],[969,444]], sides: [2,-1] },
    { a: 5, b: 6, via: [[836,545]], sides: [2,3] },
    { a: 5, b: 7, via: [[690,736]], sides: [3,4] },
    { a: 6, b: 7, via: [[972,563],[954,646],[936,718],[908,783],[867,841],[813,891],[753,926]], sides: [3,-1] },
    { a: 7, b: 8, via: [[615,936],[532,933],[413,943]], sides: [4,-1] },
    { a: 3, b: 8, via: [[350,749]], sides: [4,5] },
    { a: 0, b: 8, via: [[81,740],[107,799],[136,846],[169,879],[211,901],[265,918]], sides: [5,-1] },
    { a: 1, b: 4, via: [[170,148],[226,100],[287,64],[356,45],[439,35],[558,26]], sides: [6,-1] },
  ],
  beds: [
    { loop: [0,1,2,3], middle: [181, 430] },
    { loop: [3,2,4,5], middle: [470, 390] },
    { loop: [5,4,6], middle: [797, 398] },
    { loop: [7,5,6], middle: [818, 672] },
    { loop: [7,8,3,5], middle: [523, 758] },
    { loop: [8,0,3], middle: [215, 738] },
    { loop: [2,1,4], middle: [344, 154] },
  ],
  start: 8, end: 4, seeds: [5,6], mice: [4,0],
};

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

// ---- where they lie ----
export interface Garden {
  /** Saved in the `board` of its thing, so never rename one. */
  id: string;
  board: Board;
  /** Its middle on the land called forest-1, and its size across and down the screen, in tiles. */
  x: number; z: number; wide: number; deep: number;
  /** Whether its fence ends at a chest. */
  chest: boolean;
}
/** In the order they are solved. The first lies by the road, and the way from each to the next is in grove.ts. The flag that you draw with stands in the first unsolved one, and hops on to the next. */
export const GARDENS: readonly Garden[] = [
  { id: 'first', board: FIRST, x: 71.8, z: 48, wide: 3.6, deep: 3.8, chest: false },
  { id: 'second', board: SECOND, x: 82.9, z: 39.4, wide: 4.2, deep: 4, chest: false },
  { id: 'thicket', board: THICKET, x: 95, z: 36.4, wide: 7, deep: 7.6, chest: true },
];
/** How far the garden reaches from its middle. */
export const reachOf = ({ wide, deep }: Garden) => Math.max(wide, deep) / 2;
// Right and down on the screen, along the ground, because the camera looks at the land turned by 42 degrees.
const RIGHT = [0.7431, -0.6691] as const, DOWN = [0.6691, 0.7431] as const;
export function toLand(garden: Garden, [x, y]: Point) {
  const across = (x / 1000 - 0.5) * garden.wide, down = (y / 1000 - 0.5) * garden.deep;
  return { x: garden.x + across * RIGHT[0] + down * DOWN[0], z: garden.z + across * RIGHT[1] + down * DOWN[1] };
}
export function toBoard(garden: Garden, x: number, z: number): [number, number] {
  const dx = x - garden.x, dz = z - garden.z;
  return [((dx * RIGHT[0] + dz * RIGHT[1]) / garden.wide + 0.5) * 1000, ((dx * DOWN[0] + dz * DOWN[1]) / garden.deep + 0.5) * 1000];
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

/** A finished fence that lets a mouse through loses its last stretch, so that you see it can be undone. */
export const pulledBack = (fence: readonly number[]) => fence.slice(0, -1);

/** Saved as text, because a thing's state is flat. */
export const fenceText = (fence: readonly number[]) => fence.join(' ');
export function readFence(board: Board, text: unknown): number[] {
  const fence = String(text).split(' ').map(Number);
  if (!isFence(board, fence)) return [board.start];
  return isFinished(board, fence) && raids(board, fence).length ? pulledBack(fence) : fence;
}
