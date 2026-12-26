// The metal of the second tier of weapons: a pale rose silver that always looks as if the sun were just coming up on it. Its name is METAL in rules/gear-items.ts.
/** From its shadows to its edges. Everything that is made of it, and the light that comes off it, takes these. */
export const DAWN = { shade: 0x7a5a9c, body: 0xd98fb0, light: 0xffc9b0, edge: 0xfff0dc } as const;
/** What its light looks like where nothing has an element: the outer and the inner color. */
export const DAWNLIGHT = [0xff9fae, 0xfff3dc] as const;
/** Glints that fly off it. */
export const GLINTS = [DAWN.edge, DAWN.light, 0xffa9b8] as const;
