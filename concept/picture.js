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
/** The larger mountain of the divided land, as one climb: u, v: the middle of each area in the mountain's tiles, half as wide and as deep, and how high its ground is. The bridges have a picture of their own. */
const large = (u, v, hw, hd, y, more = {}) => { const high = more.high ?? 0, w = hw + 11, d = hd + 11, cols = Math.ceil(w * 2 / 16), rows = Math.ceil((d * 2 * .643 + 8 + high * .766) / 11), top = d * .643 + high * .766 + 1; return { u, v, y, hw, hd, high, left: -cols * 8, right: cols * 8, top, bottom: top - rows * 11, px: 64, cols, rows, pad: 40 }; };
export const CLIMB = {
  foot: large(-19.7, -37.9, 82, 39, 0, { high: 3 }), larch: large(-137.5, -81.3, 80, 44.7, 3, { high: 3 }), firs: large(-157.8, -168, 95, 51.5, 6, { high: 3 }), lake: large(-14.2, -163.9, 62, 39, 9, { high: 5 }), peaks: large(-61.6, -254.6, 101, 44.7, 9, { high: 9 }),
  bridges: large(103, -46, 40, 44, 0), springs: large(224, -52.8, 73, 42, 0, { high: 4 }), crystal: large(199.7, -178.8, 88, 48.7, 0, { high: 6 }), crossing: large(203, -110, 4, 26, 0),
};
/** The map of its whole ground: tiles right and down from the first number of each, five squares to a tile. */
export const CLIMB_WHOLE = { left: -270, back: -312, each: .2, wide: 2900, deep: 1680 };
