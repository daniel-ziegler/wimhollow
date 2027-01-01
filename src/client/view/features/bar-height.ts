// How high the health of an enemy floats, so that its horns, petals and hair don't stick up into it.
import { kindOf, type ImpKind } from '../../../rules/features/kinds';
import { TIER_IDS, tierOf } from '../../../rules/features/kinds/ranks';
import type { SeenImp } from '../../fight';
import { bridgeHigh } from '../decks';
import { FIGURES } from './figures';
import { rankWays } from './rank-ways';

/** In tiles at its usual size, from Grunt to Champion. Those who aren't here have it at their `tall` in figures.ts. Seen from the camera, only thin tips reach over this, whichever way the enemy looks. */
const OVER: { readonly [K in ImpKind]?: readonly number[] } = {
  imp: [1.6, 1.62, 1.72, 1.8, 1.92, 1.98],
  netter: [1.42, 1.45, 1.5, 1.7, 1.82, 1.95],
  cub: [1.3, 1.32, 1.4, 1.5, 1.56, 1.64],
  thistlurk: [1.38, 1.38, 1.5, 1.66, 1.74, 1.86],
  hive: [1.95, 2, 2.05, 2.15, 2.25, 2.45],
  whirl: [1.25, 1.27, 1.42, 1.52, 1.7, 1.9],
  fleecer: [1.7, 1.7, 1.7, 1.76, 1.84, 1.98],
  oompaw: [2.08, 2.15, 2.4, 2.82, 2.95, 3.22],
};
/** The same for a kind that changes its height: so much more than its `tallNow`. */
const MORE: typeof OVER = { totter: [0, 0.06, 0.1, 0.14, 0.18, 0.22], mender: [0.3, 0.32, 0.38, 0.44, 0.52, 0.6], prismhorn: [0, 0.05, 0.13, 0.25, 0.35, 0.5], huffball: [0, 0.15, 0.22, 0.3, 0.36, 0.45], barkguard: [0.65, 0.68, 0.72, 0.78, 0.82, 0.88] };
/** Where its health bar is now, in tiles over the ground, whether it shows or not. On a bridge that is the ground under it. */
export function barHeight(imp: SeenImp): number {
  const { tall, tallNow } = FIGURES[imp.kind], step = rankWays.tier === 'stars' ? 0 : TIER_IDS.indexOf(tierOf(imp.rank));
  return (tallNow ? tallNow(imp) + (MORE[imp.kind]?.[step] ?? 0) : OVER[imp.kind]?.[step] ?? tall) * (kindOf(imp).power?.size ?? 1) + (imp.raised ?? 0) + bridgeHigh(imp.x, imp.z);
}
