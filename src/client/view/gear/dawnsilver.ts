// The metal of the second tier of weapons: a bright, cool silver. Its name is METAL in rules/gear-items.ts.
/** From its shadows to its edges. Everything that is made of it, and the light that comes off it, takes these. */
export const DAWN = { shade: 0x5d6a86, body: 0xa3b1c8, light: 0xd9e3ee, edge: 0xfafdff } as const;
/** What its light looks like where nothing has an element: the outer and the inner color. */
export const DAWNLIGHT = [0xa9c2e4, 0xfbfeff] as const;
/** Glints that fly off it. */
export const GLINTS = [DAWN.edge, DAWN.light, 0xb7cdf0] as const;
/** The life inside the Silver Staff: its shadow, its color, its light, and the heart of it. */
export const LIFE = { deep: 0x1f8a5b, body: 0x46cf86, light: 0x9df0b4, heart: 0xf0fff0 } as const;
