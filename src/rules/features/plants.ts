// Planting gem seeds, growing them and picking the gems.
//
// STAND-IN for the attack on the base, until the real plants are here: they only grow, and imps can chop them.
import type { Adventure } from '../adventure';
import type { Thing } from '../things';
import type { Feature } from './feature';

/** How long each stage takes. Short, to try it out. */
const STAGE_MS = 20_000, READY = 3;
/** When each plant grows next, by its id. Not saved. */
const growing = new WeakMap<Adventure, Map<number, number>>();
const times = (adventure: Adventure) => growing.get(adventure) ?? growing.set(adventure, new Map()).get(adventure)!;

/** An imp chopped it. It loses a stage and has to grow it again, but it never dies. */
export function chopPlant(adventure: Adventure, plant: Thing) {
  times(adventure).set(plant.id, adventure.now + STAGE_MS);
  adventure.change(plant, { stage: Math.max(0, Number(plant.state.stage) - 1) });
}

export const plants: Feature = {
  step(adventure) {
    const next = times(adventure);
    for (const plant of adventure.thingsOf('gem_plant')) {
      const stage = Number(plant.state.stage), at = next.get(plant.id);
      if (stage >= READY) next.delete(plant.id);
      else if (at === undefined) next.set(plant.id, adventure.now + STAGE_MS);
      else if (adventure.now >= at) { next.set(plant.id, adventure.now + STAGE_MS); adventure.change(plant, { stage: stage + 1 }); }
    }
  },
};
