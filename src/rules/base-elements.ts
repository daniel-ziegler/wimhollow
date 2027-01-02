// On trial in the lab (/?test=element-bases): a new form for each of the three elements that do something by themselves, so that each plays differently. Only numbers and switches.
// Shadow is for one strong enemy and fills by how hard you hit. Fire starts small and gets hotter the longer it burns. Radiance does less harm, but its rings of light weaken enemies and strengthen you and friends close by.
// features/stacks.ts does it, together with element-verbs.ts, whose filling signs and rings it needs.
import type { Hold } from './elementals';
import type { Element } from './patchwork';

/** Which of them work in the new form. Only the lab turns it on. */
export const BASES = { fire: false, shadow: false, radiance: false };
export type Base = keyof typeof BASES;
export const BASE_IDS = ['fire', 'shadow', 'radiance'] as const satisfies readonly Base[];
/** All three at once, for the lab. */
export const useBases = (on: boolean) => { for (const id of BASE_IDS) BASES[id] = on; };
/** per: one stack for so much damage of a hit, whatever the weapon. */
export const DARK = { per: 2, part: 0.01 };
/** How hot a fire is, as a part of how it burns in the old form: `from` when it starts and `to` after it has burned for `over`, in milliseconds. It goes out with its last stack, and whoever it leaps to gets it as hot as it is. */
export const EMBER = { from: 0.2, to: 2, over: 25_000 };
export const warmth = (burned: number) => Math.min(1, Math.max(0, burned / EMBER.over));
export const heatAfter = (burned: number) => EMBER.from + (EMBER.to - EMBER.from) * warmth(burned);
/** blows, least: as in FLASH. part: what each Glow does to everyone near with each hit. weaker: so much less harm from whoever a ring hits. stronger: so much more damage for whoever made it, and for friends within `near` of it. Times in milliseconds. A new ring only renews them. */
export const LIGHT = { blows: 0.15, least: 4, part: 0.01, weaker: 0.4, weakFor: 5000, stronger: 0.25, strongFor: 5000, near: 5 };
/** What is different in their Hold. */
export const baseHold = (element: Element, hold: Hold): Hold =>
  element === 'shadow' && BASES.shadow && hold.marks ? { ...hold, marks: { ...hold.marks, part: DARK.part } }
  : element === 'radiance' && BASES.radiance && hold.shines ? { ...hold, shines: { ...hold.shines, part: LIGHT.part } } : hold;
