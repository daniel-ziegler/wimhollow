// Items that people may still have in a saved world, but that are no longer in the game. features/given-back.ts gives people what they were made of.
// Their rows stay in the save, so an older version of the game still finds them. Never use one of these ids for something new, or people would have it already.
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
} as const satisfies Record<string, { name: string; needs: Items }>;
export type GoneId = keyof typeof GONE_ITEMS;
export const GONE_IDS = Object.keys(GONE_ITEMS) as GoneId[];
export const isGone = (value: unknown): value is GoneId => typeof value === 'string' && Object.hasOwn(GONE_ITEMS, value);
