// Which materials are rare, for the word and the star that people see on them. It follows from where they come from, so a new find is marked by itself.
import { FINDS as IN_TREES, findOf, type Wood } from './chopping';
import { RARE_DROPS, TROPHIES } from './features/drops';
import type { ItemId } from './items';
import { FINDS as IN_ROCKS } from './mining';

/** very: what people find about once in a thousand trees or rocks, before a better tool, good timing and luck. */
const VERY = new Set<ItemId>([...Object.values(IN_TREES).flatMap(f => [f.superb, f.epic]), ...Object.values(IN_ROCKS).map(f => f.epic)]);
const RARE = new Set<ItemId>([
  ...VERY, ...(Object.keys(IN_TREES) as Wood[]).flatMap(wood => [0, 0.99].map(chance => findOf(wood, 'rare', chance))), ...Object.values(IN_ROCKS).map(f => f.rare),
  ...Object.values(RARE_DROPS), ...Object.values(TROPHIES), 'golden_acorn', 'starlit_fruit',
]);
export const rarityOf = (item: ItemId): 'rare' | 'very rare' | null => (VERY.has(item) ? 'very rare' : RARE.has(item) ? 'rare' : null);
