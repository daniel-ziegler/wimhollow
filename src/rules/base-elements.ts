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
/** Really different versions of each, to choose between on that page. features/base-ways.ts does what is more than numbers.
 * fire: it grows hotter by itself, or your Finisher lights the ground and everyone who stands there burns hotter the more you feed it, or your Finisher makes the fire on its target hotter and throws it on everyone near.
 * shadow: your clone only copies you, or it also repeats your last Finisher when you dash through its target, or it strikes along with a Finisher from the open side of its target.
 * radiance: a ring goes off on the enemy, or a light falls out of it, which somebody has to fetch, or your Finisher makes one burst out of all enemies near that are full of it. */
export const WAYS: { fire: 'grows' | 'bonfire' | 'torch'; shadow: 'copies' | 'through' | 'side'; radiance: 'rings' | 'lights' | 'dawn' } = { fire: 'grows', shadow: 'copies', radiance: 'rings' };
export const usualWays = () => { WAYS.fire = 'grows'; WAYS.shadow = 'copies'; WAYS.radiance = 'rings'; };
/** The one of each that stays, as the page with three whole boards has them: each answers your Finisher, and each in another way. */
export const keptWays = () => { WAYS.fire = 'torch'; WAYS.shadow = 'through'; WAYS.radiance = 'dawn'; };
/** The really different ones. */
export const boldWays = () => { WAYS.fire = 'bonfire'; WAYS.shadow = 'through'; WAYS.radiance = 'lights'; };
/** reach: of a new fire, in tiles. Each Finisher inside makes it `wider`, up to `widest`, and `hotter`, up to `hottest`, and lets it last for `lasts` again. heat: of a new one, where 1 is how fire burns in the old form. outside: of whoever burns but stands in none. Everyone inside gets one more stack every `every`. most: so many for each person. */
export const BONFIRE = { reach: 1.7, wider: 0.35, widest: 3.8, heat: 1, hotter: 0.25, hottest: 2.5, lasts: 9000, outside: 0.35, every: 700, most: 2 };
/** part: how much of the Finisher the clone does. near: how close past the target a dash has to go, in tiles from its edge. keeps: how long a Finisher waits for the dash. */
export const THROUGH = { part: 1, near: 0.7, keeps: 8000 };
/** lands: how long a light is in the air. far: how far from the enemy it comes down. near: how close somebody has to come. lasts: after this it goes off by itself. times, reach: how hard and how far the ring of one that was fetched goes, and `alone` how hard one that wasn't. most: so many lie there at once, and then the oldest goes off. */
export const LIGHTS = { lands: 420, far: 2.4, near: 1, lasts: 6000, times: 2, reach: 4, alone: 1, most: 6 };
/** heat: of whoever starts to burn, as in BONFIRE. Each Finisher makes its target hotter by `step` for every second since your last one, and by `once` at most, so that slow weapons feed it as much as quick ones. It goes up to `hottest`, and everyone within `near` of it then burns as hot and as full. */
export const TORCH = { heat: 0.35, step: 0.22, once: 0.9, hottest: 3.5, near: 4 };
/** With a Candle beside it (area-patches.ts), each Fire patch in its area makes your Finisher heat more and lets the fire get hotter: both are `from` plus `each` for every one of them. */
export const STOKES = { from: 0.2, each: 0.25 };
/** part: how much of the Finisher the clone does on top of what it copies anyway. wide: how far from the middle of the open side you may stand, and turns, more: how far on the next one opens, to either side, all in radians. */
export const SIDE = { part: 1, wide: 1.05, turns: 1.5, more: 0.9 };
/** part: of the Finisher's damage, for the first enemy that is full of Glow. Each further one within `near` adds `more` of that, and each Glow too many `extra`. reach: of the burst, and `wider` for each of them, up to `widest`. */
export const DAWN = { part: 0.9, near: 4.5, more: 0.14, extra: 0.3, reach: 2.6, wider: 0.45, widest: 5.5 };
/** What is different in their Hold. */
export const baseHold = (element: Element, hold: Hold): Hold =>
  element === 'shadow' && BASES.shadow && hold.marks ? { ...hold, marks: { ...hold.marks, part: DARK.part } }
  : element === 'radiance' && BASES.radiance && hold.shines ? { ...hold, shines: { ...hold.shines, part: LIGHT.part } } : hold;
