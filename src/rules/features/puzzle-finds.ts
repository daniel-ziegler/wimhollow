// What someone finds in the cave of a puzzle that has nothing new to teach them, because they know its recipe already, for instance from what a friend found: a few of something common from around there, and now and then one rare find.
// None of these parts teaches the group a recipe or wakes a boss (`FROM_PARTS` in rules/teaches.ts), so nothing comes before its time.
import type { Adventure } from '../adventure';
import { listItems, type ItemId, type Items } from '../items';
import { mountainOf } from '../mountain';
import type { Player } from '../world';
import { inHollow } from './gathering-spots';

/** How often it is a rare one. */
export const RARE = 0.15;
interface Pool { readonly common: readonly Items[]; readonly rare: readonly ItemId[] }
export const POOLS = {
  forest: { common: [{ branch: 5 }, { stone: 5 }, { reed: 3 }, { glow_gem: 2 }, { soft_fur: 2 }, { thistle_tuft: 2 }], rare: ['golden_acorn', 'owl_feather', 'star_iron'] },
  hollow: { common: [{ glowcap: 4 }, { stone: 5 }, { bell_petal: 2 }, { glow_gem: 2 }, { thistle_tuft: 2 }], rare: ['golden_acorn', 'star_iron', 'blue_amber'] },
  mountain: { common: [{ cloud_wool: 2 }, { horn_chip: 2 }, { amber: 2 }, { glow_gem: 3 }], rare: ['red_resin', 'blue_amber', 'moonstone'] },
} as const satisfies Record<string, Pool>;

/** Call it once for each person and puzzle. They stand in its cave, so it is where they are. */
export function findInstead(adventure: Adventure, player: Player) {
  const { land } = adventure, where = land.map.mountain && mountainOf(land.map).isBeyond(player.x, player.z) ? 'mountain' : inHollow(land, player) > 0.5 ? 'hollow' : 'forest', { common, rare }: Pool = POOLS[where];
  const oneOf = <T>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(adventure.random() * list.length))]!;
  const found: Items = adventure.random() < RARE ? { [oneOf(rare)]: 1 } : oneOf(common);
  adventure.give(player, found);
  for (const [got, many] of listItems(found)) adventure.news('bag', { got, many }, player);
}
