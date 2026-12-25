// Items lying in the world that come back after a while: gem seeds, branches, stones, glowcaps.
import type { Adventure } from '../adventure';
import { glowcapSpots } from '../hollow';
import { isItemId, type ItemId } from '../items';
import { tileAt, type Scenery } from '../map';
import type { Feature } from './feature';
import { branchSpots, stoneSpots, type Spot } from './gathering-spots';

/** How long after it was taken an item lies there again. Items that aren't listed are gone for good, like something an enemy dropped. */
export const BACK_AFTER_MS: { readonly [I in ItemId]?: number } = { gem_seed: 30_000, branch: 60_000, stone: 60_000, glowcap: 60_000 };

/** Low items that tall grass would hide. Seeds are taller, and look better standing in it. */
const LOW: readonly string[] = ['branch', 'stone', 'glowcap'] satisfies ItemId[];

/** Where each item lies in a new world. An older world gets the items that it never had. */
const LYING: { readonly [I in ItemId]?: (adventure: Adventure) => Spot[] } = {
  gem_seed: seedSpots, branch: a => branchSpots(a.land, GARDENS), stone: a => stoneSpots(a.land, GARDENS),
  glowcap: ({ land }) => (land.map.wild?.hollow ? glowcapSpots((x, z) => land.isFree(x, z, 0.35)) : []),
};

/** Whether a treetop or bush stands between a spot and the camera, which looks at the land turned by 42 degrees. */
function hides({ kind, x, z, size }: Scenery, spotX: number, spotZ: number) {
  const dx = x - spotX, dz = z - spotZ, nearer = dx * 0.669 + dz * 0.743, aside = Math.abs(dx * 0.743 - dz * 0.669);
  return kind === 'oak' ? nearer > -1 && nearer < 6.5 * size && aside < 2.6 * size : nearer > 0 && nearer < 2 * size && aside < 1.3 * size;
}

const SEEDS = 10, SEED_GAP = 1.9;
/** The three gardens on the land called forest-1, with some room around them. Listed here because a saved world may not have all of them yet. */
const GARDENS = [{ x: 73, z: 49.5, radius: 4.5 }, { x: 58.5, z: 60.9, radius: 2.6 }, { x: 63.8, z: 57.7, radius: 2.8 }];
/** On open grass around the first chest, nearest first, and never in a garden. */
function seedSpots(adventure: Adventure): Spot[] {
  const { land } = adventure, found: Spot[] = [], chest = adventure.thingsOf('chest').find(c => c.state.recipe === 'builders_wand');
  if (!chest) return found;
  // A spiral out from the chest, so seeds lie on every side of it that has room.
  for (let i = 0; i < 400 && found.length < SEEDS; i++) {
    const far = 1.7 + i * 0.02, turn = i * 2.4, x = chest.x + Math.sin(turn) * far, z = chest.z + Math.cos(turn) * far;
    if (tileAt(land.map, x, z) !== 'grass' || !land.isFree(x, z, 0.6)) continue;
    if (GARDENS.some(g => Math.hypot(g.x - x, g.z - z) < g.radius)) continue;
    if (land.map.scenery.some(s => hides(s, x, z))) continue;
    if (found.every(s => Math.hypot(s.x - x, s.z - z) >= SEED_GAP)) found.push({ x, z });
  }
  return found;
}

export const gathering: Feature = {
  open(adventure) {
    for (const [item, spots] of Object.entries(LYING)) {
      const key = `gathering:${item}`;
      if (adventure.recall(key)) continue;
      const found = spots(adventure);
      if (!found.length) continue;
      for (const { x, z } of found) { if (LOW.includes(item)) adventure.clearGround(x, z); adventure.add('pickup', x, z, { item }); }
      adventure.remember(key, true);
    }
  },
  step(adventure) {
    for (const thing of adventure.things.values())
      if (thing.kind === 'pickup' && thing.state.gone && adventure.now >= Number(thing.state.until)) adventure.change(thing, { gone: false, until: 0 });
  },
  use: {
    pickup(adventure, player, thing) {
      const { item } = thing.state;
      if (!isItemId(item)) return;
      adventure.give(player, { [item]: 1 });
      const wait = BACK_AFTER_MS[item];
      if (wait) adventure.change(thing, { gone: true, until: adventure.now + wait }); else adventure.remove(thing);
    },
  },
};
