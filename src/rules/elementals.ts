// The six elements as they work from patches: what each puts on an enemy, and what it does when it is cashed out. Only descriptions and numbers.
// features/stacks.ts has the one set of rules for all of them, so a new element, or a new pair that helps each other, is only a line here. Nothing in here names a weapon, and any mix works.
export const ELEMENT_IDS = ['fire', 'lightning', 'life', 'wind', 'shadow', 'radiance'] as const;
export type Element = (typeof ELEMENT_IDS)[number];
export const isElement = (value: unknown): value is Element => (ELEMENT_IDS as readonly unknown[]).includes(value);

/** What counts for all of them. The sliders of the playground change these numbers. Times in milliseconds, distances in tiles. */
export const STACKS = {
  /** So many cash out by themselves. */
  full: 5,
  /** Without another hit they are gone after this long. */
  lasts: 6000,
  /** The last blow of a combo puts on so many, any other one. */
  last: 2,
  /** How strong all cash-outs are. */
  cash: 1,
  /** An enemy that is defeated cashes out what is on it, from this many on. */
  least: 2,
  /** Nobody gets back more health than this from all of it: so much at once, and then so much a second. */
  heals: { once: 12, each: 5 },
  /** Two cash-outs on one enemy follow each other by this much, so that both are seen. */
  gap: 160,
};
/** Wind fans the flames: what is left of a burn goes `faster` times as fast, and does this much more in all. */
export const FAN = { faster: 2, more: 0.1 };

/** What the stacks do while they are on. All damage is a part of what the hits did, so slow and quick weapons are alike. */
export interface Hold {
  /** This part of each hit burns on, over so long. A new hit starts the time again and adds to what is left. */
  burns?: { part: number; ms: number };
  /** This much slower for each stack. */
  slows?: number;
  /** Each hit gives back this part of its damage as health, for each stack that is on already. */
  heals?: number;
  /** Remembers this part of all the damage that people do to it. */
  remembers?: number;
  /** Each hit also does this part of its damage to others so close by, for each stack. */
  shines?: { part: number; reach: number };
}
/** What a cash-out does. `part` is of all damage that the hits did which put the stacks on. */
export interface Cash {
  /** To the enemy itself. */
  hits?: number;
  /** To everyone else so close by. */
  area?: { part: number; reach: number };
  /** It jumps on, from one to the next. */
  jumps?: { part: number; reach: number; many: number };
  /** Puts so many stacks on everyone else close by, as strong as `part` says, but never the last one that is missing, so nothing goes round in circles. */
  spreads?: { stacks: number; part: number; reach: number };
  /** Lifts the enemy up and pulls the others to it. */
  whirls?: { reach: number; ms: number; stuns: number };
  /** Health for whoever did it, and for friends so close to the enemy. */
  heals?: { part: number; friends: number; reach: number };
  /** Deals all that it remembers. If its enemy falls, the next one so close by gets it. */
  recalls?: { reach: number };
}
export interface Elemental { /** What people see. */ name: string; /** What its stacks are called. */ stack: string; /** Its cash-out. */ cashName: string; hold: Hold; cash: Cash; /** Which goes first when several cash out at once: the lowest. Wind gathers the enemies for all others. */ turn: number }

export const ELEMENTALS: Record<Element, Elemental> = {
  /** Damage over time. */
  fire: { name: 'Fire', stack: 'Burn', cashName: 'Wildfire', turn: 1, hold: { burns: { part: 0.45, ms: 4000 } }, cash: { area: { part: 0.06, reach: 2.6 }, spreads: { stacks: 2, part: 0.18, reach: 2.6 } } },
  /** Nothing, and then a lot. */
  lightning: { name: 'Lightning', stack: 'Charge', cashName: 'Thunderbolt', turn: 2, hold: {}, cash: { hits: 0.45, jumps: { part: 0.15, reach: 3.5, many: 3 } } },
  /** Keeps you alive. */
  life: { name: 'Life', stack: 'Seeds', cashName: 'Bloom', turn: 5, hold: { heals: 0.012 }, cash: { hits: 0.12, heals: { part: 0.14, friends: 0.14, reach: 5 } } },
  /** Crowd control. */
  wind: { name: 'Wind', stack: 'Gust', cashName: 'Whirlwind', turn: 0, hold: { slows: 0.09 }, cash: { hits: 0.1, area: { part: 0.05, reach: 4 }, whirls: { reach: 4, ms: 600, stuns: 1100 } } },
  /** One big target. */
  shadow: { name: 'Shadow', stack: 'Doom', cashName: 'Reckoning', turn: 4, hold: { remembers: 0.7 }, cash: { recalls: { reach: 3 } } },
  /** Many at once. */
  radiance: { name: 'Radiance', stack: 'Glow', cashName: 'Flash', turn: 3, hold: { shines: { part: 0.025, reach: 2.4 } }, cash: { hits: 0.15, area: { part: 0.18, reach: 3.2 } } },
};

/** Pairs that help each other: when the first cashes out, this happens to every enemy it reaches that has the second one on it.
 * fans: the burn goes faster and does a little more. sets: it cashes out right away, whatever it has. */
export const SYNERGIES: readonly { readonly when: Element; readonly on: Element; readonly does: 'fans' | 'sets' }[] = [
  { when: 'wind', on: 'fire', does: 'fans' },
  { when: 'radiance', on: 'shadow', does: 'sets' },
];
