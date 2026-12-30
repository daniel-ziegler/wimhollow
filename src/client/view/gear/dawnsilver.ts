// The metal of the second tier of weapons: a bright, cool silver. Its name is METAL in rules/gear-items.ts.
/** From its shadows to its edges. Everything that is made of it, and the light that comes off it, takes these. */
export const DAWN = { shade: 0x5d6a86, body: 0xa3b1c8, light: 0xd9e3ee, edge: 0xfafdff } as const;
/** The two crystals above it, from their shadows to their edges: the pink one of the Mushroom Hollow, and the dark one of the Glowing Deeps. */
export const ROSE = { deep: 0xd9618f, main: 0xf5a3c0, pale: 0xffe3ea } as const, NIGHT = { deep: 0x3a3590, main: 0x6f63e0, pale: 0xb9c4ff } as const;
/** What its light looks like where nothing has an element: the outer and the inner color. */
export const DAWNLIGHT = [0xa9c2e4, 0xfbfeff] as const;
/** Glints that fly off it. */
export const GLINTS = [DAWN.edge, DAWN.light, 0xb7cdf0] as const;
/** The life inside the Silver Wand: its shadow, its color, its light, and the heart of it. */
export const LIFE = { deep: 0x1f8a5b, body: 0x46cf86, light: 0x9df0b4, heart: 0xf0fff0 } as const;
