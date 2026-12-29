// Ways to show what an enemy is without a word. The combat page has buttons for all of them, and the game uses the first of each.
import { APART, query } from '../../address';

/** stars: over its head, one for a Scrapper up to four for a Master, and a big one with its level for a Champion. body: what it has grown. */
export const TIER_WAYS = { both: 'Stars and body', stars: 'Only stars', body: 'Only the body' } as const;
/** details: what the extras of its kind grow and how they move. color: its coat. */
export const TRAIT_WAYS = { both: 'Color and details', color: 'Only color', details: 'Only details' } as const;
export type TierWay = keyof typeof TIER_WAYS; export type TraitWay = keyof typeof TRAIT_WAYS;
export const rankWays: { tier: TierWay; trait: TraitWay } = { tier: 'both', trait: 'both' };
export const waysText = () => `${rankWays.tier}.${rankWays.trait}`;
export const USUAL = waysText();
if (APART) {
  const [tier = '', trait = ''] = (query.get('shows') ?? '').split('.');
  if (Object.hasOwn(TIER_WAYS, tier)) rankWays.tier = tier as TierWay;
  if (Object.hasOwn(TRAIT_WAYS, trait)) rankWays.trait = trait as TraitWay;
}
