// Items lying in the world that come back after a while: gem seeds, branches, stones, glowcaps.
import type { Adventure } from '../adventure';
import { isItemId, type ItemId } from '../items';
import { tileAt } from '../map';
import type { Feature } from './feature';
import { branchSpots, stoneSpots, type Spot } from './gathering-spots';
import { GARDEN } from './puzzle-board';

/** How long after it was taken an item lies there again. Items that aren't listed are gone for good, like something an enemy dropped. */
export const BACK_AFTER_MS: { readonly [I in ItemId]?: number } = { gem_seed: 30_000, branch: 60_000, stone: 60_000, glowcap: 60_000 };

/** Where each item lies in a new world. An older world gets the items that it never had. */
const LYING: { readonly [I in ItemId]?: (adventure: Adventure) => Spot[] } = {
  gem_seed: seedSpots, branch: a => branchSpots(a.land, a.thingsOf('garden')), stone: a => stoneSpots(a.land, a.thingsOf('garden')),
};

const SEEDS = 10, SEED_GAP = 1.9;
/** On open grass around the chest of the first garden, nearest first, and never in a garden. */
function seedSpots(adventure: Adventure): Spot[] {
  const { land } = adventure, gardens = adventure.thingsOf('garden'), found: Spot[] = [];
  const chest = adventure.thingsOf('chest').find(c => gardens.some(g => Math.hypot(g.x - c.x, g.z - c.z) < GARDEN.deep));
  if (!chest) return found;
  // A spiral out from the chest, so seeds lie on every side of it that has room.
  for (let i = 0; i < 400 && found.length < SEEDS; i++) {
    const far = 1.7 + i * 0.02, turn = i * 2.4, x = chest.x + Math.sin(turn) * far, z = chest.z + Math.cos(turn) * far;
    if (tileAt(land.map, x, z) !== 'grass' || !land.isFree(x, z, 0.6)) continue;
    if (gardens.some(g => Math.hypot(g.x - x, g.z - z) < GARDEN.deep / 2 + 0.6)) continue;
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
      for (const { x, z } of found) { adventure.clearGround(x, z); adventure.add('pickup', x, z, { item }); }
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
