/** What the pictures of a place cover on the screen, in tiles from the middle, and how large they are. */
export const PICTURE = { left: -33, right: 33, top: 32.5, bottom: -28.5, px: 96, cols: 4, rows: 4, /** pixels of the neighbors along each side, for what the wind moves across */ pad: 56 };
/** The farthest that the wind moves anything, in tiles. */
export const SWAY = .5;
/** The map of its ground, in tiles right and down on the screen. */
export const GRID = { left: -30, back: -36, each: .1, wide: 600, deep: 800 };
/** The areas past the first part of the mountain. u, v: where the middle of each lies in the mountain's tiles. The rest is what its own pictures cover, from that middle. */
const area = (u, v, more = {}) => ({ u, v, left: -27, right: 24, top: 20, bottom: -14.5, px: 96, cols: 4, rows: 3, pad: 56, ...more });
export const AREAS = {
  pillars: area(26, 28, { left: -24, top: 17, bottom: -13, right: 22 }), larch: area(52, -5), springs: area(70, 23.5), firs: area(95, -10), crystal: area(111, 23.5), lake: area(142, -7, { bottom: -24, left: -31 }),
};
/** The map of the whole mountain's ground, with the areas. */
export const WHOLE = { left: -30, back: -40, each: .1, wide: 1940, deep: 840 };
