// Mining, in worlds with gear: what rocks are of, what pickaxes do, and how a blow is judged by its timing. The server decides with this, and the browser shows a blow with it at once.
import { GROWS_BACK_MS } from './config';
import { manages, secondsFor, type Tier } from './hardness';
import type { ItemId, Items } from './items';
import { clamp } from './numbers';

/** What a rock is of, from the softest to the hardest. Saved with every rock, so never rename one. */
export type Ore = 'stone' | 'amber' | 'dawnsilver' | 'rose_quartz' | 'nightglass';
export interface OreInfo {
  name: string;
  /** What everyone who worked on it gets, whatever else was in it: whole, or chipped after too many bad blows. */
  gives: Items; chipped: Items;
  /** How hard it is, for the times of hardness.ts. */ tier: Tier;
  /** How wide the time for a good or perfect blow is. */ eases: number;
  /** How likely it is to hold something rare, next to a plain rock. */ hides: Record<Rarity, number>;
  /** How long it takes until it is back, in milliseconds. */ back: number;
  /** A Treasure map shows it. */ prized?: true;
}
/** The harder the rock, the longer it takes, the closer they have to be timed, and the less often something rare is in it. */
export const ORES: Readonly<Record<Ore, OreInfo>> = {
  stone: { name: 'Rock', gives: { stone: 5 }, chipped: { stone: 3 }, tier: 1, eases: 1.2, hides: { rare: 1, epic: 1 }, back: GROWS_BACK_MS },
  amber: { name: 'Amber rock', gives: { amber: 2, stone: 3 }, chipped: { amber: 1, stone: 2 }, tier: 1, eases: 0.95, hides: { rare: 0.75, epic: 0.6 }, back: GROWS_BACK_MS, prized: true },
  dawnsilver: { name: 'Silver rock', gives: { dawnsilver: 2, stone: 3 }, chipped: { dawnsilver: 1, stone: 2 }, tier: 2, eases: 0.7, hides: { rare: 0.6, epic: 0.35 }, back: 10 * 60_000, prized: true },
  // What these two give goes into pickaxes, axes, and the gems that strong patches take.
  rose_quartz: { name: 'Rose quartz', gives: { rose_quartz: 2, stone: 3 }, chipped: { rose_quartz: 1, stone: 2 }, tier: 3, eases: 0.7, hides: { rare: 0.6, epic: 0.5 }, back: 10 * 60_000, prized: true },
  nightglass: { name: 'Nightglass', gives: { nightglass: 2, stone: 3 }, chipped: { nightglass: 1, stone: 2 }, tier: 5, eases: 0.65, hides: { rare: 0.6, epic: 0.6 }, back: 12 * 60_000, prized: true },
};
export const isOre = (value: unknown): value is Ore => typeof value === 'string' && Object.hasOwn(ORES, value);

export interface PickInfo {
  /** From 1 to 5. */ level: number;
  /** How heavy it feels. */ heavy: number;
  /** How much more time it leaves for a good or perfect blow. */ steady: number;
  /** How many more pieces of what a rock is of. */ more: number;
}
/** From the worst to the best. People use the best one in their bag. */
export const PICKS = {
  pick_stone: { level: 1, heavy: 1, steady: 1, more: 0 }, pick_amber: { level: 2, heavy: 1.12, steady: 1.17, more: 0 }, pick_silver: { level: 3, heavy: 1.28, steady: 1.34, more: 0 },
  pick_rose: { level: 4, heavy: 1.32, steady: 1.42, more: 0 }, pick_night: { level: 5, heavy: 1.38, steady: 1.5, more: 1 },
} as const satisfies { readonly [I in ItemId]?: PickInfo };
export type PickId = keyof typeof PICKS;
export const PICK_IDS = Object.keys(PICKS) as PickId[];
export const bestPick = (bag: Readonly<Items>): PickId | null => [...PICK_IDS].reverse().find(id => bag[id]) ?? null;
/** What rocks hold now and then. Some of it can be made from their crystals too, but people mostly find it. */
export const isGem = (item: ItemId) => Object.values(FINDS).some(({ rare, epic }) => item === rare || item === epic);
/** The first pickaxe that is good enough for a rock. */
export const pickFor = (ore: Ore): PickId => PICK_IDS.find(id => breaks(id, ore))!;
/** The pickaxe that comes before that one for whoever has this one, because each is made from the last. null: the one that the rock takes is next. */
export function firstFor(pick: PickId | null, ore: Ore): PickId | null { const next = PICK_IDS[pick ? PICK_IDS.indexOf(pick) + 1 : 0]; return next && PICKS[next].level < PICKS[pickFor(ore)].level ? next : null; }
export const breaks = (pick: PickId | null, ore: Ore) => pick !== null && manages(PICKS[pick].level, ORES[ore].tier);

