// Planting gem seeds, growing them and picking the gem fruit.
import type { Adventure } from '../adventure';
import { tileAt } from '../map';
import type { Thing } from '../things';
import type { Feature } from './feature';
import { KEEP_OUT } from './gathering';

/** From a planted seed (stage 0) to a plant that is ready (stage 3) takes three of these, 2 minutes in all. */
export const STAGE_MS = 40_000;
export const READY = 3, GEMS = 3;
/** Room between two plants, and between a plant and an item that lies there or will come back. */
const PLANT_GAP = 1.1, ITEM_GAP = 0.7;

/** Why a seed can't go here, or null if it can. */
function whyNotPlant(adventure: Adventure, x: number, z: number): string | null {
  const { land } = adventure, near = (t: { x: number; z: number }, gap: number) => Math.hypot(t.x - x, t.z - z) < gap;
  if (tileAt(land.map, x, z) !== 'grass') return 'Seeds only grow in grass.';
  if (adventure.thingsOf('floor').some(f => Math.floor(f.x) === Math.floor(x) && Math.floor(f.z) === Math.floor(z))) return 'Seeds only grow in grass.';
  if (adventure.thingsOf('gem_plant').some(p => near(p, PLANT_GAP))) return 'That’s too close to another plant.';
  if (!land.isFree(x, z, 0.4) || adventure.thingsOf('pickup').some(p => near(p, ITEM_GAP)) || KEEP_OUT.some(g => near(g, g.radius))) return 'There’s no room to plant here.';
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
      const why = whyNotPlant(adventure, x, z);
      if (why) { adventure.say(player, why); return; }
      if (!adventure.take(player, { gem_seed: 1 })) return;
      adventure.clearGround(x, z);
      adventure.add('gem_plant', x, z, { until: adventure.now + STAGE_MS });
    },
  },
  use: {
    gem_plant(adventure, player, plant) {
      adventure.remove(plant);
      adventure.give(player, { glow_gem: GEMS });
    },
  },
};
