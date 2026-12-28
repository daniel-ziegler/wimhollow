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
  // It made a weapon help friends. The weapon alone decides that now.
  helping_hand: { name: 'Helping Hand', needs: { thistle_tuft: 3, glow_gem: 1 } },
  // Plants, when each one that stayed got a buff of its own.
  bell_oats: { name: 'Bell oats', needs: { buckwheat: 1 } }, bell_oats_seed: { name: 'Bell oats seed', needs: { buckwheat_seed: 1 } },
  crook_barley: { name: 'Crook barley', needs: { buckwheat: 1 } }, crook_barley_seed: { name: 'Crook barley seed', needs: { buckwheat_seed: 1 } },
  braided_rye: { name: 'Braided rye', needs: { buckwheat: 1 } }, braided_rye_seed: { name: 'Braided rye seed', needs: { buckwheat_seed: 1 } },
  dusk_gourd: { name: 'Dusk gourd', needs: { button_squash: 1 } }, dusk_gourd_seed: { name: 'Dusk gourd seed', needs: { button_squash_seed: 1 } },
  // The cooking station has a board of its own.
  chopping_table: { name: 'Chopping Table', needs: { branch: 6, stone: 2 } },
} as const satisfies Record<string, { name: string; needs: Items }>;
/** What grows in a planter instead of a crop that is no longer in the game. */
export const GONE_CROPS: Readonly<Record<string, CropId>> = { bell_oats: 'buckwheat', crook_barley: 'buckwheat', braided_rye: 'buckwheat', dusk_gourd: 'button_squash' };
export type GoneId = keyof typeof GONE_ITEMS;
export const GONE_IDS = Object.keys(GONE_ITEMS) as GoneId[];
export const isGone = (value: unknown): value is GoneId => typeof value === 'string' && Object.hasOwn(GONE_ITEMS, value);
