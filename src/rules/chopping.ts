// Cutting wood, in worlds with gear: the trees, the axes, and how a blow is judged by its timing. The server decides with this, and the browser shows a blow with it at once.
// A light swings past the trunk. People strike when it is on the gold part, and after every hit it gets a new speed that nobody can foresee.
import type { ItemId, Items } from './items';
import { mix } from './numbers';

/** From the first to the last level. Saved with every tree, so never rename one. */
export type Wood = 'birch' | 'oak' | 'redwood';
export interface WoodInfo {
  name: string; many: string; /** The axe that it takes at least, from 1 to 3. */ level: number;
  /** What everyone who helped gets, and how much more of its wood whoever cut it well. */ gives: Items; wood: ItemId; well: number;
  /** How much work it is. */ tough: number; /** How much time it leaves for a good or perfect blow. */ eases: number;
  /** How often something falls out of it. */ hides: number; /** How long it takes until it is back, in milliseconds. */ back: number;
}
export const WOODS: Readonly<Record<Wood, WoodInfo>> = {
  birch: { name: 'Birch', many: 'birches', level: 1, gives: { birch_wood: 3, branch: 3 }, wood: 'birch_wood', well: 1, tough: 0.7, eases: 1.15, hides: 0.7, back: 3 * 60_000 },
  oak: { name: 'Oak', many: 'oaks', level: 2, gives: { oak_wood: 3, branch: 4 }, wood: 'oak_wood', well: 1, tough: 1.2, eases: 1, hides: 1, back: 6 * 60_000 },
  redwood: { name: 'Redwood', many: 'redwoods', level: 3, gives: { redwood: 3, branch: 4 }, wood: 'redwood', well: 1, tough: 1.9, eases: 0.85, hides: 1.8, back: 10 * 60_000 },
};
export const WOOD_IDS = Object.keys(WOODS) as Wood[];
export const isWood = (value: unknown): value is Wood => typeof value === 'string' && Object.hasOwn(WOODS, value);

export interface AxeInfo { level: number; /** How hard it hits next to the first one. */ bite: number; /** How much more time it leaves. */ steady: number; /** How hard a perfect blow strikes a second time. */ twice: number }
/** From the worst to the best. People use the best one in their bag. */
export const AXES = {
  axe_stone: { level: 1, bite: 1, steady: 1, twice: 0 }, axe_amber: { level: 2, bite: 1.35, steady: 1.2, twice: 0 }, axe_silver: { level: 3, bite: 1.7, steady: 1.4, twice: 0.6 },
} as const satisfies { readonly [I in ItemId]?: AxeInfo };
export type AxeId = keyof typeof AXES;
export const AXE_IDS = Object.keys(AXES) as AxeId[];
export const bestAxe = (bag: Readonly<Items>): AxeId | null => [...AXE_IDS].reverse().find(id => bag[id]) ?? null;
/** The first axe that is good enough for a tree. */
export const axeFor = (wood: Wood): AxeId => AXE_IDS.find(id => AXES[id].level >= WOODS[wood].level)!;
export const cuts = (axe: AxeId | null, wood: Wood) => axe !== null && AXES[axe].level >= WOODS[wood].level;

// ---- the light ----
/** shortest and longest: the speeds that a light can get, from one time through the trunk to the next in milliseconds. hard: how hard a perfect blow is. apart: a new speed differs from the last by at least this much, so that everyone notices it. bigs: how many of all blows are big. */
export const PACE = { quick: { shortest: 440, longest: 700, hard: 1.4 }, big: { shortest: 820, longest: 1080, hard: 3.6 }, bigs: 0.3, apart: 110 } as const;
export const isBig = (long: number) => long >= PACE.big.shortest;
export const isPace = (long: unknown): long is number => typeof long === 'number' && long >= PACE.quick.shortest && long <= PACE.big.longest;
/** Nobody can tell what comes next: big or quick, and how fast. */
export function newPace(last: number, random: () => number): number {
  const { shortest, longest } = PACE[random() < PACE.bigs ? 'big' : 'quick'];
  let long: number; do long = mix(shortest, longest, random()); while (Math.abs(long - last) < PACE.apart);
  return long;
}
/** gold and right: how far beside the middle is still perfect, and good, in milliseconds, and never more than a share of the way from one time through the trunk to the next. */
const TIME = { gold: 80, right: 180, goldShare: 0.2, rightShare: 0.36 } as const;
export function windowsOf(long: number, wood: Wood, axe: AxeId) { const wide = WOODS[wood].eases * AXES[axe].steady; return { gold: Math.min(TIME.gold * wide, long * TIME.goldShare), right: Math.min(TIME.right * wide, long * TIME.rightShare) }; }

