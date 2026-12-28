// What a rainy day does in the world: it waters everything in planters. When it rains is in rules/rain.ts.
import { isWet } from '../crops';
import { raining } from '../rain';
import { soak } from './farming';
import type { Feature } from './feature';

export const rain: Feature = {
  gear: true,
  /** Whatever dries out or is planted while it rains is wet again at once, so each planter gets one watering from a rainy day, and never needs the pail. */
  step(adventure) {
    if (!raining(adventure)) return;
    for (const planter of adventure.things.values()) if (planter.kind === 'planter' && !isWet(planter, adventure.now)) soak(adventure, planter);
  },
  /** From pages made for trying, which jump to another day. dry: all soil is dry, as on a new day. today: the number of that day, so that the rain chains skip the mornings before it, on which the plants didn't get older. */
  ask(adventure, _player, { dry, today }) {
    if (typeof today === 'number' && Number.isFinite(today) && adventure.testing) for (const chain of adventure.thingsOf('rain_chain')) adventure.change(chain, { day: Math.max(Number(chain.state.day), today - 1) });
    if (dry === true && adventure.testing) for (const planter of adventure.thingsOf('planter')) adventure.change(planter, { wet: 0 });
  },
};
