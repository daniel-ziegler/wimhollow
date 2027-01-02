// The six elements as they work from patches: what their stacks do while they are on an enemy, and how two elements on one enemy strengthen each other. Only descriptions and numbers.
// features/stacks.ts has the one set of rules for all of them. Every number here can be changed by a patch, see Bend: how many stacks, how long, what they do, to whom, and how strongly two elements mix.
// Lightning is the only one that uses its stacks up: at the most there can be, they go off all at once. The others stay, and a cash-out for them is meant to be something that people build on their patchwork, by a Bend that gives them `bursts` too.
import { baseHold } from './base-elements';
import { BLAZE, GLARE, GLOOM, isBase } from './element-tricks';
import { VERBS, VERB_HOLDS } from './element-verbs';
import { BONUS, stepOf, TAG_IDS, type Element, type Tag, type Tagged } from './patchwork';

/** What stacks do. Each can be there or not, and a stack can do several. `part` is always for each stack, and of what a hit does, so slow and quick weapons are alike. A burn is a fixed amount instead, so whoever wants more of it has to strengthen the fire, not the weapon. Times in milliseconds, distances in tiles. */
export interface Hold {
  /** Burns for this much damage a second, for each stack, whatever the weapon does. */
  burns?: { rate: number };
  /** Slower by this much in all that it does: it walks slower, winds up slower for each attack and needs longer after it. A boss only waits longer between its attacks. */
  slows?: { part: number };
  /** Once there are as many as there can be, they are used up in one strike. It does `part` for each stack of all the damage of the hits that put them on, so more stacks make it much stronger. It stuns, unless the last stun was over less than `rests` ago, and fills `staggers` of a boss's stagger bar. It jumps on to so many others with `jumped` of its damage. */
  bursts?: { part: number; stuns: number; rests: number; staggers: number; jumps: number; jumped: number; reach: number };
  /** Hits give health to whoever hits, and `friends` as much of it to friends so close to them. */
  heals?: { part: number; friends: number; reach: number };
  /** Hits light up, and harm everyone so close by, the enemy too. */
  shines?: { part: number; reach: number };
  /** Everyone has their own stacks of these on an enemy, and each hit puts on `each`. The one with the most takes `part` more for each of its stacks, from hits with this element by the same person and nothing else. Whoever is full keeps that, and then the next one has it too. Without another hit they fade, `fades` in a second.
   * With at least `from` on somebody, a clone made of shadow copies every swing that hits, on whoever has the most, whoever that swing was for. It does `copies` of the damage, which counts as this element, and puts nothing on. */
  marks?: { part: number; each: number; fades: number; from: number; copies: number };
  /** A Finisher uses up the stacks of a burn. What they would still have done comes at once, `part` of it. Only together with `burns`. */
  flares?: { part: number };
  /** Everyone's hits do so much more to whoever has any of these (element-verbs.ts). */
  bares?: { part: number };
  /** At the most there can be they go off, and every other element on that enemy gets a level stronger (element-verbs.ts). What is left on someone who falls goes on to the nearest within `far`. */
  gusts?: { blows: number; reach: number; apart: number; far: number };
  /** At the most there can be they go off in a bolt that jumps on, does damage by all stacks on each enemy and carries the other elements along (element-verbs.ts). */
  bolts?: { each: number; jumps: number; reach: number };
}
export interface Elemental { /** What people see. */ name: string; /** What its stacks are called. */ stack: string; /** The most stacks. */ most: number; /** Without another hit they are gone after this long. */ lasts: number; hold: Hold }

export const ELEMENTALS: Record<Element, Elemental> = {
  fire: { name: 'Fire', stack: 'Burn', most: 5, lasts: 6000, hold: { burns: { rate: 1.8 } } },
  lightning: { name: 'Lightning', stack: 'Charge', most: 5, lasts: 6000, hold: { bursts: { part: 0.08, stuns: 1000, rests: 1500, staggers: 0.08, jumps: 0, jumped: 0.5, reach: 3.5 } } },
  life: { name: 'Life', stack: 'Life Spirit', most: 5, lasts: 6000, hold: { heals: { part: 0.05, friends: 0, reach: 6 } } },
  wind: { name: 'Wind', stack: 'Gust', most: 5, lasts: 6000, hold: { slows: { part: 0.08 } } },
  shadow: { name: 'Shadow', stack: 'Shadow', most: 100, lasts: 6000, hold: { marks: { part: 0.003, each: 4, fades: 20, from: 10, copies: 0.12 } } },
  radiance: { name: 'Radiance', stack: 'Glow', most: 5, lasts: 6000, hold: { shines: { part: 0.025, reach: 3 } } },
};

