// The fence puzzle: a garden of raised beds, with furrows between them where a fence can stand.
// You draw one fence from the start post to the chest, or to the striped post in the two small gardens that come first. It never touches itself, and it must keep every mouse from every seed.
// A drawn fence is a list of corners, beginning at the start post.

import { CLEARING } from '../grove-land';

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
  /** The bed that an old stump fills. Mice can't get through it. */
  stump?: number;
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

/** The second shows what the fence is for. Only one fence works, and it pens every mouse in, away from the seeds and from the striped post. So nobody can think that mice need a way to either. */
export const SECOND: Board = {
  at: [[63,737],[106,261],[343,380],[286,566],[597,450],[547,297],[881,241],[777,554],[482,671],[807,886],[454,936],[693,717],[497,20],[931,607]],
  lines: [
    { a: 0, b: 1, via: [[39,669],[28,586],[57,468],[83,385],[94,314]], sides: [0,-1] },
    { a: 1, b: 2, via: [[229,317]], sides: [0,5] },
    { a: 2, b: 3, via: [[315,473]], sides: [0,2] },
    { a: 0, b: 3, via: [[184,657]], sides: [0,4] },
    { a: 4, b: 5, via: [[564,377]], sides: [1,2] },
    { a: 5, b: 6, via: [[706,272]], sides: [1,6] },
    { a: 6, b: 7, via: [[849,396]], sides: [1,8] },
    { a: 4, b: 7, via: [[697,498]], sides: [1,9] },
    { a: 2, b: 5, via: [[441,320]], sides: [2,5] },
    { a: 4, b: 8, via: [[513,550]], sides: [2,9] },
    { a: 3, b: 8, via: [[373,641]], sides: [2,4] },
    { a: 9, b: 10, via: [[766,922],[713,946],[649,946],[569,932]], sides: [3,-1] },
    { a: 8, b: 10, via: [[456,803]], sides: [3,4] },
    { a: 8, b: 11, via: [[588,706]], sides: [3,9] },
    { a: 9, b: 11, via: [[737,814]], sides: [3,7] },
    { a: 0, b: 10, via: [[88,792],[122,836],[167,871],[225,901],[291,926],[365,941]], sides: [4,-1] },
    { a: 1, b: 12, via: [[135,192],[175,140],[226,99],[286,72],[354,51],[437,29]], sides: [5,-1] },
    { a: 5, b: 12, via: [[535,158]], sides: [5,6] },
    { a: 6, b: 12, via: [[866,189],[820,151],[768,121],[708,92],[639,56],[555,24]], sides: [6,-1] },
    { a: 9, b: 13, via: [[853,833],[889,779],[916,719],[929,651]], sides: [7,-1] },
    { a: 7, b: 11, via: [[735,641]], sides: [7,9] },
    { a: 7, b: 13, via: [[846,592]], sides: [7,8] },
    { a: 6, b: 13, via: [[948,297],[972,366],[965,449]], sides: [8,-1] },
  ],
  beds: [
    { loop: [0,1,2,3], middle: [180, 493] },
    { loop: [4,5,6,7], middle: [723, 385] },
    { loop: [3,2,5,4,8], middle: [438, 457] },
    { loop: [9,10,8,11], middle: [606, 823] },
    { loop: [10,0,3,8], middle: [287, 766] },
    { loop: [2,1,12,5], middle: [338, 212] },
    { loop: [12,6,5], middle: [641, 172] },
    { loop: [13,9,11,7], middle: [805, 722] },
    { loop: [13,7,6], middle: [873, 521] },
    { loop: [11,8,4,7], middle: [626, 594] },
  ],
  start: 10, end: 12, seeds: [4,6], mice: [1,3,0],
};

