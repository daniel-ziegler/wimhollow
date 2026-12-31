// The Mushroom Hollow without the few spots of Meadow that were left in the middle of it, which Becca wants gone. Its newer areas each reach a little past their
// own edge, and where that was not quite far enough the older forest showed between them. A thin line of grass also ran along the edge of the Hollow's older part.
// And without a stub of the straight stone path that led through the Hollow before HOLLOW_WAYS took its place: its first steps were left beside the new one, south of the waystone.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same. Once people play there, never change it: a newer look needs a new layer and a new name in lands.ts.
import { chance, noise, type Wild } from './forest';
import { TREE_LOOKS } from './hollow';
import type { Scenery, Tile, WorldMap } from './map';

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

/** The middle of the path that stays beside that stub: how far along x it is at some z. Everything east of it was the stub's. */
const STAYS: readonly (readonly [z: number, x: number])[] = [[236.5, 272.4], [240, 272.3], [245, 272], [249, 272.1], [252, 272.5], [254, 272.7]];
/** How far east of the middle of that path a place beside the stub is, or -1 anywhere else. */
function besideStub(x: number, z: number) {
  if (x < 271 || x > 284 || z < STAYS[0]![0] || z >= STAYS.at(-1)![0]) return -1;
  const i = STAYS.findIndex(([to]) => to > z), [z0, x0] = STAYS[i - 1]!, [z1, x1] = STAYS[i]!, off = x - x0 - (x1 - x0) * (z - z0) / (z1 - z0);
  return off <= 0 ? -1 : off + (noise(x * 0.35, z * 0.35, 941) - 0.5) * 0.5;
}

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
  const path = (x: number, z: number) => Math.max(old.path(x, z), besideStub(x, z));
  const stony = (x: number, z: number) => { const far = besideStub(x, z), was = old.stony!(x, z); return far < 0 ? was : Math.min(was, Math.max(0, 1.5 - far)); };
  const known = new Map<number, Scenery[]>();
  const wild: Wild = {
    ...old, path, stony, hollow: (x, z) => Math.max(old.hollow!(x, z), spotAt(x, z)),
    scenery: (cx, cz) => { const key = (cz + 50) * 1000 + cx; let all = known.get(key); if (!all) known.set(key, all = old.scenery(cx, cz).flatMap(turned)); return all; },
  };
  const tiles = land.tiles.map((tile, i): Tile => (tile === 'path' && besideStub((i % land.size) + 0.5, Math.floor(i / land.size) + 0.5) >= 1 ? 'grass' : tile));
  return { ...land, tiles, wild, scenery: land.scenery.flatMap(turned) };
}
