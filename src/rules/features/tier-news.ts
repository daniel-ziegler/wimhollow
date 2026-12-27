// What the browser hears of the second tier of weapons, see tiers.ts, hurl.ts, cloud-staff.ts and storm-staff.ts.
import type { Adventure, Note } from '../adventure';
import type { Element } from './build';

export type TierNews = { by: number; x: number; z: number } & (
  /** far: how far they fly, in tiles, one for each of FEATHERS.fan. */
  | { t: 'feathers'; element: Element | null; dir: number; far: readonly number[]; wide: number }
  /** echo: the second, softer ring. */
  | { t: 'toll'; element: Element | null; far: number; echo: boolean }
  | { t: 'hurl'; element: Element | null; dir: number; far: number; wide: number }
  /** A chime flies from here to there, in so many milliseconds. foe: it goes to an enemy. */
  | { t: 'chime'; element: Element | null; to: readonly [x: number, z: number]; ms: number; foe: boolean }
  /** pulses: when it heals, and ms: when it is gone, both in milliseconds from now. */
  | { t: 'sunrise'; element: Element | null; wide: number; pulses: readonly number[]; ms: number }
  /** Lightning from a staff through everyone on the path, or into thin air. power: how far it was charged, from 0 to 1. leaps: a small one that leapt from it during a swing. */
  | { t: 'bolt'; path: readonly (readonly [x: number, z: number])[]; hits: boolean; power: number; leaps?: true }
  /** Someone begins to charge the Storm Staff, or gives it up. */
  | { t: 'charge'; on: boolean }
  /** The tip of a spear met somebody here. */
  | { t: 'tip'; dir: number });
export const tellTier = (adventure: Adventure, news: TierNews) => adventure.news('tiers', news as unknown as Note);
