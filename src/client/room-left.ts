import type { ItemId } from '../rules/items';

/** Whether one more of an item fits into your inventory. The screen of the inventory (ui/features/bag.ts), which knows every slot, fills it in. */
export const roomLeft: { has(item: ItemId): boolean } = { has: () => true };
