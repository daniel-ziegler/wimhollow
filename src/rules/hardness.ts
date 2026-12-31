// How long each tool takes for each tier of trees and rocks, and which it can't gather yet.
// Tobias's rules: nothing takes longer than 60 seconds, beyond that the tool bounces off. A better tool helps a little with what is easy and enormously with what is hard.

/** Seconds for somebody with some practice, by the level of the tool, from stone to nightglass. null: it bounces off. With only perfect blows it is less, and with none of them more. */
export const TIMES = {
  1: [10, 8, 6, 5, 4],
  2: [null, 45, 20, 9, 4],
  3: [null, null, 60, 17, 4],
  4: [null, null, null, 33, 5],
  /** Nightglass, the hardest of all. */ 5: [null, null, null, 60, 6],
} as const satisfies Record<number, readonly (number | null)[]>;
export type Tier = keyof typeof TIMES;
export const TIERS = [1, 2, 3, 4, 5] as const satisfies readonly Tier[];
/** level: of the tool, from 1 to 5. */
export const manages = (level: number, tier: Tier) => (TIMES[tier][level - 1] ?? null) !== null;
/** Only for what the tool manages. For the rest it says the longest there is, so that nothing gets quick by mistake. */
export const secondsFor = (level: number, tier: Tier): number => TIMES[tier][level - 1] ?? 60;
