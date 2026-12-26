/** What the pictures of a place cover on the screen, in tiles from the middle, and how large they are. */
export const PICTURE = { left: -33, right: 33, top: 32.5, bottom: -28.5, px: 96, cols: 4, rows: 4, /** pixels of the neighbors along each side, for what the wind moves across */ pad: 56 };
/** The farthest that the wind moves anything, in tiles. */
export const SWAY = .5;
/** The map of its ground, in tiles right and down on the screen. */
export const GRID = { left: -30, back: -36, each: .1, wide: 600, deep: 800 };
