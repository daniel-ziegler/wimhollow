// Whether rare things are drawn in the look of rare-look.ts. By itself, because tests read what item pictures need without a page.
import type { ItemId } from '../../rules/items';
import { rankOf } from './find-rank';

/** rare-look.ts sets it. */
export const rareLook = { on: false };
/** The step of a rare thing while that look is on. Null for everything else. */
export const rareNow = (item: ItemId) => (rareLook.on ? rankOf(item) : null);
