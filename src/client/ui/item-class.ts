// What kind of thing an item is, in a word or two: "Bug · 1 pocket", "Material". It follows from the rules, so a new item has it by itself.
import { cropFrom } from '../../rules/crops';
import { isDelicious, isDishId, isExquisite, isShining } from '../../rules/dishes';
import { isFood } from '../../rules/food';
import { THREAD_ITEMS } from '../../rules/golden-thread';
import { itemInfo, WEAR, type ItemId } from '../../rules/items';
import { FITS, isTrinket } from '../../rules/planters';
import { RARITY_WORDS, rarityOf } from '../../rules/rare';
import { KINDS, elementOf, pieceOf, roomOf } from '../../rules/patchwork';
import { KIND_NAMES } from './kind-text';

/** Only for what doesn't show it in the rules. */
const CLASSES: { readonly [I in ItemId]?: string } = {
  rose_binding: 'Upgrade', golden_thread: 'Upgrade', ...Object.fromEntries(Object.keys(THREAD_ITEMS).map(id => [id, 'Upgrade'])), chest_key: 'Key', spark: 'Keepsake', golden_thimble: 'Boss key', waking_coal: 'Boss key', sky_bell: 'Boss key', living_thread: 'Boss part', ember: 'Boss part', storm_pearl: 'Boss part',
  planter: 'Garden', garden_plot: 'Garden', planter_row: 'Garden', long_planter: 'Garden', shade_cover: 'Garden', rain_chain: 'Garden', heirloom_seed: `${RARITY_WORDS.epic} seed`, ...Object.fromEntries(FITS.map(item => [item, isTrinket(item) ? 'Trinket' : 'Garden'])), pail: 'Garden', pail_lily: 'Garden', cooking_fire: 'Cooking', recipe_book: 'Cooking', stone_wall: 'Building', lantern: 'Building', spirit_lamp: 'Building', homeward_button: 'Tool', spirit_whistle: 'Tool', deeper_backpack: 'Tool', flax_backpack: 'Bag', amber_backpack: 'Bag', golden_backpack: 'Bag', canoe: 'Tool', moon_piece: 'Tool', whet_amber: 'Garden', whet_silver: 'Garden',
};
export function classOf(item: ItemId): string {
  const rarity = rarityOf(item), piece = pieceOf(item), { group, wear } = itemInfo(item);
  if (piece && (!piece.free || piece.joins || piece.conducts)) {
    const { health, chain, charm, sewn, braids, rooms } = piece, kind = KINDS[item], what = elementOf(item) ? 'Element' : health ? 'Heart' : chain ? chain.starts ? 'Chain starter' : chain.does === 'casts' ? 'Spell' : 'Chain' : !charm || braids || rooms ? 'Connector' : sewn && 'change' in sewn && !kind ? 'Area' : kind ? null : 'Charm', pockets = roomOf(item);
    return [...(kind ? [KIND_NAMES[kind]] : []), ...(what ? [what] : []), pockets ? `${pockets} ${pockets === 1 ? 'pocket' : 'pockets'}` : 'no pocket'].join(' · ');
  }
  return wear ? WEAR[wear] : CLASSES[item] ?? (cropFrom(item) ? 'Seed' : isExquisite(item) || isDelicious(item) || isShining(item) || isDishId(item) || item === 'fine_star_salad' ? 'Dish' : isFood(item) ? 'Food' : group === 'tools' ? 'Tool' : rarity ? `${RARITY_WORDS[rarity]} material` : 'Material');
}
