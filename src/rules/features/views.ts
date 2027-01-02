// Nothing tall stands between a puzzle or a waystone and the camera. Each time a world starts, this fells the trees and bushes that would hide part of a fence garden or of the cairns.
// What grows in a puzzle or right beside it goes without leaving a stump, in chopping.ts, which asks here what that is.
// So a puzzle can go wherever its ground is free, and nobody has to look for a gap in the treetops first. What is painted ahead (`grand`) can't be felled: tests/rings.test.ts finds a puzzle behind one.
import { hasMender, MENDER_AT, YARN_AT } from '../mender';
import type { Adventure } from '../adventure';
import { GRANDS } from '../areas-map';
import type { Spot } from '../hollow';
import type { Land } from '../land';
import { smallRuinsOn } from '../small-ruins';
import type { Scenery } from '../map';
import { risesOn, signOf } from '../cave';
import { beside, fromMiddle, oldCairns } from './cairns';
import { thingOfOld } from './cave-doors';
import type { Feature } from './feature';
import { ALL_GARDENS, gardensOf } from './puzzle-places';

/** How far up the screen something a tile tall reaches on the ground behind it, because the camera looks 40 degrees down. */
const BEHIND = 1.19;
/** What something hides at size 1: from here to there up the screen from its foot, and this far to each side. An oak's crown is 7.5 tiles high at the top (`oak` in client/view/forest/shapes.ts). */
interface Cover { readonly from: number; readonly to: number; readonly wide: number }
const COVERS: { readonly [K in Scenery['kind']]?: Cover } = {
  oak: { from: 1.5, to: 9.4, wide: 3.3 }, hollowtree: { from: 1, to: 9.6, wide: 3.3 }, bush: { from: -1, to: 2.6, wide: 1.3 },
};
const coverOf = ({ kind, look = 0 }: Scenery): Cover | undefined => (kind === 'grand' && GRANDS[look] ? { from: 0, to: GRANDS[look].tall * BEHIND, wide: GRANDS[look].room * 0.6 } : COVERS[kind]);
const IN_HEDGE = 1.8; // tiles from a bramble
/** Nothing grows this close to a puzzle in worlds with gear, in tiles from the edge of a trunk or rock. */
const APART = 1;
const MOST = 34; // tiles. Nothing hides anything farther away than this

