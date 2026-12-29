// Ways to show what an enemy is without a word. The game uses `rankWays`, and the combat page can switch to the way with stars, to compare.
import { APART, query } from '../../address';

/** body: what it has grown, and a small sign at its health bar. both: what it has grown, and stars over its head, as before. stars: only those. */
export const TIER_WAYS = { body: 'On the body', both: 'Stars overhead, as before', stars: 'Only stars' } as const;
/** details: what the extras of its kind grow and how they move. color: its coat. */
export const TRAIT_WAYS = { both: 'Color and details', color: 'Only color', details: 'Only details' } as const;
export type TierWay = keyof typeof TIER_WAYS; export type TraitWay = keyof typeof TRAIT_WAYS;
export const rankWays: { tier: TierWay; trait: TraitWay } = { tier: 'body', trait: 'both' };
export const waysText = () => `${rankWays.tier}.${rankWays.trait}`;
export const USUAL = waysText();
if (APART) {
  const [tier = '', trait = ''] = (query.get('shows') ?? '').split('.');
  if (Object.hasOwn(TIER_WAYS, tier)) rankWays.tier = tier as TierWay;
  if (Object.hasOwn(TRAIT_WAYS, trait)) rankWays.trait = trait as TraitWay;
}
