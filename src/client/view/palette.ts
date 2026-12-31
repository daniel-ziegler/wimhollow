// Every color outside the forest's plants. They come from the project's official art style, chosen by Becca.
// In the comments, each list goes from shaded to sunlit.
export const INK = 0x1d1830;
/** Where the sun is, and what sunlight and shade multiply colors by. */
export const LIGHT = { from: [-0.6, 0.86, 0.42], sun: [1.16, 1.09, 0.93], shade: [0.42, 0.6, 0.735] } as const;

export const COLORS = {
  // The placeholder valley
  sky: 0x24504f, sun: 0xffe3b0, skyLight: 0xa9d8ff, groundLight: 0x5f58a0,
  grass: [0x4a8c50, 0x5a9850, 0x3f8053], path: [0xcda271, 0xc0946a], bank: 0xa27a58, water: 0x2f8f98, bridge: 0xb0714a,
  bark: 0x8a5240, pine: [0x2d6b52, 0x357a55, 0x1f5d50], oak: [0x7fb155, 0x6aa352, 0xb7cf63], rock: [0xa59aa0, 0x7d748f],
  // The style guide
  stones: [0x5a547a, 0x7d748f, 0xa59aa0, 0xc9bda6, 0xe6d9ba], woods: [0x5f3943, 0x8a5240, 0xb0714a, 0xdba468],
  corals: [0x8f3352, 0xc4524a, 0xf0634a, 0xff9a68], teals: [0x1f5768, 0x2f7f83, 0x59b3a4, 0x8fd8c4], golds: [0xb8743c, 0xf2b63d, 0xffdf86, 0xfff3c0],
  /** Gem fruit. */
  roses: [0xa3246e, 0xcf3a82, 0xe85a98, 0xf484b2, 0xfbb4cc],
  violets: [0x5a58bd, 0x6d63c6, 0x8b78d8], pinks: [0xc94f86, 0xd9618f, 0xe27fa6, 0xeda0bd], plums: [0x4b3560, 0x6d4d86, 0x8a65a0, 0xb28bb6],
  leaves: [0x22624c, 0x3a8152, 0x67a457, 0xa3c763],
  /** Thick ice, and what shows dark inside of it. */
  ice: [0x2f4f86, 0x5f93c4, 0x97cbe2, 0xd3eef4],
  /** The mist at the edge of the world: near the ground, higher up, and its rims. */
  mist: [0xb4c6de, 0xdbe6f0, 0xf6f9f6],
  // Things people use often
  gem: 0x6fc8dc, stone: 0xc9bda6, roof: 0xc4524a, wood: 0xb0714a, woodDark: 0x8a5240, iron: 0x3b3566, glow: 0xffdf86,
  leaf: 0x67a457, petals: [0xeda0bd, 0xffdf86, 0xf0634a, 0x8b78d8], skin: 0xc98258, blush: 0xeab98c, boots: 0x5f3943,
  allowed: 0x8fd8c4, refused: 0xf0634a,
  /** One per person, by their look number. */
  cloaks: [0xf0634a, 0x2f7f83, 0xf2b63d, 0x6d63c6, 0xeda0bd, 0x3f74b8, 0xe6d9ba, 0xe07f3c, 0x59b3a4, 0x5a547a, 0xa3c763, 0x8f3352],
} as const;
