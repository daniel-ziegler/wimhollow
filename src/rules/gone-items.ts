// Items that people may still have in a saved world, but that are no longer in the game. features/given-back.ts gives people what they were made of, or something like them.
// Their rows stay in the save, so an older version of the game still finds them. Never use one of these ids for something new, or people would have it already.
import type { CropId } from './crops';
import type { Items } from './items';

export const GONE_ITEMS = {
  // The off-hands that Tobias took out, to come up with better ones.
  glow_lantern: { name: 'Glow Lantern', needs: { glow_gem: 3, reed: 3 } },
  spool_quiver: { name: 'Spool Quiver', needs: { birch_wood: 1, reed: 3, soft_fur: 1 } },
  pincushion: { name: 'Pincushion', needs: { thistle_tuft: 4, soft_fur: 2 } },
  swallowtail: { name: 'Swallowtail', needs: { stone: 4, whirl_feather: 2, reed: 2 } },
  fiddlehead: { name: 'Fiddlehead', needs: { reed: 5, moon_moss: 2, glow_gem: 2 } },
  // Patches that did little that others don't, taken out to keep the Patchwork easy to learn.
  root_knot: { name: 'Root Knot', needs: { branch: 5, moon_moss: 2 } },
  twine: { name: 'Twine', needs: { reed: 6, soft_fur: 1 } },
  // Taken out when elements began to spread to whatever touches their patch, because levels do what these did.
  friendship_braid: { name: 'Friendship Braid', needs: { golden_silk: 3, reed: 4, soft_fur: 2, golden_leaf: 1, star_sapphire: 1 } },
  acorn_cup: { name: 'Acorn Cup', needs: { golden_silk: 3, birch_wood: 2, bark_curl: 1, silver_acorn: 1, golden_leaf: 1 } },
  rainbow_ribbon: { name: 'Rainbow Ribbon', needs: { golden_silk: 3, reed: 4, bell_petal: 1, sunstone: 1, star_sapphire: 1 } },
  // Taken out because another patch does the same: the Quick Feather, the Clothespin and the Hourglass.
  dragonfly: { name: 'Dragonfly', needs: { blue_silk: 3, reed: 4, whirl_feather: 2, owl_feather: 1 } },
  clothesline: { name: 'Clothesline', needs: { violet_silk: 3, birch_wood: 4, reed: 4, red_resin: 1, silver_acorn: 1 } },
  pocket_watch: { name: 'Pocket Watch', needs: { violet_silk: 2, amber: 4, wobble_stone: 3, star_iron: 1 } },
  // It made a weapon help friends. The weapon alone decides that now.
  helping_hand: { name: 'Helping Hand', needs: { thistle_tuft: 3, glow_gem: 1 } },
  // Plants, when each one that stayed got a buff of its own.
  bell_oats: { name: 'Bell oats', needs: { buckwheat: 1 } }, bell_oats_seed: { name: 'Bell oats seed', needs: { buckwheat_seed: 1 } },
  crook_barley: { name: 'Crook barley', needs: { buckwheat: 1 } }, crook_barley_seed: { name: 'Crook barley seed', needs: { buckwheat_seed: 1 } },
  braided_rye: { name: 'Braided rye', needs: { buckwheat: 1 } }, braided_rye_seed: { name: 'Braided rye seed', needs: { buckwheat_seed: 1 } },
  dusk_gourd: { name: 'Dusk gourd', needs: { bellsquash: 1 } }, dusk_gourd_seed: { name: 'Dusk gourd seed', needs: { bellsquash_seed: 1 } },
  // The cooking station has a board of its own.
  chopping_table: { name: 'Chopping Table', needs: { branch: 6, stone: 2 } },
  // Materials that only one or two recipes took. Tobias wanted far fewer of them, each in at least three recipes.
  golden_wart: { name: 'Golden wart', needs: { ember: 1 } }, shear_blade: { name: 'Shear blade', needs: { living_thread: 1 } }, golden_clapper: { name: 'Golden clapper', needs: { storm_pearl: 1 } },
  imp_thorn: { name: 'Imp’s thorn', needs: { golden_mane: 1 } }, royal_honey: { name: 'Royal honey', needs: { golden_mane: 1 } },
  steady_stone: { name: 'Unshakable stone', needs: { whirl_eye: 1 } }, whole_bell: { name: 'Whole bell', needs: { whirl_eye: 1 } },
  golden_fleece: { name: 'Golden fleece', needs: { mountain_heart: 1 } }, whole_horn: { name: 'Whole horn', needs: { mountain_heart: 1 } },
  big_acorn: { name: 'Purple acorn', needs: { golden_acorn: 1 } }, curly_wood: { name: 'Curly purple wood', needs: { oak_wood: 2 } }, red_cone: { name: 'Birch catkin', needs: { red_resin: 1 } },
  ice_shard: { name: 'Ice shard', needs: { cloud_wool: 1 } }, rose_truffle: { name: 'Rose truffle', needs: { golden_acorn: 1 } }, rose_truffle_seed: { name: 'Rose truffle spore', needs: { moonmorel_seed: 1 } },
  moon_truffle: { name: 'Moon truffle', needs: { moonmorel: 1 } }, moon_truffle_seed: { name: 'Moon truffle spore', needs: { moonmorel_seed: 1 } },
  button_squash: { name: 'Button squash', needs: { bellsquash: 1 } }, button_squash_seed: { name: 'Button squash seed', needs: { bellsquash_seed: 1 } },
  lantern_gourd: { name: 'Lantern gourd', needs: { acorn_squash: 1 } }, lantern_gourd_seed: { name: 'Lantern gourd seed', needs: { acorn_squash_seed: 1 } },
  scrambled_egg: { name: 'Scrambled egg', needs: { pilfered_sausage: 1 } }, cloud_cheese: { name: 'Cloud cheese', needs: { grumble_honey: 1 } },
  buttered_squash: { name: 'Buttered Button Squash', needs: { roasted_squash: 1 } }, shining_buttered_squash: { name: 'Buttered Button Squash, boosted', needs: { shining_roasted_squash: 1 } },
  truffle_rounds: { name: 'Golden Moon Truffle Rounds', needs: { morel_skewers: 1 } }, shining_truffle_rounds: { name: 'Golden Moon Truffle Rounds, boosted', needs: { shining_morel_skewers: 1 } },
  gourd_puree: { name: 'Lantern Gourd Purée', needs: { baked_acorn_squash: 1 } }, shining_gourd_puree: { name: 'Lantern Gourd Purée, boosted', needs: { shining_baked_acorn_squash: 1 } },
  // Bags for what people gather, for some days in the lab. Tobias decided that everything goes into the one inventory.
  gather_bag: { name: 'Gatherer’s Bag', needs: { brook_flax: 4, branch: 8 } }, gather_bag_amber: { name: 'Amber Gatherer’s Bag', needs: { brook_flax: 12, branch: 8, amber: 5 } }, gather_bag_silver: { name: 'Silver Gatherer’s Bag', needs: { brook_flax: 24, branch: 8, amber: 5, dawnsilver: 6 } },
} as const satisfies Record<string, { name: string; needs: Items }>;
/** What grows in a planter instead of a crop that is no longer in the game. */
export const GONE_CROPS: Readonly<Record<string, CropId>> = { bell_oats: 'buckwheat', crook_barley: 'buckwheat', braided_rye: 'buckwheat', dusk_gourd: 'bellsquash', lantern_gourd: 'acorn_squash', button_squash: 'bellsquash', moon_truffle: 'moonmorel', rose_truffle: 'moonmorel' };
export type GoneId = keyof typeof GONE_ITEMS;
export const GONE_IDS = Object.keys(GONE_ITEMS) as GoneId[];
export const isGone = (value: unknown): value is GoneId => typeof value === 'string' && Object.hasOwn(GONE_ITEMS, value);
