// Which weapons help friends, and how much. The weapon alone decides whom its clicks are for, see `left` and `right.at` in clicks.ts. Patches never change that.
// The staffs heal by themselves (features/healing.ts, cloud-staff.ts, right-clicks-more.ts), and so does the sickle. What shields give is in features/helping.ts.
import { CLICKS, type Target } from './clicks';
import type { ItemId } from './items';

/** bare: 1 and the staffs and the sickle heal friends by themselves, 0 and only with a Life Patch, as before.
 * beam: how many times as much the Wooden Staff's beam heals a friend as STAFF says, because it hits nobody meanwhile. aims: the Wooden Staff's beam goes to a friend who is hurt unless an enemy is nearer to the mouse by more than this, in tiles. clear: a friend with full health gets the beam only while no enemy is in reach, or if the mouse is on them and every enemy is further from it than this, in tiles. sweep: what the Finisher of the Wooden Sickle heals, for the friend who needs it most. */
export const HELPING = { bare: 1, beam: 2, aims: 1, clear: 3, sweep: 12 };
/** A shield that flies by, thrown or sent out as a ghost: friends within `tiles` of its way take this part less damage for a while. Its swings help nobody else. */
export const GUARDED = { much: 0.25, lasts: 5000, tiles: 1.5 };
/** Which clicks heal, and so need a Life Patch without `HELPING.bare`. */
const HEALS: { readonly [I in ItemId]?: readonly ('left' | 'right')[] } = { bloom_staff: ['left'], cloud_staff: ['left', 'right'], moonwood_lantern: ['left'], harvest_sickle: ['left'] };
/** Whom a click of this weapon is for. life: whether it has a Life Patch, and for the right click of the Silver Staff whether Life is its first element. */
export function targetOf(item: ItemId, click: 'left' | 'right', life = false): Target {
  const clicks = CLICKS[item], at = (click === 'left' ? clicks?.left : clicks?.right?.at) ?? 'enemies';
  // The garden that Life makes of its right click also heals friends (features/magic-bolt.ts).
  if (item === 'storm_staff' && click === 'right' && life) return 'both';
  return HEALS[item]?.includes(click) && !HELPING.bare && !life ? 'enemies' : at;
}
