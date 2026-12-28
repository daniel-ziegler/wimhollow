// Planting gem seeds, growing them and picking the gem fruit.
// In worlds with gear a gem seed only grows in a planter (farming.ts), because Tobias asked for that. Gem plants that stood in the grass before stay, and still give fruit and their seed back.
import type { Adventure } from '../adventure';
import type { Land } from '../land';
import { tileAt } from '../map';
import type { Thing, ThingKind } from '../things';
import { hasPlaced } from './bag';
import { emptyPlanterAt, sow } from './farming';
import type { Feature } from './feature';
import { gardensOn } from './gathering';

/** From a planted seed (stage 0) to a plant that is ready (stage 3) takes three of these, 2 minutes in all. */
export const STAGE_MS = 40_000;
export const READY = 3;
/** What picking a ready plant gives. It stays, and has gem fruit again after `again` milliseconds. `seed` is how often there is a seed too, from 0 to 1. */
export const HARVEST = { gems: 2, seed: 0.25, again: 80_000 } as const;
/** Room between two plants, and between a plant and an item that lies there or will come back. */
const PLANT_GAP = 1.1, ITEM_GAP = 0.7;

/** Why a seed can't go here, or null if it can. The browser asks too, to show where it would go. */
export function whyNotPlant(land: Land, x: number, z: number): string | null {
  const all = [...land.things.values()], thingsOf = (kind: ThingKind) => all.filter(t => t.kind === kind), near = (t: { x: number; z: number }, gap: number) => Math.hypot(t.x - x, t.z - z) < gap;
  if (tileAt(land.map, x, z) !== 'grass') return 'Seeds only grow in grass.';
  if (thingsOf('floor').some(f => Math.floor(f.x) === Math.floor(x) && Math.floor(f.z) === Math.floor(z))) return 'Seeds only grow in grass.';
  if (thingsOf('gem_plant').some(p => near(p, PLANT_GAP))) return 'That’s too close to another plant.';
  if (!land.isFree(x, z, 0.4) || thingsOf('pickup').some(p => near(p, ITEM_GAP)) || gardensOn(land).some(g => near(g, g.radius))) return 'There’s no room to plant here.';
  return null;
}

/** Sets a plant back one stage. It grows on from there by itself. A seed that was only just planted stays as it is. */
export function chopPlant(adventure: Adventure, plant: Thing) {
  const stage = Number(plant.state.stage);
  if (stage > 0) adventure.change(plant, { stage: stage - 1, until: adventure.now + STAGE_MS });
}

export const plants: Feature = {
  step(adventure) {
    const { now } = adventure;
    for (const plant of adventure.things.values()) {
      if (plant.kind !== 'gem_plant') continue;
      let stage = Number(plant.state.stage), until = Number(plant.state.until);
      if (stage >= READY) continue;
      if (!until) adventure.change(plant, { until: now + STAGE_MS });
      else if (now >= until) {
        // More than one stage may have passed while nobody played.
        for (; stage < READY && now >= until; until += STAGE_MS) stage++;
        adventure.change(plant, { stage, until });
      }
    }
  },
  useItem: {
    gem_seed(adventure, player, { x, z }) {
      const planter = emptyPlanterAt(adventure.land, x, z, 'gem');
      if (planter) { sow(adventure, player, planter, 'gem_seed'); return; }
      if (adventure.gear) { adventure.say(player, 'Gem seeds only grow in a planter. You craft one at a workbench.'); return; }
      const why = whyNotPlant(adventure.land, x, z);
      if (why) { adventure.say(player, why); return; }
      if (!adventure.take(player, { gem_seed: 1 })) return;
      adventure.clearGround(x, z);
      adventure.add('gem_plant', x, z, { until: adventure.now + STAGE_MS });
      hasPlaced(adventure, player, 'gem_seed');
    },
  },
  use: {
    gem_plant(adventure, player, plant) {
      // Only the fruit goes. The plant has its buds again, and digging it up is in placing.ts.
      const seed = adventure.random() < HARVEST.seed;
      adventure.change(plant, { stage: READY - 1, until: adventure.now + HARVEST.again });
      adventure.give(player, { glow_gem: HARVEST.gems, ...(seed && { gem_seed: 1 }) });
    },
  },
};
