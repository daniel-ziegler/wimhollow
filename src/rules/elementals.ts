// The six elements as they work from patches: what their stacks do while they are on an enemy, and how two elements on one enemy strengthen each other. Only descriptions and numbers.
// features/stacks.ts has the one set of rules for all of them. Every number here can be changed by a patch, see Bend: how many stacks, how long, what they do, to whom, and how strongly two elements mix.
// Lightning is the only one that uses its stacks up: at the most there can be, they go off all at once. The others stay, and a cash-out for them is meant to be something that people build on their patchwork, by a Bend that gives them `bursts` too.
import { BONUS, stepOf, type Element, type Tag, type Tagged } from './patchwork';

/** What stacks do. Each can be there or not, and a stack can do several. `part` is always for each stack, and of what a hit does, so slow and quick weapons are alike. A burn is a fixed amount instead, so whoever wants more of it has to strengthen the fire, not the weapon. Times in milliseconds, distances in tiles. */
export interface Hold {
  /** Burns for this much damage a second, for each stack, whatever the weapon does. */
  burns?: { rate: number };
  /** Slower by this much. */
  slows?: { part: number };
  /** Once there are as many as there can be, they are used up in one strike. It does `part` for each stack of all the damage of the hits that put them on, so more stacks make it much stronger. It stuns, unless the last stun was over less than `rests` ago, and fills `staggers` of a boss's stagger bar. It jumps on to so many others with `jumped` of its damage. */
  bursts?: { part: number; stuns: number; rests: number; staggers: number; jumps: number; jumped: number; reach: number };
  /** Hits give health to whoever hits, and `friends` as much of it to friends so close to them. */
  heals?: { part: number; friends: number; reach: number };
  /** Hits light up, and harm everyone so close by, the enemy too. */
  shines?: { part: number; reach: number };
  /** Enemies with stacks so close to each other are tied together, and share out this part of each hit on one of them. A bond grows by `grows` of that for each second, up to `most` times as much on top. */
  ties?: { part: number; reach: number; grows: number; most: number };
  /** Each hit in a row on this enemy does more. After `hits` of them it is all of `part`. */
  deepens?: { part: number; hits: number };
  /** A Finisher uses up the stacks of a burn. What they would still have done comes at once, `part` of it. Only together with `burns`. */
  flares?: { part: number };
}
export interface Elemental { /** What people see. */ name: string; /** What its stacks are called. */ stack: string; /** The most stacks. */ most: number; /** Without another hit they are gone after this long. */ lasts: number; hold: Hold }

/** Two ways for shadow. Threads are its own, and the Night Owl patch makes it the other. */
export const SHADOWS = {
  threads: { name: 'Threads between enemies', hold: { ties: { part: 0.07, reach: 5, grows: 0.25, most: 2 } } },
  hunt: { name: 'One enemy, harder each hit', hold: { deepens: { part: 0.15, hits: 10 } } },
} satisfies Record<string, { name: string; hold: Hold }>;

export const ELEMENTALS: Record<Element, Elemental> = {
  fire: { name: 'Fire', stack: 'Burn', most: 5, lasts: 6000, hold: { burns: { rate: 2 } } },
  lightning: { name: 'Lightning', stack: 'Charge', most: 5, lasts: 6000, hold: { bursts: { part: 0.06, stuns: 1000, rests: 1500, staggers: 0.08, jumps: 0, jumped: 0.5, reach: 3.5 } } },
  life: { name: 'Life', stack: 'Life Spirit', most: 5, lasts: 6000, hold: { heals: { part: 0.03, friends: 0, reach: 6 } } },
  wind: { name: 'Wind', stack: 'Gust', most: 5, lasts: 6000, hold: { slows: { part: 0.07 } } },
  shadow: { name: 'Shadow', stack: 'Shadow', most: 5, lasts: 6000, hold: SHADOWS.threads.hold },
  radiance: { name: 'Radiance', stack: 'Glow', most: 5, lasts: 6000, hold: { shines: { part: 0.04, reach: 3 } } },
};

/** Changes numbers of a Hold by their names, such as 'burns.rate'. What isn't there stays away. */
export type Numbers = Readonly<Record<string, number>>;
/** While both are on an enemy, `by` strengthens `on`: with five stacks of each, these numbers go up by so much of themselves (`more`), or by so much (`plus`). It grows with both, so five and one is a fifth of it. */
export interface Mix { readonly by: Element; readonly on: Element; readonly name: string; readonly more: Record<string, number>; readonly plus: Record<string, number> }
export const MIXES: readonly Mix[] = [
  { by: 'wind', on: 'fire', name: 'Stoked', more: { 'burns.rate': 1.2 }, plus: {} },
  { by: 'wind', on: 'lightning', name: 'Storm', more: {}, plus: { 'bursts.jumps': 3 } },
  { by: 'wind', on: 'life', name: 'Fresh air', more: { 'heals.part': 0.8 }, plus: {} },
  { by: 'wind', on: 'shadow', name: 'Deep night', more: { 'ties.grows': 1.5, 'ties.reach': 0.4, 'deepens.part': 0.5 }, plus: {} },
  { by: 'wind', on: 'radiance', name: 'Clear sky', more: { 'shines.reach': 0.5, 'shines.part': 0.3 }, plus: {} },
];
/** What two elements count as full, for a mix. */
const FULL = 5;
/** How strongly two elements mix: 1 with five stacks of each, and more if somebody's patches allow more stacks. That part grows slower, because more stacks already make the element itself stronger. */
export const mixed = (many: number, other: number): number => { const both = many * other / FULL ** 2; return both > 1 ? Math.sqrt(both) : both; };

