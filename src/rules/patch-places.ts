// Where a patch lies makes it stronger: two rules on trial in the lab (/?test=likes), off in the game.
// likes: every patch likes one thing, and works twice as well while it touches it. gear: a patch works twice as well for touching gear, and three times for touching two pieces. One whose arrow needs gear has that one already, so for it only the others count.
// `work` (patchwork.ts) turns this into Efficacy, the number that everything a patch does goes by. So a patch that only works or doesn't, such as the Grasshopper, likes nothing.
import type { ItemId } from './items';

export type PlacesOn = 'off' | 'likes' | 'gear';
export const isPlacesOn = (value: unknown): value is PlacesOn => value === 'off' || value === 'likes' || value === 'gear';
/** The one switch. It counts for the whole page, so only worlds that run in one page may change it. */
export const PLACES: { on: PlacesOn } = { on: 'off' };
/** How much Efficacy it brings. each: for each piece of gear. */
export const LIKED = { adds: 1, each: 1 };
/** What a patch can like. Few words, each of which people see on the patchwork without reading: a Bug is a bug. */
export type Like = 'bug' | 'plant' | 'heart' | 'element' | 'gear' | 'boots' | 'pendant';
/** Each has one. None likes what its own arrow needs anyway, and what comes early likes what comes early. */
export const LIKES: { readonly [I in ItemId]?: Like } = {
  // The first two patches like each other. Hearts are in the middle of many things, and have only four sides.
  ladybird: 'heart', mosquito: 'heart', turtle: 'heart', healing_patch: 'heart', balm_leaf: 'heart',
  cloth_heart: 'bug', quilted_heart: 'plant', acorn_rattle: 'plant', stag_beetle: 'plant', hedgehog: 'plant', prize_pumpkin: 'plant',
  lucky_penny: 'bug', woodpecker: 'bug', crow_feather: 'bug',
  puffcap: 'element', firecracker: 'element', fireball_patch: 'element', domino: 'element', simmering_pot: 'element',
  quick_feather: 'boots', grumpy_stone: 'boots', spinning_top: 'boots', slingshot: 'boots',
  gem_heart: 'pendant', echo_shell: 'pendant', spirit_bolt: 'pendant', hand_mirror: 'pendant',
  bluebell: 'gear',
};