/** Spots all over every puzzle that lies in this world, half a tile apart, and over every small ruin. Up on the mountain the ruins stand where nothing grows. */
export function puzzleGround(adventure: Adventure): { middle: Spot; spots: Spot[] }[] {
  return [...puzzlesOf(adventure), ...ruinGround(adventure.land)];
}
/** Spots all over the waystones, from their feet to their tips (`horn` in client/view/features/waystones.ts), each on the ground that it hides. waystones.ts asks once they stand. */
export const waystoneGround = (adventure: Adventure): Puzzle[] => adventure.thingsOf('waystone').map(({ x, z }) => ({ middle: { x, z }, spots: [-0.8, -0.4, 0, 0.4, 0.8].flatMap(a => [0, 0.5, 1, 1.5, 1.8].map(high => beside({ x, z }, a, -high * BEHIND))) }));
/** Spots all over the great horns of the camps and the board that hangs from each, which shows how hard its camp is (`BOARD` and `callHorn` in client/view/features/isle-shapes.ts). camp-grounds/index.ts asks once they stand. */
export const hornGround = (adventure: Adventure): Puzzle[] => adventure.thingsOf('landmark').filter(t => t.state.look === 'callhorn').map(({ x, z }) => ({ middle: { x, z }, spots: [-1.5, -1.1, -0.7, -0.35, 0, 0.35, 0.7, 1.1, 1.5].flatMap(a => [0, 0.4, 0.8, 1.2, 1.7, 2.2].map(high => beside({ x, z }, a, 0.5 - high * BEHIND))) }));
const ruinGround = ({ map }: Land) => smallRuinsOn(map).filter(r => r.x > 0 && r.z > 0).map(({ x, z, wide, deep }) => {
  const spots: Spot[] = [];
  for (let a = -wide; a <= wide; a += 0.5) for (let d = -deep; d <= deep; d += 0.5) if ((a / wide) ** 2 + (d / deep) ** 2 <= 1) spots.push(beside({ x, z }, a, d));
  return { middle: { x, z }, spots };
});
function puzzlesOf(adventure: Adventure): { middle: Spot; spots: Spot[] }[] {
  const disk = (middle: Spot, wide: number, deep: number, down = 0) => {
    const spots: Spot[] = [];
    for (let a = -wide; a <= wide; a += 0.5) for (let d = -deep; d <= deep; d += 0.5) if ((a / wide) ** 2 + (d / deep) ** 2 <= 1) spots.push(beside(middle, a, d + down));
    return { middle, spots };
  };
  // Where they come out of the ground: the round stone, the cave that comes after it, and the stone with the sign.
  const old = adventure.gear && risesOn(adventure.land.map) ? [...gardensOf(adventure.land.map, true), ...oldCairns(adventure.land.map)] : [];
  if (old.length) return old.flatMap(o => (thingOfOld(adventure, o) ? [{ middle: { x: o.x, z: o.z }, spots: [...disk(o, Math.max(3.1, o.wide / 2 + 0.2), Math.max(2.9, o.deep / 2 + 0.2)).spots, signOf(o)] }] : []));
  return [
    ...adventure.thingsOf('garden').flatMap(t => { const garden = ALL_GARDENS.find(g => g.id === t.state.board); return garden ? [disk(t, garden.wide / 2 + 0.2, garden.deep / 2 + 0.2)] : []; }),
    // The piles, and the finished cairns behind them.
    ...adventure.thingsOf('cairns').map(t => disk(t, 3.4, 2.4, -0.9)),
  ];
}
function covers({ from, to, wide }: Cover, size: number, foot: Spot, spot: Spot) {
  const { across, down } = fromMiddle(spot, foot.x, foot.z);
  // The top of a crown is narrower.
  return down > from * size && down < to * size && Math.abs(across) < wide * size * (down > to * size * 0.85 ? 0.7 : 1);
}
/** What could hide something this close to a place, for asking `isHidden` many times there: a land has many thousand trees. */
export const scenerySeenFrom = ({ map }: Land, { x, z }: Spot, around: number): readonly Scenery[] => map.scenery.filter(s => Math.abs(s.x - x) < MOST + around && Math.abs(s.z - z) < MOST + around && coverOf(s) !== undefined);
/** Whether a treetop or a bush hides something here, this high above the ground, from the camera. */
export function isHidden({ map, felled }: Land, { x, z }: Spot, high = 0, scenery: readonly Scenery[] = map.scenery): boolean {
  const spot = beside({ x, z }, 0, -high * BEHIND);
  return scenery.some(s => {
    if (Math.abs(s.x - x) > MOST || Math.abs(s.z - z) > MOST || felled.has(s.id)) return false;
    const cover = coverOf(s);
    return cover !== undefined && covers(cover, s.size, s, spot);
  });
}
/** The trunk of a tree and the branches that spread above it, as `Cover`. A giant trunk is too wide to go around. */
const trunkOf = ({ kind, look = 0 }: Scenery): readonly Cover[] => {
  if (kind === 'oak' || kind === 'hollowtree') return OAK;
  const own = kind === 'grand' ? GRANDS[look] : undefined;
  return own && own.foot > 0 && own.foot < 1.2 && own.tall > 2 ? [{ from: 0, to: own.tall * BEHIND, wide: own.foot + 0.3 }] : [];
};
const OAK: readonly Cover[] = [{ from: 0, to: 3, wide: 0.8 }, { from: 3, to: 6, wide: 1.9 }];
/** Every tree here whose trunk hides something at this spot, this high above the ground, with how far to the right of the trunk that is on the screen, and how far it has to be to show. */
export function trunksOver(scenery: readonly Scenery[], felled: Land['felled'], { x, z }: Spot, high: number): { across: number; wide: number }[] {
  const spot = beside({ x, z }, 0, -high * BEHIND);
  return scenery.flatMap(s => {
    const trunk = felled.has(s.id) ? undefined : trunkOf(s).find(part => covers(part, s.size, s, spot));
    return trunk ? [{ across: fromMiddle(s, spot.x, spot.z).across, wide: trunk.wide * s.size }] : [];
  });
}
type Puzzle = ReturnType<typeof puzzleGround>[number];
/** A land's scenery in squares, in its own order within each, so that looking around a puzzle doesn't go through a whole land. */
const SQUARE = 32, squares = new WeakMap<readonly Scenery[], Map<number, number[]>>();
/** All that isn't `isFar` from it, in the order of the land. */
function around(scenery: readonly Scenery[], puzzle: Puzzle): Scenery[] {
  const at = (x: number, z: number) => Math.floor(z / SQUARE) * 4096 + Math.floor(x / SQUARE), found: number[] = [], { x, z } = puzzle.middle;
  let all = squares.get(scenery);
  if (!all) { squares.set(scenery, all = new Map()); for (const [i, s] of scenery.entries()) { const key = at(s.x, s.z), there = all.get(key); if (there) there.push(i); else all.set(key, [i]); } }
  for (let b = -MOST; b < MOST + SQUARE; b += SQUARE) for (let a = -MOST; a < MOST + SQUARE; a += SQUARE) for (const i of all.get(at(x + Math.min(a, MOST), z + Math.min(b, MOST))) ?? []) if (!isFar(puzzle, scenery[i]!)) found.push(i);
  return [...new Set(found)].sort((a, b) => a - b).map(i => scenery[i]!);
}
const isFar = ({ middle }: Puzzle, s: Spot) => Math.abs(s.x - middle.x) > MOST || Math.abs(s.z - middle.z) > MOST;
/** Trees of a hedge stay, because without them there would be a gap in it. */
const inHedge = (adventure: Adventure, s: Spot) => adventure.thingsOf('bramble').some(b => Math.hypot(b.x - s.x, b.z - s.z) < IN_HEDGE);
/** From where to where its spots reach on the screen, so that most trees beside or below it are out with one look. */
const frames = new WeakMap<readonly Spot[], { left: number; right: number; top: number; low: number }>();
function frameOf(spots: readonly Spot[]) {
  let frame = frames.get(spots);
  if (!frame) { frame = { left: Infinity, right: -Infinity, top: Infinity, low: -Infinity }; for (const spot of spots) { const { across, down } = fromMiddle(spot, 0, 0); frame.left = Math.min(frame.left, across); frame.right = Math.max(frame.right, across); frame.top = Math.min(frame.top, down); frame.low = Math.max(frame.low, down); } frames.set(spots, frame); }
  return frame;
}
function mayCover({ from, to, wide }: Cover, size: number, foot: Spot, spots: readonly Spot[]) {
  const { left, right, top, low } = frameOf(spots), { across, down } = fromMiddle(foot, 0, 0), room = wide * size + 0.01;
  return low - down > from * size - 0.01 && top - down < to * size + 0.01 && left - across < room && right - across > -room;
}
function isInFront({ spots }: Puzzle, s: Scenery): boolean { const cover = coverOf(s); return cover !== undefined && mayCover(cover, s.size, s, spots) && spots.some(spot => covers(cover, s.size, s, spot)); }
/** How far its farthest spot is from its middle. Most trees are farther away than that, and then nobody has to ask each of a few hundred spots. */
const reaches = new WeakMap<readonly Spot[], number>();
function reachOf(middle: Spot, spots: readonly Spot[]) { let reach = reaches.get(spots); if (reach === undefined) reaches.set(spots, reach = Math.max(0, ...spots.map(spot => Math.hypot(spot.x - middle.x, spot.z - middle.z)))); return reach; }
const isInside = ({ middle, spots }: Puzzle, s: Scenery, apart = APART) => { const room = (s.kind === 'grand' ? (GRANDS[s.look ?? -1]?.foot ?? 0) * s.size : s.radius) + apart; return Math.hypot(middle.x - s.x, middle.z - s.z) < reachOf(middle, spots) + room + 0.01 && spots.some(spot => Math.hypot(spot.x - s.x, spot.z - s.z) < room); };
/** The Mender and her lost yarn. */
export const menderGround = (adventure: Adventure): Puzzle[] => (!hasMender(adventure.land.map) ? [] : [{ ...MENDER_AT, wide: 1.9, tall: 3 }, ...YARN_AT.map(at => ({ ...at, wide: 0.5, tall: 0.8 }))].map(({ x, z, wide, tall }) => ({ middle: { x, z }, spots: [-1, -0.5, 0, 0.5, 1].flatMap(a => [0, 0.25, 0.5, 0.75, 1].map(high => beside({ x, z }, a * wide, -high * tall * BEHIND))) })));
/** Everything that still stands in front of a puzzle, except for trees of a hedge. */
export const inFrontOf = (adventure: Adventure, puzzle: Puzzle): Scenery[] => around(adventure.land.map.scenery, puzzle).filter(s => !adventure.land.felled.has(s.id) && isInFront(puzzle, s) && !inHedge(adventure, s));
/** Everything that grows or lies in a puzzle or right beside it, also what was felled and may have left a stump. Not the trees of a hedge. */
export const insideOf = (adventure: Adventure, puzzle: Puzzle, apart = APART): Scenery[] => around(adventure.land.map.scenery, puzzle).filter(s => isInside(puzzle, s, apart) && !inHedge(adventure, s));
/** All that stood in front of the Mender or her yarn, or where they are, also once it was felled. */
export const beforeMender = (adventure: Adventure): Scenery[] => menderGround(adventure).flatMap(one => around(adventure.land.map.scenery, one).filter(s => (isInFront(one, s) || isInside(one, s, 0.2))));
/** Of a boulder only what reaches well over the board counts: most of them close the ring around a camp. */
const BOULDER: Cover = { from: 0, to: 0.65, wide: 0.35 };
const hidesHorn = (horn: Puzzle, s: Scenery) => !isFar(horn, s) && (isInFront(horn, s) || (s.kind === 'rock' && horn.spots.some(spot => covers(BOULDER, s.size, s, spot))));
/** Takes away what stands or grows in front of the great horns. */
export function clearHorns(adventure: Adventure) {
  for (const horn of hornGround(adventure)) {
    const { x, z } = horn.middle;
    if (adventure.land.beyond(x, z)) continue;
    for (const s of around(adventure.land.map.scenery, horn)) if (s.kind !== 'grand' && hidesHorn(horn, s)) adventure.fell(s.id);
    // Ferns and tall flowers.
    for (const a of [-1.5, 0, 1.5]) for (const down of [0.5, 1.8]) { const spot = beside({ x, z }, a, down); adventure.clearGround(spot.x, spot.z); }
  }
}
/** Whether something that was felled would be in a puzzle or hide one, a waystone or the great horn of a camp, if it grew back. */
export const wouldBlock = (adventure: Adventure, s: Scenery): boolean => puzzleGround(adventure).some(puzzle => !isFar(puzzle, s) && (isInside(puzzle, s) || isInFront(puzzle, s))) || [...waystoneGround(adventure), ...menderGround(adventure)].some(stone => !isFar(stone, s) && isInFront(stone, s)) || hornGround(adventure).some(horn => hidesHorn(horn, s));

export function clearViews(adventure: Adventure, all: readonly Puzzle[]) {
  for (const puzzle of all) if (!adventure.land.beyond(puzzle.middle.x, puzzle.middle.z)) {
    for (const s of inFrontOf(adventure, puzzle)) if (s.kind !== 'grand') adventure.fell(s.id);
  }
}

export const views: Feature = {
  open(adventure) {
    // Up on the mountain everything is painted ahead, and the spots there were picked with that in mind.
    clearViews(adventure, puzzleGround(adventure));
  },
};
