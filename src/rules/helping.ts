// Which weapons help friends, and how much. The weapon alone decides whom its clicks are for, see `left` and `right.at` in clicks.ts. Patches never change that: the Helping Hand only makes the help stronger.
// The staffs heal by themselves (features/healing.ts, cloud-staff.ts, right-clicks-more.ts), and so does the sickle. What shields give is in features/helping.ts.
import { CLICKS, type Target } from './clicks';
import type { ItemId } from './items';

/** bare: 1 and the staffs and the sickle heal friends by themselves, 0 and only with a Life Patch, as before. more: what one Helping Hand adds to all help for friends.
 * beam: how many times as much the Wooden Staff's beam heals a friend as STAFF says, because it hits nobody meanwhile. aims: the Wooden Staff's beam goes to a friend who is hurt unless an enemy is nearer to the mouse by more than this, in tiles. sweep: what the Finisher of the Wooden Sickle heals, for the friend who needs it most. */
export const HELPING = { bare: 1, more: 0.5, beam: 2, aims: 1, sweep: 12 };
/** The Finisher of a shield: friends within `tiles` take this part less damage for a while, long enough that whoever goes on fighting keeps it up. most: however many patches make it stronger. */
export const GUARDED = { much: 0.25, lasts: 5000, tiles: 5, most: 0.6 };
/** Which clicks heal, and so need a Life Patch without `HELPING.bare`. */
const HEALS: { readonly [I in ItemId]?: readonly ('left' | 'right')[] } = { bloom_staff: ['left'], cloud_staff: ['left', 'right'], harvest_sickle: ['left'] };
/** Whom a click of this weapon is for. life: whether it has a Life Patch. */
export function targetOf(item: ItemId, click: 'left' | 'right', life = false): Target {
  const clicks = CLICKS[item], at = (click === 'left' ? clicks?.left : clicks?.right?.at) ?? 'enemies';
  return HEALS[item]?.includes(click) && !HELPING.bare && !life ? 'enemies' : at;
}
/** Whether this weapon helps friends with any click, so that a Helping Hand does something for it. */
export const canHelp = (item: ItemId, life = false) => targetOf(item, 'left', life) !== 'enemies' || targetOf(item, 'right', life) !== 'enemies';
