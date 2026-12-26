// What the browser hears of the second tier of weapons, see tiers.ts and cloud-staff.ts.
import type { Adventure, Note } from '../adventure';
import type { Element } from './build';

export type TierNews = { by: number; x: number; z: number } & (
  /** far: how far it runs, in tiles. */
  | { t: 'crescent'; element: Element | null; dir: number; far: number; wide: number }
  | { t: 'toll'; element: Element | null; far: number }
  /** pulses: when it heals, and ms: when it is gone, both in milliseconds from now. */
  | { t: 'cloud'; element: Element | null; wide: number; pulses: readonly number[]; ms: number }
  /** The tip of a spear met somebody here. */
  | { t: 'tip'; dir: number });
export const tellTier = (adventure: Adventure, news: TierNews) => adventure.news('tiers', news as unknown as Note);
