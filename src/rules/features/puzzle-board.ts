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
  /** Two beds with a hole in each, and a tunnel between them that mice run through under any fence. */
  tunnel?: readonly [number, number];
  /** The beds of a thistlehog and of its little one. The fence must leave them a way to each other. They are too big for the tunnel. */
  hogs?: readonly [parent: number, child: number];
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

/** The last one, with the chest. A search found it: only one fence works, and it can be reasoned out by ruling out one stretch at a time. tests/puzzle.test.ts checks that it has exactly one answer. */
export const GROVE: Board = {
  at: [[949,608],[872,803],[738,768],[785,587],[670,496],[470,418],[445,272],[535,219],[676,308],[65,521],[75,295],[233,299],[294,392],[212,508],[527,694],[407,568],[310,60],[520,22],[318,190],[312,808],[232,714],[276,600],[757,123],[677,948],[539,933],[932,358],[304,932],[88,784]],
  lines: [
    { a: 0, b: 1, via: [[924,717]], sides: [0,-1] },
    { a: 1, b: 2, via: [[813,772]], sides: [0,18] },
    { a: 2, b: 3, via: [[747,675]], sides: [0,12] },
    { a: 0, b: 3, via: [[863,604]], sides: [0,15] },
    { a: 4, b: 5, via: [[575,432]], sides: [1,3] },
    { a: 5, b: 6, via: [[477,343]], sides: [1,17] },
    { a: 6, b: 7, via: [[494,248]], sides: [1,4] },
    { a: 7, b: 8, via: [[605,257]], sides: [1,6] },
    { a: 4, b: 8, via: [[699,406]], sides: [1,8] },
    { a: 9, b: 10, via: [[73,469],[75,386]], sides: [2,-1] },
    { a: 10, b: 11, via: [[155,307]], sides: [2,10] },
    { a: 11, b: 12, via: [[259,349]], sides: [2,17] },
    { a: 12, b: 13, via: [[254,447]], sides: [2,13] },
    { a: 9, b: 13, via: [[142,504]], sides: [2,11] },
    { a: 4, b: 14, via: [[573,577]], sides: [3,12] },
    { a: 14, b: 15, via: [[473,620]], sides: [3,5] },
    { a: 5, b: 15, via: [[431,492]], sides: [3,13] },
    { a: 16, b: 17, via: [[430,29]], sides: [4,-1] },
    { a: 7, b: 17, via: [[501,121]], sides: [4,6] },
    { a: 6, b: 18, via: [[380,230]], sides: [4,17] },
    { a: 16, b: 18, via: [[323,123]], sides: [4,10] },
    { a: 14, b: 19, via: [[427,767]], sides: [5,16] },
    { a: 19, b: 20, via: [[279,756]], sides: [5,9] },
    { a: 20, b: 21, via: [[250,655]], sides: [5,11] },
    { a: 15, b: 21, via: [[341,587]], sides: [5,13] },
    { a: 17, b: 22, via: [[632,57],[700,93]], sides: [6,-1] },
    { a: 8, b: 22, via: [[683,207]], sides: [6,14] },
    { a: 23, b: 24, via: [[622,947]], sides: [7,-1] },
    { a: 14, b: 24, via: [[520,813]], sides: [7,16] },
    { a: 2, b: 14, via: [[635,717]], sides: [7,12] },
    { a: 2, b: 23, via: [[697,858]], sides: [7,18] },
    { a: 3, b: 4, via: [[716,562]], sides: [8,12] },
    { a: 8, b: 25, via: [[804,334]], sides: [8,14] },
    { a: 3, b: 25, via: [[890,481]], sides: [8,15] },
    { a: 26, b: 27, via: [[204,898],[154,870],[117,836]], sides: [9,-1] },
    { a: 20, b: 27, via: [[158,738]], sides: [9,11] },
    { a: 19, b: 26, via: [[291,870]], sides: [9,16] },
    { a: 10, b: 16, via: [[84,251],[115,192],[161,139],[216,96]], sides: [10,-1] },
    { a: 11, b: 18, via: [[274,245]], sides: [10,17] },
    { a: 9, b: 27, via: [[51,588],[53,670],[70,737]], sides: [11,-1] },
    { a: 13, b: 21, via: [[252,545]], sides: [11,13] },
    { a: 5, b: 12, via: [[386,391]], sides: [13,17] },
    { a: 22, b: 25, via: [[805,152],[846,189],[885,237],[926,295]], sides: [14,-1] },
    { a: 0, b: 25, via: [[959,565],[981,446]], sides: [15,-1] },
    { a: 24, b: 26, via: [[422,937]], sides: [16,-1] },
    { a: 1, b: 23, via: [[798,883],[745,924]], sides: [18,-1] },
  ],
  beds: [
    { loop: [0,1,2,3], middle: [834, 691] },
    { loop: [4,5,6,7,8], middle: [565, 339] },
    { loop: [9,10,11,12,13], middle: [169, 399] },
    { loop: [5,4,14,15], middle: [519, 514] },
    { loop: [16,17,7,6,18], middle: [414, 142] },
    { loop: [15,14,19,20,21], middle: [352, 688] },
    { loop: [17,22,8,7], middle: [613, 150] },
    { loop: [23,24,14,2], middle: [616, 814] },
    { loop: [3,4,8,25], middle: [790, 444] },
    { loop: [26,27,20,19], middle: [216, 810] },
    { loop: [10,16,18,11], middle: [195, 220] },
    { loop: [27,9,13,21,20], middle: [155, 608] },
    { loop: [14,4,3,2], middle: [663, 632] },
    { loop: [13,12,5,15,21], middle: [332, 495] },
    { loop: [22,25,8], middle: [780, 243] },
    { loop: [0,3,25], middle: [905, 550] },
    { loop: [24,26,19,14], middle: [435, 854] },
    { loop: [18,6,5,12,11], middle: [337, 302] },
    { loop: [1,23,2], middle: [773, 824] },
  ],
  start: 26, end: 0, seeds: [3,8,9,10,13], mice: [0,12,14,16],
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
  /** Open from the start, whatever else is solved. */
  alone?: true;
}
/** In the order they are solved. The first lies by the road, and the way from each to the next is in grove.ts. The flag that you draw with stands in the first unsolved one, and hops on to the next. */
export const GARDENS: readonly Garden[] = [
  { id: 'first', board: FIRST, x: 71.8, z: 48, wide: 3.6, deep: 3.8, chest: false },
  { id: 'pen', board: SECOND, x: 82.9, z: 39.4, wide: 5, deep: 5, chest: false },
  { id: 'grove', board: GROVE, x: CLEARING.x, z: CLEARING.z, wide: 7.8, deep: 7.8, chest: true },
];
/** Gardens of earlier versions that some saved worlds still have, and what lies there now. */
export const REPLACED: { readonly [id: string]: string } = { second: 'pen', thicket: 'grove' };
/** How far the garden reaches from its middle. */
export const reachOf = ({ wide, deep }: Garden) => Math.max(wide, deep) / 2;
/** How near someone has to come before the view moves in, and to stay to keep it there. You see the last garden from far out until you are beside it. */
export const nearEnough = (garden: Garden, here: boolean) => reachOf(garden) + (garden.chest ? (here ? 1.7 : 1.3) : here ? 2.2 : 1.6);
/** How near someone has to be to draw. The last garden shows as a whole from anywhere in its clearing, so its fence can be drawn from there too, before the view moves in. */
export const drawsFrom = (garden: Garden) => (garden.chest ? CLEARING.reach - 0.3 : nearEnough(garden, true));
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