// ---- a blow ----
export type Grade = 'perfect' | 'good' | 'early' | 'late';
export const isGood = (grade: Grade) => grade === 'perfect' || grade === 'good';
/** off: how many milliseconds after the middle people struck, or less than 0 before it. */
export function gradeOf(off: number, long: number, wood: Wood, axe: AxeId): Grade { const { gold, right } = windowsOf(long, wood, axe), far = Math.abs(off); return far <= gold ? 'perfect' : far <= right ? 'good' : off < 0 ? 'early' : 'late'; }
/** Milliseconds. hit and miss: how long the light stands still where you struck. rests: after this long without a blow, a row of perfect ones is over. late: how much sooner than that a blow may reach the server. */
export const HELD = { hit: 380, miss: 520, rests: 8000, late: 150 } as const;
/** How soon after the last blow the next one of a grade can come: the light has to come back first, and it is closest after a blow that was off. */
export const soonest = (long: number, grade: Grade) => HELD.hit - HELD.late + long * (grade === 'perfect' ? 0.3 : grade === 'good' ? 0.14 : 0);
/** How much stronger each perfect one in a row makes the next. */
export const POWER = [1, 1.25, 1.5, 1.8, 2.1] as const;
/** The work that an oak of plain toughness takes, and the largest share of a tree that one strike does, so that the best axe still has a few to enjoy. */
const NEEDS = 18, MOST = 0.2;
/** before: how many perfect blows came right before. */
export const hardOf = (grade: Grade, long: number, before: number) => { const { hard } = PACE[isBig(long) ? 'big' : 'quick']; return grade === 'perfect' ? hard * POWER[Math.min(before, POWER.length - 1)]! : grade === 'good' ? hard * 0.6 : 0.4; };
/** The share of a whole tree that a blow does. */
export function workOf(grade: Grade, long: number, before: number, wood: Wood, axe: AxeId): number {
  const { bite, twice } = AXES[axe], once = Math.min(MOST, hardOf(grade, long, before) * bite / (NEEDS * WOODS[wood].tough));
  return once * (grade === 'perfect' ? 1 + twice : 1);
}
/** From here on a tree falls. */
export const DONE = 0.995;
/** Whoever has at least this share of perfect blows on a tree gets more of its wood. */
export const WELL = 0.6;
export const givesOf = (wood: Wood, well: boolean): Items => { const { gives, wood: item, well: more } = WOODS[wood]; return well ? { ...gives, [item]: (gives[item] ?? 0) + more } : { ...gives }; };
/** How close people stand, from the middle of the trunk, and how wide it is for walking. */
export const TREE_REACH = 1.75, TREE_WIDE = 0.42;

// ---- what falls out of a tree ----
/** From the least rare to the rarest. */
export const RARITIES = ['uncommon', 'rare', 'superb', 'epic'] as const;
export type Rarity = (typeof RARITIES)[number];
/** Always on top of the wood. The rarest are for very strong recipes, as the finds of mining are. */
export const FINDS = {
  birch: { uncommon: 'bark_curl', rare: 'owl_feather', superb: 'blue_egg', epic: 'golden_leaf' },
  oak: { uncommon: 'big_acorn', rare: 'curly_wood', superb: 'glow_mushroom', epic: 'silver_acorn' },
  redwood: { uncommon: 'red_cone', rare: 'red_resin', superb: 'ember_feather', epic: 'glowing_heartwood' },
} as const satisfies Record<Wood, Record<Rarity, ItemId>>;
/** How many of each fall out of one whole tree, with the first axe, no luck, and only good blows. */
const ODDS: Record<Rarity, number> = { uncommon: 1 / 15, rare: 1 / 300, superb: 1 / 2500, epic: 1 / 15_000 };
/** How many times as likely each gets with an axe, with luck, and with a perfect blow. */
const BETTER: Record<Rarity, { axe: Record<AxeId, number>; lucky: number; perfect: number }> = {
  uncommon: { axe: { axe_stone: 1, axe_amber: 1.25, axe_silver: 1.6 }, lucky: 1.5, perfect: 2 }, rare: { axe: { axe_stone: 1, axe_amber: 1.4, axe_silver: 2 }, lucky: 2.5, perfect: 2.4 },
  superb: { axe: { axe_stone: 1, axe_amber: 1.7, axe_silver: 3 }, lucky: 3.2, perfect: 2.8 }, epic: { axe: { axe_stone: 1, axe_amber: 2, axe_silver: 4 }, lucky: 4, perfect: 3.125 },
};
/** A blow at the wrong time shakes little loose. */
const MISSED = 0.3;
/**
 * The chance that one blow shakes something loose. It goes with the work that the blow does, so fewer and harder blows bring just as much as many weak ones, and a better axe and a perfect blow bring more on top of that.
 * An axe that needs half the blows therefore finds more than twice as much with each. work: what `workOf` says.
 */
export function oddsOf(work: number, grade: Grade, wood: Wood, axe: AxeId, lucky: boolean): Record<Rarity, number> {
  const of = (r: Rarity) => Math.min(0.5, work * ODDS[r] * WOODS[wood].hides * BETTER[r].axe[axe] * (lucky ? BETTER[r].lucky : 1) * (grade === 'perfect' ? BETTER[r].perfect : grade === 'good' ? 1 : MISSED));
  return { uncommon: of('uncommon'), rare: of('rare'), superb: of('superb'), epic: of('epic') };
}
/** chance: from 0 to 1. */
export function roll(odds: Record<Rarity, number>, chance: number): Rarity | null { for (const r of [...RARITIES].reverse()) { if (chance < odds[r]) return r; chance -= odds[r]; } return null; }
