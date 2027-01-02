// On trial in the lab (/?test=feel&..., "Elements together"): each element has one thing that it does alone and one thing that it does to the others on the same enemy. Only numbers.
// So far Fire, which stays and gets hotter, and Wind, which builds up, goes off and makes it hotter still. features/stacks.ts does it, in place of MIXES in elementals.ts.
import type { Hold } from './elementals';
import type { Element } from './patchwork';

/** Whether elements work like this. Only the lab turns it on. */
export const VERBS = { on: false, /** How many elements one piece of gear can have then, so that two can work on each other from one weapon. */ each: 2 };
/** Times in milliseconds, distances in tiles. */
export const HEAT = {
  /** Each level above the first adds so much of the first one's burn. */ each: 0.75,
  /** A fire that is kept going gets hotter by itself, a level in so long, up to so many more. */ grows: 4000, own: 2,
  /** What Wind has added stays for so long after the last gust, and then a level goes in each `cools`. */ stays: 6000, cools: 2000,
  /** At the most stacks it catches on those so close by, a stack in so long, and never more than `least` that way. */ catches: 1.7, every: 1200, least: 3,
  /** Whoever falls while burning hands it on, as hot as it is, to so many others so close by. */ leaps: 2.6, to: 3,
};
/** What an element does on an enemy here, in place of its Hold. */
export const VERB_HOLDS: { readonly [E in Element]?: Hold } = {
  fire: { burns: { rate: 1.8 } },
  // Enemies with any Wind take `part` more from every hit, whoever it comes from. It goes off in a gust that hits everyone within `reach`, for `blows` of the hits that built it up, and not again before `apart` is over, so that quick weapons and groups don't run away with it.
  wind: { bares: { part: 0.2 }, gusts: { blows: 0.35, reach: 2, apart: 1500, far: 4 } },
};
/** Radiance on a full enemy, on trial too (`useRadiant` in tank-trial.ts): no Glow is wasted. The enemy keeps all that it has, and every so many more go off in a flash.
 * blows: its harm, as a part of the hits that brought them, and at least `least`. gives: so much Glow for everyone else in it. That never counts towards another flash, and the same enemy rests for `apart`, so flashes can't set each other off. */
export const FLASH = { on: false, every: 5, blows: 0.6, least: 14, reach: 3, gives: 1, apart: 700 };
/** How many times as strong a fire burns at this level. */
export const heatOf = (level: number): number => 1 + HEAT.each * (level - 1);
