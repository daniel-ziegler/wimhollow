// Items that are in your bag already but still fly through the air on the screen. Their "+1" line waits until you see them arrive.
import type { ItemId } from '../rules/items';

/** Each with the time after which its line shows anyway. */
export const arriving = new Map<ItemId, number>();
/** Whether something is still on its way. Cards wait for it, so that they don't hide it. */
export const isArriving = (now: number) => [...arriving.values()].some(until => until > now);