// ---- a blow ----
/** Milliseconds. sweet: how long to hold for a big blow, how much shorter for each good one before it, and at least. right and perfect: how far off is still good, and perfect, with a plain pickaxe. keeps: the share of a row of good blows that is left after a bad one. rests: after this long without a blow, the next one is the first again. */
export const BLOW = { sweet: 820, quicker: 0.8, least: 340, right: 126, perfect: 56, keeps: 0.5, rests: 6000, /** Nobody strikes faster than this. */ apart: 350 } as const;
/** How much harder each good blow in a row hits than the first one. */
export const POWER = [1, 1.35, 1.8, 2.4, 3] as const;
const GOOD = 3, PERFECT = 1.25, /** A bad blow still does this much, and a little more the closer it was. */ WEAK = 1.3;
/** How close people stand, from the middle of the rock. */
export const ROCK_REACH = 1.75;
export const ROCK_WIDE = 0.6;

export type Quality = 'perfect' | 'good' | 'early' | 'late';
export const isGood = (quality: Quality) => quality === 'perfect' || quality === 'good';
/** streak: how many good blows came right before. */
export const sweetFor = (streak: number) => Math.max(BLOW.least, BLOW.sweet * BLOW.quicker ** Math.min(streak, POWER.length));
/** How many good blows stand in a row after one. before: how many there were. */
export const rowAfter = (before: number, good: boolean) => (good ? before + 1 : Math.floor(Math.min(before, POWER.length) * (TIGHT.on ? 0 : BLOW.keeps)));
/** How mining was before it got easier, to compare at /?test=easier-mining. Only that page turns it on. */
export const TIGHT = { on: false, right: 95, perfect: 42, steady: { pick_stone: 1, pick_amber: 1.2, pick_silver: 1.4, pick_rose: 1.5, pick_night: 1.6 } as Record<PickId, number>,
  does: { pick_stone: 3.7, pick_amber: 4.7, pick_silver: 5.4, pick_rose: 5.1, pick_night: 3.8 } as Record<PickId, number>, easy: { stone: 1.7, amber: 1.15, dawnsilver: 0.97, rose_quartz: 1.03, nightglass: 0.95 } as Record<Ore, number> };
