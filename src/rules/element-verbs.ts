// On trial in the lab (/?test=feel&..., "Elements together"): each element has one thing that it does alone and one thing that it does to the others on the same enemy. Only numbers.
// So far Fire, which fills up hit by hit, Wind, which fills up beside it, goes off and makes it burn faster, and Lightning, which goes off when it is full and carries the others on. features/stacks.ts does it, in place of MIXES in elementals.ts.
import type { Hold } from './elementals';
import type { Element } from './patchwork';

/** Whether elements work like this. Only the lab turns it on. */
export const VERBS = { on: false, /** How many elements one piece of gear can have then, so that two can work on each other from one weapon. */ each: 2 };
/** Times in milliseconds, distances in tiles. */
export const HEAT = {
  /** Every gust makes it burn so much faster, as a part of how it burns without any. Gusts that overlap add up and never multiply: 2, 3, 4 times. */ faster: 1,
  /** So long for each gust. Each has its own time, and another one doesn't make it last any longer. */ stays: 4000,
  /** At the most stacks it catches on those so close by, a stack in so long, and never more than `least` that way. */ catches: 1.7, every: 1200, least: 3,
  /** Whoever falls while burning hands it on, as hot as it is, to so many others so close by. */ leaps: 2.6, to: 3,
};
/** Wind on an enemy with enough Shadow of somebody brings one more clone of them beside it, for so long. Each has its own time, as with Fire, and is as strong as the first one. Shadow itself stays as it is. */
export const CLONES_MORE = { stays: 4000 };
/** What one more stack does on an enemy that is already full of that element, wherever it comes from. Nothing else is ever set off by it.
 * fire: a small flare-up, which is so many milliseconds of its full burn at once. Wind and Radiance count it toward their next gust or flash instead, and Lightning never stays full. */
export const FULL = { fire: 500 };
/** What an element does on an enemy here, in place of its Hold. */
export const VERB_HOLDS: { readonly [E in Element]?: Hold } = {
  fire: { burns: { rate: 1.8 } },
  // Enemies with any Wind take `part` more from every hit, whoever it comes from. It goes off in a gust that hits everyone within `reach`, for `blows` of the hits that built it up, and not again before `apart` is over, so that quick weapons and groups don't run away with it.
  wind: { bares: { part: 0.2 }, gusts: { blows: 0.35, reach: 2, apart: 1500, far: 4 } },
  // A full Lightning goes off at once. The bolt hits that enemy and `jumps` others within `reach` of it, each for `each` damage for every stack of any element that is on it then. The others first get one stack of each other element that the first one has. Lightning itself is never carried, so bolts can't feed bolts.
  lightning: { bolts: { each: 3, jumps: 2, reach: 4.5 } },
};
/** Radiance on a full enemy, on trial too (`useRadiant` in tank-trial.ts): no Glow is wasted. The enemy keeps all that it has, and every so many more go off in a flash.
 * blows: its harm, as a part of the hits that brought them, and at least `least`. gives: so much Glow for everyone else in it. That never counts towards another flash, and the same enemy rests for `apart`, so flashes can't set each other off. */
export const FLASH = { on: false, every: 5, blows: 0.6, least: 14, reach: 3 as number, gives: 1, apart: 700, /** Each gust of Wind that is in the Glow makes the flash as strong as one more of it, and reach so much further. It has the same time as in a fire (HEAT.stays). */ wider: 1 };
/** How many flashes one is worth, and how far it reaches, with so many gusts in it. */
export const flashWith = (gusts: number) => ({ times: 1 + gusts, reach: FLASH.reach + gusts * FLASH.wider });
/** How many times as fast a fire burns: at level 1 without a gust in it, and one level more for each. */
export const heatOf = (level: number): number => 1 + (level - 1) * HEAT.faster;