/** Changes numbers of a Hold by their names, such as 'burns.rate'. What isn't there stays away. */
export type Numbers = Readonly<Record<string, number>>;
/** While both are on an enemy, `by` strengthens `on`: with five stacks of each, these numbers go up by so much of themselves (`more`), or by so much (`plus`). It grows with both, so five and one is a fifth of it. */
export interface Mix { readonly by: Element; readonly on: Element; readonly name: string; readonly more: Record<string, number>; readonly plus: Record<string, number> }
export const MIXES: readonly Mix[] = [
  { by: 'wind', on: 'fire', name: 'Stoked', more: { 'burns.rate': 1.2 }, plus: {} },
  { by: 'wind', on: 'lightning', name: 'Storm', more: {}, plus: { 'bursts.jumps': 3 } },
  { by: 'wind', on: 'life', name: 'Fresh air', more: { 'heals.part': 0.8 }, plus: {} },
  { by: 'wind', on: 'shadow', name: 'Deep night', more: { 'marks.part': 0.25 }, plus: {} },
  { by: 'wind', on: 'radiance', name: 'Clear sky', more: { 'shines.reach': 0.5, 'shines.part': 0.3 }, plus: {} },
];
/** What two elements count as full, for a mix. */
const FULL = 5;
/** How strongly two elements mix: 1 with five stacks of each, and more if somebody's patches allow more stacks. That part grows slower, because more stacks already make the element itself stronger. */
export const mixed = (many: number, other: number): number => { const both = many * other / FULL ** 2; return both > 1 ? Math.sqrt(both) : both; };

/** What a patch changes about elements. on: only this one. */
export interface Bend {
  readonly on?: Element;
  /** So many more stacks, as a part of what there can be anyway. */ readonly most?: number;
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
export const imbued = (by: number): Numbers => Object.fromEntries(['burns.rate', 'slows.part', 'bursts.part', 'heals.part', 'shines.part', 'marks.part', 'marks.copies'].map(path => [path, by]));
/** What tags change about stacks: more of them for every element, stronger ones for those that don't get Speed or Life Steal (patchwork.ts), and the second bonus of the newer ones. Those of the others are in features/tags.ts. */
export function tagBends(tags: Readonly<Record<Tag, Tagged>>): Bend[] {
  const { wind, shadow, radiance } = BONUS, last = (tag: Tag, bend: (much: number) => Bend) => (stepOf(tags[tag].count) >= 8 ? [bend(tags[tag].much)] : []);
  return [
    ...TAG_IDS.filter(tag => stepOf(tags[tag].count)).map((on): Bend => ({ on, most: BONUS.stacks, ...(on === 'wind' ? { mixes: BONUS.first * tags.wind.much } : on !== 'life' && on !== 'lightning' && { more: imbued(BONUS.first * tags[on].much) }) })),
    ...last('wind', n => ({ on: 'wind', mixes: wind.more * n })), ...last('shadow', n => ({ on: 'shadow', more: { 'marks.part': shadow.more * n } })), ...last('radiance', n => ({ on: 'radiance', more: { 'shines.part': radiance.more * n } })),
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
/** Shadow, Radiance and Fire on trial, see element-tricks.ts. What the first two do is in features/tricks.ts. */
const gloom: Elemental = { ...ELEMENTALS.shadow, most: GLOOM.shows, hold: { marks: { part: 0, each: 1, fades: 0, from: 1, copies: GLOOM.copies } } }, BASED: { readonly [E in Element]?: Elemental } = { shadow: gloom, radiance: { ...ELEMENTALS.radiance, most: GLARE.shows, hold: {} }, fire: { ...ELEMENTALS.fire, most: BLAZE.most, lasts: BLAZE.lasts, hold: { burns: { rate: BLAZE.rate } } } };
/** An element as somebody's patches make it. */
export function rulesFor(element: Element, bends: readonly Bend[]): Rules {
  const plain = (isBase() ? BASED[element] : undefined) ?? ELEMENTALS[element], own = VERBS.on ? { ...plain, hold: baseHold(element, VERB_HOLDS[element] ?? plain.hold) } : plain, mine = bends.filter(b => !b.on || b.on === element);
  const all: Rules = { ...own, mixes: 1 };
  // What replaces comes first, so that everything else works on it.
  for (const b of mine) if (b.hold) all.hold = b.hold;
  for (const b of mine) if (b.adds) all.hold = { ...all.hold, ...b.adds };
  all.most = Math.max(1, Math.round(own.most * mine.reduce((sum, b) => sum + (b.most ?? 0), 1)));
  for (const b of mine) { all.lasts *= b.lasts ?? 1; all.mixes += b.mixes ?? 0; if (b.more || b.plus) all.hold = bent(all.hold, b.more ?? {}, b.plus); }
  return all;
}
