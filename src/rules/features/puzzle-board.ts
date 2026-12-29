// The fence puzzle: a garden of raised beds, with furrows between them where a fence can stand.
// You draw one fence from the start post to the chest, or to the striped post in the two small gardens that come first. It never touches itself, and it must keep every mouse from every seed.
// A drawn fence is a list of corners, beginning at the start post.

import type { Cave } from '../cave';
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
  /** Two beds with a little portal in each. Mice go in at one and come out at the other, whatever fence is between them. */
  tunnel?: readonly [number, number];
  /** The beds of a thistlehog and of its little one. The fence must leave them a way to each other. They are too big for the portals. */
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

/** The last one, with the chest: a step up from the second, and no more. Only one fence works. tests/puzzle.test.ts checks that. The harder one that lay here before is `more-3` in more-gardens.json. */
export const GLEN: Board = {
  at: [[599,497],[638,624],[496,740],[323,738],[293,512],[962,575],[963,435],[624,303],[932,324],[568,963],[219,873],[36,546],[476,248],[456,35],[726,92],[143,199],[311,330],[783,872]],
  lines: [
    { a: 0, b: 1, via: [[608,564]], sides: [0,1] },
    { a: 1, b: 2, via: [[576,693]], sides: [0,11] },
    { a: 2, b: 3, via: [[410,732]], sides: [0,3] },
    { a: 3, b: 4, via: [[296,627]], sides: [0,4] },
    { a: 0, b: 4, via: [[447,521]], sides: [0,10] },
    { a: 1, b: 5, via: [[802,615]], sides: [1,7] },
    { a: 0, b: 6, via: [[777,444]], sides: [1,2] },
    { a: 5, b: 6, via: [[968,500]], sides: [1,-1] },
    { a: 7, b: 8, via: [[779,297]], sides: [2,9] },
    { a: 6, b: 8, via: [[945,355]], sides: [2,-1] },
    { a: 0, b: 7, via: [[600,398]], sides: [2,10] },
    { a: 9, b: 10, via: [[500,968],[427,962],[355,945],[288,917]], sides: [3,-1] },
    { a: 3, b: 10, via: [[285,816]], sides: [3,4] },
    { a: 2, b: 9, via: [[543,848]], sides: [3,11] },
    { a: 10, b: 11, via: [[169,831],[121,775],[83,712],[55,645]], sides: [4,-1] },
    { a: 4, b: 11, via: [[161,505]], sides: [4,6] },
    { a: 12, b: 13, via: [[446,143]], sides: [5,8] },
    { a: 13, b: 14, via: [[500,32],[573,38],[645,55]], sides: [5,-1] },
    { a: 7, b: 14, via: [[681,200]], sides: [5,9] },
    { a: 7, b: 12, via: [[548,280]], sides: [5,10] },
    { a: 11, b: 15, via: [[32,500],[38,427],[55,355],[83,288],[121,225]], sides: [6,-1] },
    { a: 15, b: 16, via: [[216,278]], sides: [6,8] },
    { a: 4, b: 16, via: [[306,421]], sides: [6,10] },
    { a: 5, b: 17, via: [[945,645],[917,712],[879,775],[831,831]], sides: [7,-1] },
    { a: 1, b: 17, via: [[734,734]], sides: [7,11] },
    { a: 13, b: 15, via: [[355,55],[288,83],[225,121],[169,169]], sides: [8,-1] },
    { a: 12, b: 16, via: [[397,295]], sides: [8,10] },
    { a: 8, b: 14, via: [[917,288],[879,225],[831,169],[775,121]], sides: [9,-1] },
    { a: 9, b: 17, via: [[645,945],[712,917]], sides: [11,-1] },
  ],
  beds: [
    { loop: [0,1,2,3,4], middle: [418, 620] },
    { loop: [5,1,0,6], middle: [772, 526] },
    { loop: [7,8,6,0], middle: [760, 373] },
    { loop: [9,10,3,2], middle: [416, 858] },
    { loop: [10,11,4,3], middle: [183, 679] },
    { loop: [12,13,14,7], middle: [591, 154] },
    { loop: [11,15,16,4], middle: [171, 401] },
    { loop: [5,17,1], middle: [812, 701] },
    { loop: [15,13,12,16], middle: [346, 177] },
    { loop: [14,8,7], middle: [779, 232] },
    { loop: [0,4,16,12,7], middle: [454, 395] },
    { loop: [17,9,2,1], middle: [631, 789] },
  ],
  start: 11, end: 6, seeds: [6,7,2], mice: [3,4,1],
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
  /** An old puzzle, which a sign brings out of the ground and which opens a cave. Only where the land has it, see gardensOf. */
  cave?: Cave;
  /** The one garden of the first trail: its flag is there once Wim's lantern is lit. */
  lesson?: true;
}
/** In the order they are solved. The first lies by the road, and the way from each to the next is in grove.ts. The flag that you draw with stands in the first unsolved one, and hops on to the next. */
export const GARDENS: readonly Garden[] = [
  { id: 'first', board: FIRST, x: 71.8, z: 48, wide: 3.6, deep: 3.8, chest: false },
  { id: 'pen', board: SECOND, x: 82.9, z: 39.4, wide: 5, deep: 5, chest: false },
  { id: 'glen', board: GLEN, x: CLEARING.x, z: CLEARING.z, wide: 6.6, deep: 6.6, chest: true },
];
/** Gardens of earlier versions that some saved worlds still have, and what lies there now. Whoever solved the old one has solved the new one. */
export const REPLACED: { readonly [id: string]: string } = { second: 'pen', thicket: 'glen', grove: 'glen' };
/** How far the garden reaches from its middle. */
export const reachOf = ({ wide, deep }: Garden) => Math.max(wide, deep) / 2;
/** How near someone has to come before the view moves in, and to stay to keep it there. You see the last garden from far out until you are beside it. */
/** Beside the old puzzle with a sign, the view is there from the sign on, so that you can read it. */
export const nearEnough = (garden: Garden, here: boolean) => reachOf(garden) + (garden.cave ? (here ? 3.6 : 3.2) : garden.chest ? (here ? 1.7 : 1.3) : here ? 2.2 : 1.6);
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
