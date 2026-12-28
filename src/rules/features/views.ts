// Nothing tall stands between a puzzle and the camera. Each time a world starts, this fells the trees and bushes that would hide part of a fence garden or of the cairns.
// So a puzzle can go wherever its ground is free, and nobody has to look for a gap in the treetops first. What is painted ahead (`grand`) can't be felled: tests/rings.test.ts finds a puzzle behind one.
import type { Adventure } from '../adventure';
import { GRANDS } from '../areas-map';
import type { Spot } from '../hollow';
import type { Land } from '../land';
import type { Scenery } from '../map';
import { beside, fromMiddle } from './cairns';
import type { Feature } from './feature';
import { ALL_GARDENS } from './puzzle-places';

/** How far up the screen something a tile tall reaches on the ground behind it, because the camera looks 40 degrees down. */
const BEHIND = 1.19;
/** What something hides at size 1: from here to there up the screen from its foot, and this far to each side. An oak's crown is 7.5 tiles high at the top (`oak` in client/view/forest/shapes.ts). */
interface Cover { readonly from: number; readonly to: number; readonly wide: number }
const COVERS: { readonly [K in Scenery['kind']]?: Cover } = {
  oak: { from: 1.5, to: 9.4, wide: 3.3 }, hollowtree: { from: 1, to: 9.6, wide: 3.3 }, bush: { from: -1, to: 2.6, wide: 1.3 },
};
const coverOf = ({ kind, look = 0 }: Scenery): Cover | undefined => (kind === 'grand' && GRANDS[look] ? { from: 0, to: GRANDS[look].tall * BEHIND, wide: GRANDS[look].room * 0.6 } : COVERS[kind]);
const IN_HEDGE = 1.8; // tiles from a bramble
const MOST = 34; // tiles. Nothing hides anything farther away than this

/** Spots all over every puzzle that lies in this world, half a tile apart. */
export function puzzleGround(adventure: Adventure): { middle: Spot; spots: Spot[] }[] {
  const disk = (middle: Spot, wide: number, deep: number, down = 0) => {
    const spots: Spot[] = [];
    for (let a = -wide; a <= wide; a += 0.5) for (let d = -deep; d <= deep; d += 0.5) if ((a / wide) ** 2 + (d / deep) ** 2 <= 1) spots.push(beside(middle, a, d + down));
    return { middle, spots };
  };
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
/** Whether a treetop or a bush hides something here, this high above the ground, from the camera. */
export function isHidden({ map, felled }: Land, { x, z }: Spot, high = 0): boolean {
  const spot = beside({ x, z }, 0, -high * BEHIND);
  return map.scenery.some(s => {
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
/** Everything that still stands in front of a puzzle, except for trees of a hedge, which would leave a gap in it. */
export function inFrontOf(adventure: Adventure, { middle, spots }: { middle: Spot; spots: readonly Spot[] }): Scenery[] {
  const { map, felled } = adventure.land, hedge = adventure.thingsOf('bramble').filter(b => Math.hypot(b.x - middle.x, b.z - middle.z) < MOST);
  return map.scenery.filter(s => {
    if (Math.abs(s.x - middle.x) > MOST || Math.abs(s.z - middle.z) > MOST || felled.has(s.id)) return false;
    const cover = coverOf(s);
    return cover !== undefined && spots.some(spot => covers(cover, s.size, s, spot)) && !hedge.some(b => Math.hypot(b.x - s.x, b.z - s.z) < IN_HEDGE);
  });
}

export const views: Feature = {
  open(adventure) {
    // Up on the mountain everything is painted ahead, and the spots there were picked with that in mind.
    for (const puzzle of puzzleGround(adventure)) if (!adventure.land.beyond(puzzle.middle.x, puzzle.middle.z)) {
      for (const s of inFrontOf(adventure, puzzle)) if (s.kind !== 'grand') adventure.fell(s.id);
    }
  },
};
