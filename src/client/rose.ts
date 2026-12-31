// Who holds a weapon of rose quartz, for its look and its name. The rule is in rules/features/rose.ts.
import type { ItemId } from '../rules/items';
import { MATERIALS } from './makings/matter';

const all = new Map<number, ReadonlySet<ItemId>>();
export const hearRoses = (who: number, roses: readonly ItemId[]) => { all.set(who, new Set(roses)); };
export const forgetRoses = () => all.clear();
export const isRose = (who: number, item: ItemId): boolean => all.get(who)?.has(item) ?? false;
/** What it is made of then. A bow is of golden wood instead. */
export const roseOf = (item: ItemId): 'rose_quartz' | 'golden_wood' => (item === 'ramhorn_bow' ? 'golden_wood' : 'rose_quartz');
/** The weapons that a binding makes better, and which picture they have then, drawn by scripts/items. */
export const rosePicture = (item: ItemId): string => `${item}-rose`;
export const roseName = (item: ItemId): string => MATERIALS[roseOf(item)].name;
