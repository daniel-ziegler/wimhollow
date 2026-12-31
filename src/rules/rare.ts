// The four steps of rarity and what players read for each, and which materials are rare, for the word and the star that people see on them. It follows from where they come from, so a new find is marked by itself.
import { FINDS as IN_TREES, findOf, type Rarity, type Wood } from './chopping';
import { RARE_DROPS, TROPHIES } from './features/drops';
import type { ItemId } from './items';
import { FINDS as IN_ROCKS } from './mining';

/** The only place with these words, everywhere in the game. The ids are older than the words: `superb` reads Epic and `epic` reads Legendary. */
export const RARITY_WORDS: Readonly<Record<Rarity, string>> = { uncommon: 'Uncommon', rare: 'Rare', superb: 'Epic', epic: 'Legendary' };

/** What people find about once in a thousand trees or rocks, before a better tool, good timing and luck. */
const SUPERB = new Set<ItemId>(Object.values(IN_TREES).map(f => f.superb)), EPIC = new Set<ItemId>([...Object.values(IN_TREES), ...Object.values(IN_ROCKS)].map(f => f.epic));
const RARE = new Set<ItemId>([
  ...(Object.keys(IN_TREES) as Wood[]).flatMap(wood => [0, 0.99].map(chance => findOf(wood, 'rare', chance))), ...Object.values(IN_ROCKS).map(f => f.rare),
  ...Object.values(RARE_DROPS), ...Object.values(TROPHIES), 'golden_acorn', 'starlit_fruit',
]);
export const rarityOf = (item: ItemId): Exclude<Rarity, 'uncommon'> | null => (EPIC.has(item) ? 'epic' : SUPERB.has(item) ? 'superb' : RARE.has(item) ? 'rare' : null);
