// How high the health of an enemy floats, so that its horns, quills and hair don't stick up into it.
import { kindOf, type ImpKind } from '../../../rules/features/kinds';
import { TIER_IDS, tierOf } from '../../../rules/features/kinds/ranks';
import type { SeenImp } from '../../fight';
import { FIGURES } from './figures';
import { rankWays } from './rank-ways';

/** In tiles at its usual size, from Grunt to Champion. Those who aren't here have it at their `tall` in figures.ts. Seen from the camera, only thin tips reach over this, whichever way the enemy looks. */
const OVER: { readonly [K in ImpKind]?: readonly number[] } = {
  imp: [1.6, 1.62, 1.72, 1.8, 1.92, 1.98],
  netter: [1.42, 1.42, 1.6, 1.7, 1.88, 1.96],
  cub: [1.3, 1.32, 1.45, 1.68, 1.8, 1.88],
  thistlurk: [1.38, 1.38, 1.4, 1.75, 1.94, 2],
  hive: [1.95, 1.95, 2, 2, 2.2, 2.32],
  whirl: [1.25, 1.25, 1.6, 1.68, 1.78, 1.84],
  fleecer: [1.7, 1.7, 1.7, 1.8, 2, 2.19],
  oompaw: [2.08, 2.08, 2.08, 2.45, 2.85, 3.15],
};
/** The same for a kind that changes its height: so much more than its `tallNow`. */
const MORE: typeof OVER = { totter: [0, 0, 0, 0.15, 0.4, 0.6] };
/** Where its health bar is now, in tiles over the ground, whether it shows or not. */
export function barHeight(imp: SeenImp): number {
  const { tall, tallNow } = FIGURES[imp.kind], step = rankWays.tier === 'stars' ? 0 : TIER_IDS.indexOf(tierOf(imp.rank));
  return (tallNow ? tallNow(imp) + (MORE[imp.kind]?.[step] ?? 0) : OVER[imp.kind]?.[step] ?? tall) * (kindOf(imp).power?.size ?? 1);
}
