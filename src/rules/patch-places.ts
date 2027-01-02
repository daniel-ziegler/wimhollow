// Where a patch lies makes it stronger. `/?test=likes&places=off` in the lab is how it was before. Only a few patches have it, where it says itself: a Ladybird on a plant, a Mosquito at a heart. All others only need to touch or point at the right thing.
// `work` (patchwork.ts) turns it into Efficacy, the number that everything a patch does goes by. So a patch that only works or doesn't, such as the Grasshopper, can't like anything.
// Cloth Hearts are the ones to put more into: sewn together they make one bigger heart, see CLOTH.
import type { ItemId } from './items';

export type PlacesOn = 'off' | 'likes';
export const isPlacesOn = (value: unknown): value is PlacesOn => value === 'off' || value === 'likes';
/** The one switch. It counts for the whole page, so only worlds that run in one page may change it. */
export const PLACES: { on: PlacesOn; /** Only for that trial: patches that rest until after the alpha aren't listed, because a test world has every item. */ basics: boolean } = { on: 'likes', basics: false };
/** How much Efficacy it brings to touch what one likes. */
export const LIKED = { adds: 0.5 };
/** Cloth Hearts that hang together. each: so much more health for every one of them, for each other one. most: so many fit on a patchwork. from: with so many together, each also heals `heals` a second, but only in a fight, so that food stays the way to recover afterwards. */
export const CLOTH = { each: 5, most: 6, from: 4, heals: 0.5 };
/** What a patch can like. Few words, each of which people see on the patchwork without reading: a Bug is a bug. */
export type Like = 'bug' | 'plant' | 'heart' | 'element' | 'boots' | 'cloth';
/** None likes what its own arrow needs anyway. */
export const LIKES: { readonly [I in ItemId]?: Like } = {
  cloth_heart: 'cloth',
  // These two like each other, and people can have both with their first picks.
  ladybird: 'plant', bluebell: 'bug',
  mosquito: 'heart', healing_patch: 'heart', stag_beetle: 'plant', woodpecker: 'bug', quick_feather: 'boots', firecracker: 'element',
};
