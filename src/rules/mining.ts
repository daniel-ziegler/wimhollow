// Mining, in worlds with gear: what rocks are of, what pickaxes do, and how a blow is judged by its timing. The server decides with this, and the browser shows a blow with it at once.
import { GROWS_BACK_MS } from './config';
import type { ItemId, Items } from './items';
import { clamp } from './numbers';

/** What a rock is of, from the softest to the hardest. Saved with every rock, so never rename one. */
export type Ore = 'stone' | 'amber' | 'dawnsilver';
export interface OreInfo {
  /** Shows on a Treasure map. */ prized?: true;
  name: string;
  /** What everyone who worked on it gets, whatever else was in it: whole, or chipped after too many bad blows. */
  gives: Items; chipped: Items;
  /** How many times the blows it takes. */ tough: number;
  /** How wide the time for a good or perfect blow is. */ eases: number;
  /** How likely it is to hold something rare, next to a plain rock. */ hides: Record<Rarity, number>;
  /** How long it takes until it is back, in milliseconds. */ back: number;
}
/** The harder the rock, the more blows it takes, the closer they have to be timed, and the less often something rare is in it. */
export const ORES: Readonly<Record<Ore, OreInfo>> = {
  stone: { name: 'Rock', gives: { stone: 5 }, chipped: { stone: 3 }, tough: 0.8, eases: 1.2, hides: { rare: 1, epic: 1 }, back: GROWS_BACK_MS },
  amber: { name: 'Amber rock', prized: true, gives: { amber: 2, stone: 3 }, chipped: { amber: 1, stone: 2 }, tough: 1.25, eases: 0.95, hides: { rare: 0.75, epic: 0.6 }, back: GROWS_BACK_MS },
  dawnsilver: { name: 'Silver rock', prized: true, gives: { dawnsilver: 2, stone: 3 }, chipped: { dawnsilver: 1, stone: 2 }, tough: 2, eases: 0.7, hides: { rare: 0.6, epic: 0.35 }, back: 10 * 60_000 },
};
export const isOre = (value: unknown): value is Ore => typeof value === 'string' && Object.hasOwn(ORES, value);

export interface PickInfo {
  /** Blows that a rock takes without any skill. */ blows: number;
  /** How heavy it feels. */ heavy: number;
  /** How much more time it leaves for a good or perfect blow. */ steady: number;
}
/** From the worst to the best. People use the best one in their bag. */
export const PICKS = {
  pick_stone: { blows: 14, heavy: 1, steady: 1 }, pick_amber: { blows: 10, heavy: 1.12, steady: 1.2 }, pick_silver: { blows: 7, heavy: 1.28, steady: 1.4 },
} as const satisfies { readonly [I in ItemId]?: PickInfo };
export type PickId = keyof typeof PICKS;
export const PICK_IDS = Object.keys(PICKS) as PickId[];
export const bestPick = (bag: Readonly<Items>): PickId | null => [...PICK_IDS].reverse().find(id => bag[id]) ?? null;

// ---- a blow ----
/** Milliseconds. sweet: how long to hold for a big blow, how much shorter for each good one before it, and at least. right and perfect: how far off is still good, and perfect, with a plain pickaxe. rests: after this long without a blow, the next one is the first again. */
export const BLOW = { sweet: 820, quicker: 0.8, least: 340, right: 95, perfect: 42, rests: 6000, /** Nobody strikes faster than this. */ apart: 350 } as const;
/** How much harder each good blow in a row hits than the first one. */
export const POWER = [1, 1.35, 1.8, 2.4, 3] as const;
const GOOD = 3, PERFECT = 1.25;
/** How close people stand, from the middle of the rock. */
export const ROCK_REACH = 1.75;
export const ROCK_WIDE = 0.6;

export type Quality = 'perfect' | 'good' | 'early' | 'late';
export const isGood = (quality: Quality) => quality === 'perfect' || quality === 'good';
/** streak: how many good blows came right before. */
export const sweetFor = (streak: number) => Math.max(BLOW.least, BLOW.sweet * BLOW.quicker ** Math.min(streak, POWER.length));
/** How far off a blow may be, in milliseconds. wider: how many times as wide somebody's level makes the perfect part. */
export function timeFor(ore: Ore, pick: PickId, wider = 1) { const wide = ORES[ore].eases * PICKS[pick].steady, right = BLOW.right * wide; return { right, perfect: Math.min(right, BLOW.perfect * wide * wider) }; }
/** off: how many milliseconds after the best moment people let go, or less than 0 before it. */
export function judge(off: number, ore: Ore, pick: PickId, wider = 1): Quality { const { right, perfect } = timeFor(ore, pick, wider), far = Math.abs(off); return far <= perfect ? 'perfect' : far <= right ? 'good' : off < 0 ? 'early' : 'late'; }
/** The share of a whole rock that a blow does. quality: what it counts as, where a knack makes it better. */
export function workOf(off: number, streak: number, ore: Ore, pick: PickId, quality = judge(off, ore, pick)): number {
  const power = isGood(quality) ? GOOD * POWER[Math.min(streak, POWER.length - 1)]! * (quality === 'perfect' ? PERFECT : 1) : 1 + 0.5 * (off < 0 ? clamp(1 + off / sweetFor(streak)) : 1);
  return power / (PICKS[pick].blows * ORES[ore].tough) + 0.001;
}
/** Someone gets everything whole if at least this share of their blows on a rock was good. */
export const WHOLE = 0.6;
export const givesOf = (ore: Ore, whole: boolean) => (whole ? ORES[ore].gives : ORES[ore].chipped);
/** From here on a rock breaks. */
export const DONE = 0.995;

// ---- what is in there now and then ----
export type Rarity = 'rare' | 'epic';
/** Small pieces of rare gems and minerals. Strong gear takes the rare ones, and strong patches the extremely rare ones. They always come on top of what the rock gives. */
export const FINDS = {
  stone: { rare: 'star_iron', epic: 'black_opal' }, amber: { rare: 'blue_amber', epic: 'sunstone' }, dawnsilver: { rare: 'moonstone', epic: 'star_sapphire' },
} as const satisfies Record<Ore, Record<Rarity, ItemId>>;
/** The share of plain rocks that hold one, with a plain pickaxe, no luck and no perfect blow. */
const ODDS: Record<Rarity, number> = { rare: 1 / 15, epic: 1 / 1000 };
/** How many times as likely each gets with a pickaxe, and if every blow was perfect. CLOVER comes on top. They multiply, so it takes all of them together. */
export const BETTER: Record<Rarity, { pick: Record<PickId, number>; perfect: number }> = {
  rare: { pick: { pick_stone: 1, pick_amber: 1.4, pick_silver: 2 }, perfect: 2.4 },
  epic: { pick: { pick_stone: 1, pick_amber: 2, pick_silver: 4 }, perfect: 3.125 },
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