/** One bed further, with the furrow that is crossed into it, or TUNNEL. */
export interface Stride { bed: number; line: number }
export const TUNNEL = -1;
export interface Raid { mouse: number; seed: number; way: Stride[] }
/** The furrows with a fence. */
const fencedBy = (board: Board, fence: readonly number[]) => new Set(fence.slice(1).map((c, i) => lineBetween(board, fence[i]!, c)));
/** Each mouse that can reach a seed, with its shortest way there. None means that every seed is safe. */
export function raids(board: Board, fence: readonly number[]): Raid[] {
  const fenced = fencedBy(board, fence), found: Raid[] = [];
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
      const [p, q] = board.tunnel ?? [], out = p === bed ? q : q === bed ? p : undefined;
      if (out !== undefined && !from.has(out)) { from.set(out, { bed, line: TUNNEL }); queue.push(out); }
    }
  });
  return found;
}
/** The way of the thistlehog to its little one, past as few fences as can be. `free`: how many strides of it no fence stops. null in a garden without them. */
export function hogWay(board: Board, fence: readonly number[]): { way: Stride[]; free: number } | null {
  if (!board.hogs) return null;
  const fenced = fencedBy(board, fence), [home, child] = board.hogs, best = new Map<number, { cost: number; from: number; line: number }>([[home, { cost: 0, from: -1, line: -1 }]]), todo = new Set([home]);
  while (todo.size) {
    const bed = [...todo].reduce((a, b) => (best.get(b)!.cost < best.get(a)!.cost ? b : a)), { cost } = best.get(bed)!;
    todo.delete(bed);
    board.lines.forEach(({ sides: [p, q] }, line) => {
      const to = p === bed ? q : q === bed ? p : -1, then = cost + (fenced.has(line) ? 100 : 1);
      if (to >= 0 && then < (best.get(to)?.cost ?? Infinity)) { best.set(to, { cost: then, from: bed, line }); todo.add(to); }
    });
  }
  const way: Stride[] = [];
  for (let bed = child; bed !== home; bed = best.get(bed)!.from) way.unshift({ bed, line: best.get(bed)!.line });
  const stopped = way.findIndex(s => fenced.has(s.line));
  return { way, free: stopped < 0 ? way.length : stopped };
}
/** Whether a finished fence does all it has to: no mouse gets to a seed, and the thistlehogs get to each other. */
export function holds(board: Board, fence: readonly number[]): boolean {
  const hogs = hogWay(board, fence);
  return raids(board, fence).length === 0 && (!hogs || hogs.free === hogs.way.length);
}
/** Every fence from the start post to the chest. */
export function* allFences(board: Board, fence: number[] = [board.start]): Generator<number[]> {
  if (isFinished(board, fence)) { yield fence; return; }
  for (const corner of nextCorners(board, fence)) yield* allFences(board, [...fence, corner]);
}

/** A finished fence that doesn't hold loses its last stretch, so that you see it can be undone. */
export const pulledBack = (fence: readonly number[]) => fence.slice(0, -1);

/** Saved as text, because a thing's state is flat. */
export const fenceText = (fence: readonly number[]) => fence.join(' ');
export function readFence(board: Board, text: unknown): number[] {
  const fence = String(text).split(' ').map(Number);
  if (!isFence(board, fence)) return [board.start];
  return isFinished(board, fence) && !holds(board, fence) ? pulledBack(fence) : fence;
}
