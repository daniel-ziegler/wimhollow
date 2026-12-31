// How long each tool takes on each tier of trees and rocks. Rare trees always go by it, and all others only where gathering is on trial (rules/gathers.ts). Elsewhere those keep their own toughness.
// Tobias's rule: every tier takes many times longer than the one before, and a better tool helps a little with what is easy and enormously with what is hard.

/** first: seconds for the first tier with a stone tool. tier: how many times longer each tier takes with one. basic: what a silver tool, two steps better, makes of the time for the first tier. gains: what it makes of it once more for each tier above. */
export const HARD = { first: 10, tier: 10, basic: 0.6, gains: 1 / 3 } as const;
/** About how long somebody with some practice takes, in seconds. level: of the tool, from 1 to 5. tier: of the tree or rock, from 1 to 4. With only perfect blows it is less, and with none of them more. */
export const secondsFor = (level: number, tier: number) => { const steps = (level - 1) / 2; return HARD.first * HARD.tier ** (tier - 1) * HARD.basic ** steps * HARD.gains ** (steps * (tier - 1)); };
/** A tool does its own tier, and slowly the next one. Beyond that it does nothing. */
export const manages = (level: number, tier: number) => tier <= level + 1;
/** What a tooltip says: no more exact than anybody could notice. */
export const aboutSeconds = (level: number, tier: number) => { const s = secondsFor(level, tier), step = s < 30 ? 1 : s < 100 ? 5 : 10; return Math.round(s / step) * step; };
