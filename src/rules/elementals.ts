// The six elements as they work from patches: what their stacks do while they are on an enemy, and how two elements on one enemy strengthen each other. Only descriptions and numbers.
// features/stacks.ts has the one set of rules for all of them. Every number here can be changed by a patch, see Bend: how many stacks, how long, what they do, to whom, and how strongly two elements mix.
// Nothing uses stacks up yet. A cash-out is meant to be something that people build on their patchwork: it would be one more kind of Bend, and take the stacks off in stacks.ts.
import { BONUS, stepOf, type Element, type Tag, type Tagged } from './patchwork';

/** What stacks do. Each can be there or not, and a stack can do several. `part` is always for each stack, and of what a hit does, so slow and quick weapons are alike. Times in milliseconds, distances in tiles. */
export interface Hold {
  /** Burns for this part of the damage that people do to it in a second. */
  burns?: { part: number };
  /** Slower by this much. */
  slows?: { part: number };
  /** The more stacks, the more often a hit also shocks: `often` is how much of a shock each hit adds, for each stack. A shock does `part` of the hit, stuns, and jumps on to so many others. */
  shocks?: { often: number; part: number; stuns: number; jumps: number; reach: number };
  /** Hits give health to whoever hits, and `friends` as much of it to friends so close to them. */
  heals?: { part: number; friends: number; reach: number };
  /** Hits light up, and harm everyone so close by, the enemy too. */
  shines?: { part: number; reach: number };
  /** Enemies with stacks so close to each other are tied together, and share out this part of each hit on one of them. A bond grows by `grows` of that for each second, up to `most` times as much on top. */
  ties?: { part: number; reach: number; grows: number; most: number };
  /** Each hit in a row on this enemy does more. After `hits` of them it is all of `part`. */
  deepens?: { part: number; hits: number };
}
export interface Elemental { /** What people see. */ name: string; /** What its stacks are called. */ stack: string; /** The most stacks. */ most: number; /** Without another hit they are gone after this long. */ lasts: number; hold: Hold }

/** Two ways for shadow, to compare. Which one it is stands in ELEMENTALS. */
export const SHADOWS = {
  threads: { name: 'Threads between enemies', hold: { ties: { part: 0.07, reach: 5, grows: 0.25, most: 2 } } },
  hunt: { name: 'One enemy, harder each hit', hold: { deepens: { part: 0.15, hits: 10 } } },
} satisfies Record<string, { name: string; hold: Hold }>;
export type ShadowWay = keyof typeof SHADOWS;

export const ELEMENTALS: Record<Element, Elemental> = {
  fire: { name: 'Fire', stack: 'Burn', most: 5, lasts: 6000, hold: { burns: { part: 0.07 } } },
  lightning: { name: 'Lightning', stack: 'Charge', most: 5, lasts: 6000, hold: { shocks: { often: 0.05, part: 1.5, stuns: 500, jumps: 0, reach: 3.5 } } },
  life: { name: 'Life', stack: 'Life Spirit', most: 5, lasts: 6000, hold: { heals: { part: 0.03, friends: 0, reach: 6 } } },
  wind: { name: 'Wind', stack: 'Gust', most: 5, lasts: 6000, hold: { slows: { part: 0.07 } } },
  shadow: { name: 'Shadow', stack: 'Shadow', most: 5, lasts: 6000, hold: SHADOWS.threads.hold },
  radiance: { name: 'Radiance', stack: 'Glow', most: 5, lasts: 6000, hold: { shines: { part: 0.04, reach: 3 } } },
};
export const shadowWay = (): ShadowWay => (ELEMENTALS.shadow.hold === SHADOWS.hunt.hold ? 'hunt' : 'threads');
export const setShadow = (way: ShadowWay) => { ELEMENTALS.shadow.hold = SHADOWS[way].hold; };

/** Changes numbers of a Hold by their names, such as 'burns.part'. What isn't there stays away. */
export type Numbers = Readonly<Record<string, number>>;
/** While both are on an enemy, `by` strengthens `on`: with five stacks of each, these numbers go up by so much of themselves (`more`), or by so much (`plus`). It grows with both, so five and one is a fifth of it. */
export interface Mix { readonly by: Element; readonly on: Element; readonly name: string; readonly says: string; readonly more: Record<string, number>; readonly plus: Record<string, number> }
export const MIXES: readonly Mix[] = [
  { by: 'wind', on: 'fire', name: 'Stoked', says: 'Burns faster', more: { 'burns.part': 1.6 }, plus: {} },
  { by: 'wind', on: 'lightning', name: 'Storm', says: 'Shocks jump to others', more: {}, plus: { 'shocks.jumps': 3 } },
  { by: 'wind', on: 'life', name: 'Fresh air', says: 'Heals more', more: { 'heals.part': 0.8 }, plus: {} },
  { by: 'wind', on: 'shadow', name: 'Deep night', says: 'Grows faster', more: { 'ties.grows': 1.5, 'ties.reach': 0.4, 'deepens.part': 0.5 }, plus: {} },
  { by: 'wind', on: 'radiance', name: 'Clear sky', says: 'Shines further', more: { 'shines.reach': 0.5, 'shines.part': 0.3 }, plus: {} },
];
/** What two elements count as full, for a mix. */
const FULL = 5;
/** How strongly two elements mix: 1 with five stacks of each, and more if somebody's patches allow more stacks. */
export const mixed = (many: number, other: number): number => many * other / FULL ** 2;

/** What a patch changes about elements. on: only this one. */
export interface Bend {
  readonly on?: Element;
  /** So many more stacks. */ readonly most?: number;
  /** Stacks last so many times as long. */ readonly lasts?: number;
  readonly more?: Numbers; readonly plus?: Numbers;
  /** Its stacks do this and nothing else. */ readonly hold?: Hold;
  /** Elements mix so much more strongly: 0.5 is half as much again. */ readonly mixes?: number;
}
/** What the tags of the newer elements bring. Those of fire, lightning and life are in features/tags.ts. */
export function tagBends(tags: Readonly<Record<Tag, Tagged>>): Bend[] {
  const { wind, shadow, radiance } = BONUS, at = (tag: Tag, step: number, bend: (much: number) => Bend) => (stepOf(tags[tag].count) >= step ? [bend(tags[tag].much)] : []);
  return [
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
  for (const b of mine) { all.most += b.most ?? 0; all.lasts *= b.lasts ?? 1; all.mixes += b.mixes ?? 0; if (b.more || b.plus) all.hold = bent(all.hold, b.more ?? {}, b.plus); }
  return all;
}