/** What a patch changes about elements. on: only this one. */
export interface Bend {
  readonly on?: Element;
  /** So many more stacks. */ readonly most?: number;
  /** Stacks last so many times as long. */ readonly lasts?: number;
  readonly more?: Numbers; readonly plus?: Numbers;
  /** Its stacks do this and nothing else. */ readonly hold?: Hold;
  /** Its stacks do this as well. */ readonly adds?: Hold;
  /** Elements mix so much more strongly: 0.5 is half as much again. */ readonly mixes?: number;
}
/** Fire that is so much stronger: its burn, and with it what a Tinderbox makes of that. */
const kindled = (by: number): Numbers => ({ 'burns.rate': by });
/** What a patch that only makes things stronger does when it points at the patch of an element, instead of at a weapon. Only for elements that don't go by the damage of hits, because the others get stronger with the weapon anyway. */
export const STRENGTHENED: { readonly [E in Element]?: (by: number) => Numbers } = { fire: kindled };
/** Everything that stacks do, this part stronger. */
export const imbued = (by: number): Numbers => Object.fromEntries(['burns.rate', 'slows.part', 'bursts.part', 'heals.part', 'shines.part', 'ties.part', 'deepens.part'].map(path => [path, by]));
/** What tags change about stacks: all bonuses of the newer elements, and the first one of fire. The others are in features/tags.ts. */
export function tagBends(tags: Readonly<Record<Tag, Tagged>>): Bend[] {
  const { fire, wind, shadow, radiance } = BONUS, at = (tag: Tag, step: number, bend: (much: number) => Bend) => (stepOf(tags[tag].count) >= step ? [bend(tags[tag].much)] : []);
  return [
    ...at('fire', 2, n => ({ on: 'fire', more: kindled(fire.hotter * n) })),
    ...at('wind', 2, n => ({ on: 'wind', mixes: wind.mixes * n })), ...at('wind', 4, () => ({ on: 'wind', most: wind.stacks })), ...at('wind', 8, n => ({ on: 'wind', mixes: wind.more * n })),
    ...at('shadow', 2, n => ({ on: 'shadow', more: { 'ties.part': shadow.stronger * n, 'deepens.part': shadow.stronger * n } })), ...at('shadow', 4, () => ({ on: 'shadow', most: shadow.stacks })), ...at('shadow', 8, n => ({ on: 'shadow', more: { 'ties.part': shadow.more * n, 'deepens.part': shadow.more * n } })),
    ...at('radiance', 2, n => ({ on: 'radiance', more: { 'shines.reach': radiance.further * n } })), ...at('radiance', 4, () => ({ on: 'radiance', most: radiance.stacks })), ...at('radiance', 8, n => ({ on: 'radiance', more: { 'shines.part': radiance.more * n } })),
  ];
}
/** The same Hold with other numbers. */
export function bent(hold: Hold, more: Numbers, plus: Numbers = {}, much = 1): Hold {
  const next: Record<string, Record<string, number>> = Object.fromEntries(Object.entries(hold).map(([what, numbers]) => [what, { ...numbers }]));
  for (const [path, by] of Object.entries(more)) { const [what, key] = path.split('.') as [string, string]; if (next[what]?.[key] !== undefined) next[what][key]! *= 1 + by * much; }
  for (const [path, by] of Object.entries(plus)) { const [what, key] = path.split('.') as [string, string]; if (next[what]?.[key] !== undefined) next[what][key]! += by * much; }
  return next as Hold;
}
export interface Rules extends Elemental { /** How strongly it mixes, 1 as usual. */ mixes: number }
/** An element as somebody's patches make it. */
export function rulesFor(element: Element, bends: readonly Bend[]): Rules {
  const own = ELEMENTALS[element], mine = bends.filter(b => !b.on || b.on === element);
  const all: Rules = { ...own, most: Math.round(own.most), mixes: 1 };
  // What replaces comes first, so that everything else works on it.
  for (const b of mine) if (b.hold) all.hold = b.hold;
  for (const b of mine) if (b.adds) all.hold = { ...all.hold, ...b.adds };
  for (const b of mine) { all.most += b.most ?? 0; all.lasts *= b.lasts ?? 1; all.mixes += b.mixes ?? 0; if (b.more || b.plus) all.hold = bent(all.hold, b.more ?? {}, b.plus); }
  return all;
}