/** The last starts at an old stump in the middle, which mice can't cross. A search found it, and tests/puzzle.test.ts checks that it has exactly one answer. */
export const STUMP: Board = {
  at: [[526,701],[338,640],[420,363],[516,338],[624,523],[655,68],[850,133],[774,238],[499,242],[213,105],[385,59],[287,312],[727,906],[469,966],[882,773],[788,652],[808,465],[961,477],[33,522],[78,328],[195,352],[167,539],[302,937],[106,759],[228,620]],
  lines: [
    { a: 0, b: 1, via: [[432,663]], sides: [0,10] },
    { a: 1, b: 2, via: [[401,504]], sides: [0,14] },
    { a: 2, b: 3, via: [[468,349]], sides: [0,2] },
    { a: 3, b: 4, via: [[601,424]], sides: [0,6] },
    { a: 0, b: 4, via: [[571,618]], sides: [0,15] },
    { a: 5, b: 6, via: [[712,65],[775,77]], sides: [1,-1] },
    { a: 6, b: 7, via: [[805,179]], sides: [1,11] },
    { a: 3, b: 7, via: [[647,314]], sides: [1,6] },
    { a: 3, b: 8, via: [[507,290]], sides: [1,2] },
    { a: 5, b: 8, via: [[588,172]], sides: [1,3] },
    { a: 9, b: 10, via: [[290,79]], sides: [2,-1] },
    { a: 8, b: 10, via: [[443,150]], sides: [2,3] },
    { a: 2, b: 11, via: [[356,330]], sides: [2,14] },
    { a: 9, b: 11, via: [[264,207]], sides: [2,12] },
    { a: 5, b: 10, via: [[555,69],[436,55]], sides: [3,-1] },
    { a: 12, b: 13, via: [[644,958],[562,977]], sides: [4,-1] },
    { a: 0, b: 13, via: [[515,840]], sides: [4,10] },
    { a: 0, b: 12, via: [[610,836]], sides: [4,7] },
    { a: 14, b: 15, via: [[829,716]], sides: [5,7] },
    { a: 15, b: 16, via: [[793,558]], sides: [5,15] },
    { a: 16, b: 17, via: [[885,466]], sides: [5,11] },
    { a: 14, b: 17, via: [[912,701],[921,635],[937,553]], sides: [5,-1] },
    { a: 7, b: 16, via: [[814,349]], sides: [6,11] },
    { a: 4, b: 16, via: [[718,480]], sides: [6,15] },
    { a: 12, b: 14, via: [[768,878],[818,840]], sides: [7,-1] },
    { a: 0, b: 15, via: [[655,663]], sides: [7,15] },
    { a: 18, b: 19, via: [[64,417]], sides: [8,-1] },
    { a: 19, b: 20, via: [[137,322]], sides: [8,12] },
    { a: 20, b: 21, via: [[181,444]], sides: [8,14] },
    { a: 18, b: 21, via: [[96,534]], sides: [8,13] },
    { a: 22, b: 23, via: [[226,897],[174,849],[130,796]], sides: [9,-1] },
    { a: 23, b: 24, via: [[153,675]], sides: [9,13] },
    { a: 1, b: 24, via: [[283,638]], sides: [9,14] },
    { a: 1, b: 22, via: [[326,789]], sides: [9,10] },
    { a: 13, b: 22, via: [[360,952]], sides: [10,-1] },
    { a: 6, b: 17, via: [[907,215],[940,279],[967,351],[972,434]], sides: [11,-1] },
    { a: 9, b: 19, via: [[141,152],[106,201],[86,262]], sides: [12,-1] },
    { a: 11, b: 20, via: [[235,323]], sides: [12,14] },
    { a: 18, b: 23, via: [[31,617],[58,684]], sides: [13,-1] },
    { a: 21, b: 24, via: [[192,583]], sides: [13,14] },
  ],
  beds: [
    { loop: [0,1,2,3,4], middle: [506, 514] },
    { loop: [5,6,7,3,8], middle: [707, 161] },
    { loop: [9,10,8,3,2,11], middle: [373, 227] },
    { loop: [10,5,8], middle: [521, 135] },
    { loop: [12,13,0], middle: [573, 901] },
    { loop: [14,15,16,17], middle: [868, 537] },
    { loop: [4,3,7,16], middle: [716, 382] },
    { loop: [14,12,0,15], middle: [718, 772] },
    { loop: [18,19,20,21], middle: [113, 474] },
    { loop: [22,23,24,1], middle: [226, 756] },
    { loop: [13,22,1,0], middle: [422, 792] },
    { loop: [7,6,17,16], middle: [894, 389] },
    { loop: [19,9,11,20], middle: [182, 249] },
    { loop: [23,18,21,24], middle: [111, 610] },
    { loop: [11,2,1,24,21,20], middle: [295, 448] },
    { loop: [0,4,16,15], middle: [702, 577] },
  ],
  start: 1, end: 17, seeds: [7,9,2], mice: [11,10,6,3], stump: 0,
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
  { id: 'pen', board: SECOND, x: 82.9, z: 39.4, wide: 5, deep: 5, chest: false },
  { id: 'stump', board: STUMP, x: CLEARING.x, z: CLEARING.z, wide: 7.8, deep: 7.8, chest: true },
];
/** Gardens of earlier versions that some saved worlds still have, and what lies there now. */
export const REPLACED: { readonly [id: string]: string } = { second: 'pen', thicket: 'stump' };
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
        if (to >= 0 && to !== board.stump && !fenced.has(line) && !from.has(to)) { from.set(to, { bed, line }); queue.push(to); }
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
