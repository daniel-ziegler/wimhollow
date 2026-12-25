// The look of the forest, all in one place. Change these to try another style.
// Colors are plain screen colors. Each plant has a leaf color and up to three petal colors.
export const STYLE = {
  /** Thin lines around leaves and petals. 0 is none, 1 is full. Players can change it in the test panel. */
  outline: 0.75, leafLine: 0x173c3a, petalLine: 0x4a3050,
  /** What sunlight and shade multiply colors by. */
  sun: [1.12, 1.06, 0.92], shade: [0.2, 0.42, 0.74],
  grass: [0x63a548, 0x78b550, 0x4f9646], blades: 0.34, cleared: 0x9aa85a, path: 0xdfc08c, pathEdge: 0xb9935c, bank: 0x74553a,
  water: { shallow: 0x70c0ac, middle: 0x3e9c9c, deep: 0x287a8c, glint: 0xb0e2de, shoreLine: 0xe2f6e8 },
  /** Treetops from their sunniest leaves to their darkest. */
  leaves: [0xcfd36c, 0x97bb5a, 0x639f55, 0x3f815a, 0x2a605a], heart: 0x285c50,
  bark: 0x7d4f3a, barkDark: 0x4a3038, cut: 0xdcb27a, rock: [0xa8a096, 0x77707f], moss: 0x7da552,
  plants: {
    grass: { leaf: 0x67aa49, petals: [] }, fern: { leaf: 0x3f8f52, petals: [] }, broad: { leaf: 0x37804f, petals: [] },
    lupin: { leaf: 0x55994c, petals: [0x7a68d8, 0xe07aa6, 0xf0e2a0] }, foxglove: { leaf: 0x55994c, petals: [0xd45c8c, 0xe893b4, 0xc06ac0] },
    daisy: { leaf: 0x67aa49, petals: [0xfdfaf0, 0xf5cc4a, 0xf28e4a] }, wild: { leaf: 0x6fae55, petals: [0xf4f4ea, 0xc6a4ec, 0xf7d968] },
    reed: { leaf: 0x5f9a4e, petals: [0x8e4a34] },
  },
} as const;
export type PlantKind = keyof typeof STYLE.plants;

/** What the test panel can change while playing. */
export interface ForestSettings { plants: number; outline: number; open: number; leafSize: number; shade: number; fade: boolean }
export const MOST_PLANTS = 40;
export const usualSettings = (): ForestSettings => ({ plants: 10, outline: STYLE.outline, open: 1.9, leafSize: 1, shade: 1, fade: true });
/** The panel's sliders. To try a new one, add it to the settings above and use it in forest.ts. */
export const SLIDERS: readonly { name: Exclude<keyof ForestSettings, 'fade'>; label: string; min: number; max: number; step: number }[] = [
  { name: 'plants', label: 'Plants on each tile', min: 0, max: MOST_PLANTS, step: 1 },
  { name: 'outline', label: 'Outlines', min: 0, max: 1, step: 0.05 },
  { name: 'open', label: 'Opening in the treetops', min: 1, max: 4, step: 0.1 },
  { name: 'leafSize', label: 'Leaf size', min: 0.6, max: 1.6, step: 0.05 },
  { name: 'shade', label: 'Darkness of shade', min: 0, max: 1.3, step: 0.05 },
];