/** How far off a blow may be, in milliseconds. wider: how many times as wide the perfect part is for whoever strikes. */
export function timeFor(ore: Ore, pick: PickId, wider = 1) { const is = TIGHT.on ? TIGHT : BLOW, wide = ORES[ore].eases * (TIGHT.on ? TIGHT.steady[pick] : PICKS[pick].steady), right = is.right * wide; return { right, perfect: Math.min(right, is.perfect * wide * wider) }; }
/** off: how many milliseconds after the best moment people let go, or less than 0 before it. */
export function judge(off: number, ore: Ore, pick: PickId, wider = 1): Quality { const { right, perfect } = timeFor(ore, pick, wider), far = Math.abs(off); return far <= perfect ? 'perfect' : far <= right ? 'good' : off < 0 ? 'early' : 'late'; }
/** How much somebody with some practice gets done in a second with each pickaxe, in the numbers of `workOf`, and how much each rock changes that by its timing. Measured, so that `secondsFor` comes about true for them, and nobody who hits well needs longer than before mining got easier. Measure again after any change to BLOW, `steady` or `eases`. */
const DOES: Record<PickId, number> = { pick_stone: 5.7, pick_amber: 6.3, pick_silver: 6.5, pick_rose: 5.6, pick_night: 3.6 }, EASY: Record<Ore, number> = { stone: 1.35, amber: 1.08, dawnsilver: 1.12, rose_quartz: 1.22, nightglass: 1.22 };
/** The share of a whole rock that a blow does, by the times of hardness.ts. quality: what it counts as, where that isn't only its timing. */
export function workOf(off: number, streak: number, ore: Ore, pick: PickId, quality = judge(off, ore, pick)): number {
  const power = isGood(quality) ? GOOD * POWER[Math.min(streak, POWER.length - 1)]! * (quality === 'perfect' ? PERFECT : 1) : (TIGHT.on ? 1 : WEAK) + 0.5 * (off < 0 ? clamp(1 + off / sweetFor(streak)) : 1);
  return power / (secondsFor(PICKS[pick].level, ORES[ore].tier) * (TIGHT.on ? TIGHT.does[pick] * TIGHT.easy[ore] : DOES[pick] * EASY[ore]));
}
/** Someone gets everything whole if at least this share of their blows on a rock was good. */
export const WHOLE = 0.6;
export const givesOf = (ore: Ore, whole: boolean) => (whole ? ORES[ore].gives : ORES[ore].chipped);
/** From here on a rock breaks. */
export const DONE = 0.995;

// ---- what is in there now and then ----
export type Rarity = 'rare' | 'epic';
/** Small pieces of rare gems and minerals. Strong gear takes the rare ones, and strong patches the legendary ones (`epic`). They always come on top of what the rock gives. */
export const FINDS = {
  stone: { rare: 'star_iron', epic: 'black_opal' }, amber: { rare: 'blue_amber', epic: 'sunstone' }, dawnsilver: { rare: 'moonstone', epic: 'star_sapphire' }, rose_quartz: { rare: 'moonstone', epic: 'sunstone' }, nightglass: { rare: 'star_iron', epic: 'black_opal' },
} as const satisfies Record<Ore, Record<Rarity, ItemId>>;
/** The share of plain rocks that hold one, with a plain pickaxe, no luck and no perfect blow. */
const ODDS: Record<Rarity, number> = { rare: 1 / 15, epic: 1 / 1000 };
/** How many times as likely each gets with a pickaxe, and if every blow was perfect. CLOVER comes on top. They multiply, so it takes all of them together. */
export const BETTER: Record<Rarity, { pick: Record<PickId, number>; perfect: number }> = {
  rare: { pick: { pick_stone: 1, pick_amber: 1.4, pick_silver: 2, pick_rose: 2.3, pick_night: 2.6 }, perfect: 2.4 },
  epic: { pick: { pick_stone: 1, pick_amber: 2, pick_silver: 4, pick_rose: 5, pick_night: 6 }, perfect: 3.125 },
};
/** Boots of four-leaf clover bring luck. */
export const LUCKY: ItemId = 'clover_boots';
/** How many times as likely they make every rare find, of any rarity: from rocks and trees, and heirloom seeds. */
export const CLOVER = 1.2;
/** perfect: the share of someone's blows on this rock that were perfect. */
export function oddsOf(ore: Ore, pick: PickId, lucky: boolean, perfect: number, luck = 1): Record<Rarity, number> {
  const of = (r: Rarity) => ODDS[r] * ORES[ore].hides[r] * BETTER[r].pick[pick] * (lucky ? CLOVER : 1) * (1 + (BETTER[r].perfect - 1) * perfect) * luck;
  return { rare: of('rare'), epic: of('epic') };
}
export const roll = (odds: Record<Rarity, number>, chance: number): Rarity | null => (chance < odds.epic ? 'epic' : chance < odds.epic + odds.rare ? 'rare' : null);
