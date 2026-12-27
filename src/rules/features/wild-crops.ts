// Crops that grow wild, in worlds with gear: a few of each in its own part of the world. Picking one gives fruit, and the first of each kind a seed for the farm.
import type { Adventure } from '../adventure';
import { chance } from '../forest';
import { CROPS, WILD, WILD_CROPS, WILD_KINDS, wildCrop, type WildKind } from '../crops';
import type { Land } from '../land';
import { fromMountain } from '../mountain';
import type { Thing } from '../things';
import type { Player } from '../world';
import { isIntro } from './guide-steps';
import { justFound } from './bag';
import { findPage } from './cooking';
import type { Feature } from './feature';
import { closedWithGear, hides } from './gathering';
import { AMOUNTS, share } from './area-mix';
import { isOut, upThere } from './gathering-wide';
import { inHollow, NEAR, open, spread, vineCovers, type Spot } from './gathering-spots';
import { gainXp, XP } from './levels';

/** How often a page of a recipe lies beside a wild plant, until all pages of that place are found. */
const PAGE = 0.08;
const MOST = 12, APART = 11, ROOM = 0.8;
/** On a wide land each area has its own amount. */
const pickFrom = (land: Land, kind: keyof typeof AMOUNTS, spots: Spot[], salt: number, clear: (s: Spot) => boolean) => (land.map.places ? share(land, spots, AMOUNTS[kind], salt, clear) : spread(spots, MOST, APART, salt, clear));
/** On the mountain, in its own tiles, on level ground in the meadows. */
const MEADOWS = [[13.6, 9.2], [-7.8, -8.3], [9.2, 0.4], [-9.6, 11], [7.8, 11.8], [-18.6, -21], [11.2, -6.6], [-1.8, 0.8], [0.2, 28], [-2.2, -20.2], [-6.7, 3.1], [-11.7, 32.4]] as const;
/** One spot in every few tiles that this part of the land has, somewhere in there. */
function scattered(land: Land, salt: number, fits: (spot: Spot) => boolean): Spot[] {
  const { size } = land.map, spots: Spot[] = [];
  for (let z = 0; z < size; z += 2) for (let x = 0; x < size; x += 2) { const spot = { x: x + chance(x, z, salt) * 2, z: z + chance(x, z, salt + 1) * 2 }; if (fits(spot)) spots.push(spot); }
  return spots;
}
const SPOTS: Record<WildKind, (adventure: Adventure) => Spot[]> = {
  wild_dewberry: a => forest(a, 'wild_dewberry', 101, 3, 40),
  // Beside the paths, where people come by.
  wild_bellsquash: a => forest(a, 'wild_bellsquash', 104, 1.8, 4),
  // Near the paths, a little further in.
  wild_starberry: a => forest(a, 'wild_starberry', 113, 2.2, 9),
  wild_moonmorel: a => {
    const { land } = a, { wild } = land.map, free = open(land, closedWithGear(a), hides), covered = vineCovers(land);
    return !wild?.hollow ? [] : pickFrom(land, 'wild_moonmorel', scattered(land, 107, s => inHollow(land, s) === 1 && wild.path(s.x, s.z) > 1.2 && wild.shore(s.x, s.z) > 1), 109, s => free(s) && !covered(s) && land.isFree(s.x, s.z, ROOM));
  },
  wild_cloudberry: a => {
    const closed = closedWithGear(a);
    if (a.land.map.places) return upThere(a.land, closed, 'cloudberry', 0.5);
    return a.land.map.mountain ? MEADOWS.map(([u, v]) => fromMountain(u, v)).filter(({ x, z }) => a.land.isFree(x, z, 0.5) && !closed.some(g => Math.hypot(g.x - x, g.z - z) < g.radius + 0.5)) : [];
  },
};
/** On open grass in the forest, this far from a path. */
function forest(a: Adventure, kind: keyof typeof AMOUNTS, salt: number, from: number, to: number): Spot[] {
  const { land } = a, { wild, spawn } = land.map, free = open(land, closedWithGear(a), (tree, x, z) => hides({ ...tree, size: tree.size * 1.35 }, x, z));
  if (!wild) return [];
  const fits = (s: Spot) => { const path = wild.path(s.x, s.z); return path > from && path < to && (land.map.places ? isOut(land, s) : Math.hypot(s.x - spawn.x, s.z - spawn.z) < NEAR) && inHollow(land, s) === 0 && wild.shore(s.x, s.z) > 1.2; };
  return pickFrom(land, kind, scattered(land, salt, fits), salt + 2, s => free(s) && land.isFree(s.x, s.z, ROOM));
}

function pick(adventure: Adventure, player: Player, plant: Thing) {
  const crop = wildCrop(plant)!, { fruit, seed } = CROPS[crop], note = `farming:found:${crop}:${adventure.key(player)}`, first = !adventure.recall(note);
  adventure.change(plant, { gone: true, until: adventure.now + WILD.back });
  adventure.give(player, { [fruit]: WILD.fruit, ...((first || adventure.random() < WILD.seed) && { [seed]: 1 }) });
  justFound(adventure, player, fruit);
  gainXp(adventure, player, XP.gather, 'gather');
  if (adventure.random() < PAGE) findPage(adventure, inHollow(adventure.land, plant) === 1 ? 'hollow' : 'forest');
  if (!first) return;
  adventure.remember(note, true);
  adventure.news('bag', { got: seed }, player);
}

/** Worlds where they wait for the end of the longer first trail. */
const waiting = new WeakSet<Adventure>();
export const wildCrops: Feature = {
  gear: true,
  open(adventure) {
    // They come later on the longer first trail.
    if (isIntro(adventure)) {
      waiting.add(adventure);
      for (const thing of [...adventure.things.values()]) if (wildCrop(thing)) adventure.remove(thing);
      for (const crop of Object.values(WILD_CROPS)) adventure.remember(`farming:wild:${crop}`, false);
      return;
    }
    for (const kind of WILD_KINDS) {
      const note = `farming:wild:${WILD_CROPS[kind]}`;
      if (adventure.recall(note)) continue;
      const spots = SPOTS[kind](adventure);
      if (!spots.length) continue;
      for (const { x, z } of spots) { adventure.clearGround(x, z); adventure.add(kind, x, z); }
      adventure.remember(note, true);
    }
  },
  step(adventure) {
    if (waiting.has(adventure) && !isIntro(adventure)) { waiting.delete(adventure); wildCrops.open!(adventure); }
    for (const thing of adventure.things.values()) if (thing.state.gone && wildCrop(thing) && adventure.now >= Number(thing.state.until)) adventure.change(thing, { gone: false, until: 0 });
  },
  use: { wild_dewberry: pick, wild_bellsquash: pick, wild_moonmorel: pick, wild_cloudberry: pick, wild_starberry: pick },
};
