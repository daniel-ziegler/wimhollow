// The way that computer players take through each camp of /?test=camps, for isles.ts and allies.ts.
import type { At, IsleId } from '../../src/rules/isles-land';

export type Goal = { go: At } | { hit: string; at: At; /** Not before no more than OUT enemies are left, 0 without it. */ calm?: true } | { open: At } | { clear: true } | { /** Until the camp's chest is there. */ stay: At } | { /** Beside whatever has to be rolled, until it is gone. */ push: true };
export const PLANS: { readonly [I in IsleId]: readonly Goal[] } = {
  drill: [{ go: [-3, -28] }, { go: [4, -20] }, { clear: true }, { go: [2, -11] }, { go: [-2, -6.6] }, { clear: true }, { go: [-1, 3] }, { go: [1, 8] }, { go: [0, 13] }, { clear: true }, { open: [3.6, 23.4] }],
  tower: [{ go: [0, -23] }, { go: [0, -17] }, { go: [-7, -9] }, { go: [-3.4, -1] }, { go: [0, 5] }, { clear: true }, { open: [0, 25] }],
  puffball: [{ go: [0, -23] }, { push: true }, { go: [0, 15] }, { go: [0, 24] }, { clear: true }, { open: [0, 31] }],
  shields: [{ go: [0, -14] }, { go: [-5, -14] }, { go: [-9.4, -9] }, { go: [-9.4, -1] }, { go: [-3, 2] }, { clear: true }, { open: [0, 12.8] }],
  well: [{ go: [0, -17] }, { go: [0, -4] }, { stay: [0, -1.8] }, { clear: true }, { open: [0, -2.6] }],
  brothers: [{ go: [0, -15] }, { go: [0, -9] }, { go: [-7, -4] }, { go: [-13, 3] }, { go: [-6, 4.8] }, { go: [6, 4.4] }, { go: [13, 3] }, { clear: true }, { open: [0, 16.4] }],
  beds: [{ go: [2, -17] }, { go: [3, -9] }, { go: [-6, -5] }, { go: [-6, 1.4] }, { go: [-5, 6] }, { go: [5, 6] }, { go: [6, 12.6] }, { go: [0, 17] }, { clear: true }, { open: [2.6, 21.4] }],
  supper: [{ go: [0, -8] }, { go: [0, -1.6] }, { clear: true }, { open: [3.4, 3.4] }],
  pier: [{ go: [0.8, -12.6] }, { go: [3.4, -6.6] }, { go: [3.6, -2.2] }, { go: [3, 3.4] }, { clear: true }, { open: [1.6, 6.4] }],
  ring: [{ go: [0, -8] }, { clear: true }, { open: [1.6, 7.4] }],
  lair: [{ go: [0, -12] }, { go: [0, -6] }, { go: [-3.4, -3] }, { go: [-3.4, 3] }, { clear: true }, { open: [2.4, 9.2] }],
  town: [{ go: [-20, -45] }, { go: [-20, -29] }, { go: [-25, -21] }, { go: [-24.6, -9] }, { go: [0, -10] }, { go: [24, -9] }, { go: [25, -19] }, { go: [24.4, -9] }, { go: [24, 5] }, { go: [12, 9] }, { go: [0, 7.6] }, { go: [-12, 9] }, { go: [-22, 8] }, { go: [-10, 10] }, { go: [0, 11] }, { go: [0, 24] }, { clear: true }, { open: [2.6, 35] }],
  watch: [{ go: [-6, -31.6] }, { go: [-6, -23.4] }, { go: [0, -12] }, { go: [-3, -9] }, { go: [4.8, -6] }, { go: [4.8, 2] }, { go: [1, 4.6] }, { go: [-5.8, 2.6] }, { go: [-4.8, 12.4] }, { go: [0, 14] }, { clear: true }, { open: [0, 17.4] }],
  lamps: [{ go: [0, -11] }, { go: [-13.6, -10.6] }, { go: [-14.8, -5] }, { go: [-14.8, -1] }, { hit: 'stonered', at: [-17, 1.6] }, { go: [-14, 5] }, { go: [-13.8, 9.4] }, { hit: 'stoneteal', at: [-14.4, 13.4] }, { go: [-13.8, 5] }, { go: [-14.8, -4] }, { go: [-13.6, -10.6] }, { go: [13.6, -10.6] }, { go: [14.8, -5] }, { go: [15, -1] }, { hit: 'stonegold', at: [17, 1.6] }, { go: [9, 4] }, { go: [0, 1.6] }, { clear: true }, { open: [0, 4.4] }],
  quiet: [{ go: [0, -12] }, { go: [0, -6.4] }, { clear: true }, { open: [0, -4] }],
  harbour: [{ go: [0.6, -18.4] }, { go: [5, -10.4] }, { go: [8, -5.6] }, { go: [-4, -3.8] }, { go: [-9, -0.7] }, { go: [-7.6, 4] }, { go: [-5, 12] }, { go: [2, 13.6] }, { go: [8, 14.9] }, { go: [13.6, 14.6] }, { clear: true }, { open: [14, 17.4] }],
  terraces: [{ go: [3, -16] }, { go: [2, -13] }, { go: [-2.6, -11] }, { go: [-2.8, -7] }, { go: [-7, -3.6] }, { go: [1.4, -2] }, { go: [2, 2.4] }, { go: [6, 5] }, { go: [1, 7] }, { go: [0.6, 11.4] }, { go: [-1, 17] }, { clear: true }, { open: [1.8, 20.6] }],
  den: [{ go: [0, -14] }, { go: [4.4, -10] }, { go: [-4.4, -10] }, { go: [-7, -2] }, { go: [-8.6, 2] }, { go: [-5, 8.4] }, { go: [5, 8.4] }, { go: [8.8, 3] }, { go: [5, 8.4] }, { go: [0, 9.4] }, { go: [0, 15] }, { clear: true }, { open: [2.6, 19.4] }],
  court: [{ go: [0, -13.4] }, { go: [0, -6] }, { go: [0, -1] }, { go: [-14, 3.4] }, { go: [0, 0] }, { go: [14, 3.4] }, { go: [0, 6] }, { go: [0, 15] }, { clear: true }, { open: [2.6, 20] }],
};
/** The camps that only stand in the world, for PLACE=world. In the Frozen Five OUT=1 frees the next one while one still fights, and so on. */
export const WORLD_PLANS: { readonly [camp: string]: readonly Goal[] } = {
  band: [{ go: [2, -14] }, { go: [1, -8] }, { clear: true }, { open: [-3.6, 11] }],
  flock: [{ go: [19, -17] }, { go: [13, -16] }, { clear: true }, { open: [-8, 8.4] }],
  pass: [{ go: [-26, -2] }, { go: [-12, 0] }, { clear: true }, { open: [31, 13.6] }],
  quarry: [{ go: [-20, -5] }, { go: [-13, -2] }, { clear: true }, { open: [6.4, 9.8] }],
  twins: [{ go: [0, -15] }, { go: [0, -9] }, { go: [-7, -4] }, { go: [-13, 3] }, { go: [-6, 4.8] }, { go: [6, 4.4] }, { go: [13, 3] }, { clear: true }, { open: [0, 16.4] }],
  frozen: [{ go: [14, -16.4] }, { go: [3, -17] }, { hit: 'icemole', at: [-5, -14], calm: true }, { hit: 'icewolf', at: [-10, -3], calm: true }, { hit: 'icebark', at: [8, 11], calm: true }, { hit: 'icehorn', at: [-13, 10], calm: true }, { hit: 'icelarge', at: [-5, 9], calm: true }, { clear: true }, { open: [-1.4, 10.6] }],
  barracks: [{ go: [0, -36] }, { go: [0, -30] }, { go: [-13, -20] }, { hit: 'drum', at: [-20.4, -10] }, { go: [-19, -12] }, { go: [0, -30] }, { go: [13, -20] }, { hit: 'drum', at: [20.4, -10] }, { go: [19, -12] }, { go: [8, 0] }, { clear: true }, { open: [3.4, 7.4] }],
  larder: [{ go: [0, -36] }, { go: [0, -30] }, { hit: 'hoardgold', at: [5.4, -26.4] }, { go: [-8, -20] }, { go: [-19, -13] }, { hit: 'hoardgreen', at: [-22.6, -8.6] }, { go: [0, -6] }, { go: [19, 0] }, { hit: 'hoardred', at: [23, 5] }, { clear: true }, { go: [13, -2.6] }, { go: [11, 5] }, { go: [5, 8.4] }, { open: [3.6, 8.8] }],
};
