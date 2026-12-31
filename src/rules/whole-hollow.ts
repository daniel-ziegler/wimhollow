// The Mushroom Hollow without the few spots of Meadow that were left in the middle of it, which Becca wants gone. Its newer areas each reach a little past their
// own edge, and where that was not quite far enough the older forest showed between them. A thin line of grass also ran along the edge of the Hollow's older part.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same. Once people play there, never change it: a newer look needs a new layer and a new name in lands.ts.
import { chance, type Wild } from './forest';
import { TREE_LOOKS } from './hollow';
import type { Scenery, WorldMap } from './map';

/** Each spot: its middle and how far around it all is Hollow. None reaches the Hollow's own edge. */
const SPOTS: readonly (readonly [x: number, z: number, reach: number])[] = [
  [646, 572, 38], [463, 521, 14], [580, 645, 14], [494, 454, 10], [410, 456, 6],
  // Along the edge of the older part.
  [379, 342, 5], [375, 349, 6], [371, 357, 6], [364, 363, 6], [357, 365, 6], [350, 366, 5],
];
const FADE = 1.5; // tiles over which that ends

/** From 1 in one of the spots to 0 outside. */
const spotAt = (x: number, z: number) => {
  let most = 0;
  for (const [a, b, reach] of SPOTS) { const dx = x - a, dz = z - b; if (dx < reach && dx > -reach && dz < reach && dz > -reach) most = Math.max(most, Math.min(1, (reach - Math.sqrt(dx * dx + dz * dz)) / FADE)); }
  return most;
};

export function withWholeHollow(land: WorldMap): WorldMap {
  const old = land.wild!;
  /** What the forest grew there becomes what the Hollow has instead, with the same number and in the same place, as in areas.ts. */
  const turned = (s: Scenery): Scenery[] => {
    if (s.look !== undefined || (s.kind !== 'oak' && s.kind !== 'bush' && s.kind !== 'rock') || spotAt(s.x, s.z) < 0.3) return [s];
    if (s.kind === 'rock') return s.shape === undefined ? [{ ...s, look: 0 }] : [s];
    const again = chance(s.id, 12, 752), big = 0.95 + again * 0.4;
    if (s.kind === 'bush') return [{ ...s, look: 1 + Math.floor(again * 3) }];
    return chance(s.id, 11, 751) < 0.72 ? [{ ...s, kind: 'hollowtree', look: Math.floor(chance(s.id, 13, 753) * TREE_LOOKS), size: big, radius: 0.42 * big }] : [];
  };
  const known = new Map<number, Scenery[]>();
  const wild: Wild = {
    ...old, hollow: (x, z) => Math.max(old.hollow!(x, z), spotAt(x, z)),
    scenery: (cx, cz) => { const key = (cz + 50) * 1000 + cx; let all = known.get(key); if (!all) known.set(key, all = old.scenery(cx, cz).flatMap(turned)); return all; },
  };
  return { ...land, wild, scenery: land.scenery.flatMap(turned) };
}
