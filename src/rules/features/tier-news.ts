// What the browser hears of the second tier of weapons, see tiers.ts, cloud-staff.ts and storm-staff.ts.
import type { Adventure, Note } from '../adventure';
import type { Element } from './build';

export type TierNews = { by: number; x: number; z: number } & (
  /** far: how far it flies, in tiles. */
  | { t: 'feather'; element: Element | null; dir: number; far: number; wide: number }
  | { t: 'toll'; element: Element | null; far: number }
  /** A wave of light leaves the Silver Wand, or a ring if dir is null. nth: which pulse of its combo. */
  | { t: 'wave'; element: Element | null; dir: number; far: number; big: number; nth: number }
  /** Lightning from the Silver Staff through everyone on the path, or into thin air. power: how far it was charged, from 0 to 1. */
  | { t: 'bolt'; path: readonly (readonly [x: number, z: number, /** Of an enemy, and 0 for a boss or nobody. */ id: number])[]; hits: boolean; power: number }
  /** A magic bolt leaves the Silver Staff, or breaks off one. far: how far it flies. size: how wide it is. power: how far it was charged, from 0 to 1. See magic-bolt.ts. */
  | { t: 'orb'; id: number; element: Element | null; dir: number; far: number; speed: number; size: number; power: number; small: boolean }
  /** It flies on in another direction from here. */
  | { t: 'bends'; id: number; dir: number }
  /** It ends here. wide: how far it bursts. met: the small enemy that it hit first. mended: whom it healed. 0 for none. */
  | { t: 'spent'; id: number; wide: number; hits: number; met: number; mended: number }
  /** Someone begins to charge the Silver Staff or the Silver Spear, or gives it up. */
  | { t: 'charge'; on: boolean; /** How much wider than usual what they charge will burst. */ bigger?: number }
  /** The tip of a spear met somebody here. */
  | { t: 'tip'; dir: number });
export const tellTier = (adventure: Adventure, news: TierNews) => adventure.news('tiers', news as unknown as Note);
