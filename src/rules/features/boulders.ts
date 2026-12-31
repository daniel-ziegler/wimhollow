// Small boulders all over the land that are as large as a rock to mine are rocks to mine too, and give stone. Each time a world starts, those of the land's own that are still there make room for one.
// It runs last, once everything else has its place, and does nothing for a boulder that is gone already. `loose` rocks don't keep the ground around them free: people may build there once one is mined, and then it stays away.
import { campAt } from '../camps-land';
import type { Land } from '../land';
import type { Scenery } from '../map';
import { far } from '../numbers';
import { GREATS } from '../solid-rocks';
import type { Feature } from './feature';
import { inHollow } from './gathering-spots';
import { inRoots } from './mining-spots';

/** How far one reaches from its middle, in tiles, to count as the same size, and how far from the water it has to lie. Those in the water stay as they are, and so do those in a camp with ground of its own, where they are cover or close a way. */
const LEAST = 0.55, MOST = 1.1, DRY = 0.9;
const wideOf = ({ shape, size }: Scenery) => (shape === undefined ? 0.72 : GREATS[shape]!.wide) * size;
/** How a loose rock looks (`SIZES` in client/mining/mining.ts): three sizes, with blue moss in the Mushroom Hollow. */
const lookOf = (land: Land, s: Scenery) => (wideOf(s) < 0.7 ? 3 : wideOf(s) < 0.85 ? 4 : 5) + (inHollow(land, s) > 0.5 ? 3 : 0);

export const isSmallBoulder = (land: Land, s: Scenery) => s.kind === 'rock' && wideOf(s) >= LEAST && wideOf(s) <= MOST && !land.beyond(s.x, s.z) && (land.map.wild?.shore(s.x, s.z) ?? 0) >= DRY && !inRoots(land, s) && !campAt(land.map, s.x, s.z);

export const boulders: Feature = {
  gear: true,
  open(adventure) {
    const { land } = adventure, rocks = adventure.thingsOf('ore_rock').map(({ x, z }) => ({ x, z }));
    for (const s of land.map.scenery) {
      if (land.felled.has(s.id) || !isSmallBoulder(land, s)) continue;
      const near = rocks.some(r => Math.abs(r.x - s.x) < 1.2 && far(r, s) < 1.2);
      adventure.fell(s.id);
      if (near) continue;
      adventure.add('ore_rock', s.x, s.z, { ore: 'stone', shape: lookOf(land, s), loose: true });
      rocks.push({ x: s.x, z: s.z });
    }
  },
};
