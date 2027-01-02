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
  | { t: 'orb'; id: number; element: Element | null; dir: number; far: number; speed: number; size: number; power: number; small: boolean; /** A patch threw it, and no staff. */ flung?: true; /** It leaves the staff only so many milliseconds from now. */ in?: number }
  /** Someone who has drawn back the Silver Staff begins to swing it forward, and what is on its tip leaves so many milliseconds from now. The browser waits for this, so that the swing and the flight are one movement however slow the connection is. */
  | { t: 'throws'; in: number }
  /** It flies on in another direction from here. */
  | { t: 'bends'; id: number; dir: number }
  /** It ends here. wide: how far it bursts, or how wide what stays there is. lasts: for how long that stays, in milliseconds, or 0. ends: how far it bursts after that. x, z: the middle of whoever it hit first, or where it was. met: that enemy, 0 for a boss, and null for nobody. */
  | { t: 'spent'; id: number; wide: number; hits: number; met: number | null; lasts: number; ends: number }
  /** It pours out of the Silver Staff for so long, in a cone that goes along with them. half: how wide to each side, in radians. */
  | { t: 'pours'; element: Element | null; dir: number; power: number; far: number; half: number; lasts: number }
  /** Someone begins to charge the Silver Staff or the Silver Spear, or gives it up. */
  | { t: 'charge'; on: boolean }
  /** The tip of a spear met somebody here. */
  | { t: 'tip'; dir: number });
export const tellTier = (adventure: Adventure, news: TierNews) => adventure.news('tiers', news as unknown as Note);
