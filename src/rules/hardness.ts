// How long each axe takes on a rare tree. All other trees and rocks keep their own toughness.
// Tobias's rule: a better tool helps enormously with what is hard, so that much better gear forgives mistakes.

/** first: seconds for the first tier with a stone tool. tier: how many times longer each tier takes with one. basic: what a silver tool, two steps better, makes of the time for the first tier. gains: what it makes of it once more for each tier above. */
export const HARD = { first: 10, tier: 10, basic: 0.6, gains: 1 / 3 } as const;
/** About how long somebody with some practice takes, in seconds. level: of the axe, from 1 to 5. tier: of the tree, the level that it takes. With only perfect blows it is less, and with none of them more. */
export const secondsFor = (level: number, tier: number) => { const steps = (level - 1) / 2; return HARD.first * HARD.tier ** (tier - 1) * HARD.basic ** steps * HARD.gains ** (steps * (tier - 1)); };
