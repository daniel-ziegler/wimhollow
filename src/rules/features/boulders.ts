// Small boulders all over the land that are as large as a rock to mine are rocks to mine too, and give stone. Each time a world starts, those of the land's own that are still there make room for one.
// It runs last, once everything else has its place, and does nothing for a boulder that is gone already. `loose` rocks don't keep the ground around them free: people may build there once one is mined, and then it stays away.
import { campAt } from '../camps-land';
import type { Land } from '../land';
import { chance } from '../forest';
import type { Scenery } from '../map';
import { far } from '../numbers';
import type { Feature } from './feature';
import { inHollow } from './gathering-spots';
import { inRoots } from './mining-spots';
import { builtOn, HOME } from './rare-trees';
import { rockyAt, ROCKY, wideOf } from './rocky';

/** How far one reaches from its middle, in tiles, to count as the same size, and how far from the water it has to lie. Those in the water stay as they are, and so do those in a camp with ground of its own, where they are cover or close a way. */
const LEAST = 0.55, MOST = 1.1, DRY = 0.9;
/** How a loose rock looks (`SIZES` in client/mining/mining.ts): three sizes, with blue moss in the Mushroom Hollow. */
const lookOf = (land: Land, s: Scenery) => (wideOf(s) < 0.7 ? 3 : wideOf(s) < 0.85 ? 4 : 5) + (inHollow(land, s) > 0.5 ? 3 : 0);

export const isSmallBoulder = (land: Land, s: Scenery) => s.kind === 'rock' && wideOf(s) >= LEAST && wideOf(s) <= MOST && !land.beyond(s.x, s.z) && (land.map.wild?.shore(s.x, s.z) ?? 0) >= DRY && !inRoots(land, s) && !campAt(land.map, s.x, s.z);

/** Tobias wants fewer rocks in the Mushroom Hollow: this share of the small ones stays on its open ground, and all of them where it is rocky. */
const IN_HOLLOW = 0.3;
const isLeftOut = (land: Land, { x, z }: { x: number; z: number }) => !!land.map.wild?.start && inHollow(land, { x, z }) > 0.5 && rockyAt(land, { x, z }) < ROCKY && chance(Math.round(x * 10), Math.round(z * 10), 861) > IN_HOLLOW;
/** Saved with a world, as the note `mining:boulders`: that those of the Hollow are thinned out. */
const THINNED = 1;

export const boulders: Feature = {
  gear: true,
  open(adventure) {
    const { land } = adventure, built = builtOn(adventure), isHome = (at: { x: number; z: number }) => built.some(t => far(t, at) <= HOME), first = adventure.recall('mining:boulders') !== THINNED;
    // Once, in a world from before: those that people see around their homes stay as they are. Later none comes back beside a new home.
    if (first) {
      for (const t of [...adventure.thingsOf('ore_rock')]) if (t.state.loose && isLeftOut(land, t) && !isHome(t)) adventure.remove(t);
      adventure.remember('mining:boulders', THINNED);
    }
    const rocks = adventure.thingsOf('ore_rock').map(({ x, z }) => ({ x, z }));
    for (const s of land.map.scenery) {
      if (land.felled.has(s.id) || !isSmallBoulder(land, s)) continue;
      const near = rocks.some(r => Math.abs(r.x - s.x) < 1.2 && far(r, s) < 1.2);
      adventure.fell(s.id);
      if (near || isLeftOut(land, s) && !(first && isHome(s))) continue;
      adventure.add('ore_rock', s.x, s.z, { ore: 'stone', shape: lookOf(land, s), loose: true });
      rocks.push({ x: s.x, z: s.z });
    }
  },
};
