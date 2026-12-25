// The look of the forest, all in one place, following the official art style. Change these to try another style.
// Colors are plain screen colors. Each plant has a leaf color and up to three petal colors.
import { LIGHT } from '../palette';

export const STYLE = {
  /** Fine lines around leaves and petals. 0 is none, 1 is full. leafLine and petalLine are what they multiply the color by. */
  outline: 1, leafLine: [0.17, 0.27, 0.34], petalLine: [0.3, 0.2, 0.34],
  /** What sunlight and shade multiply colors by. */
  sun: LIGHT.sun, shade: LIGHT.shade,
  /** Grass in broad patches: most of it, sunny, cool, and the darkest. blades is how clearly single blades show in between. */
  grass: [0x62aa56, 0x78b954, 0x4c9854, 0x3a8451], blades: 0.05, cleared: 0xb3a56a, path: 0xeed4a4, pathDark: 0xdebc8a, pathEdge: 0xc49c70, pebble: 0xd8cdb2, pebbleDark: 0xa59aa0, bank: 0x6d4f45,
  water: { shallow: 0x70c0ac, middle: 0x3e9c9c, deep: 0x287a8c, glint: 0xb0e2de, shoreLine: 0xe2f6e8 },
  /** Treetops from their sunniest leaves to their darkest. */
  leaves: [0xb4ca62, 0x8cb35a, 0x5f9c55, 0x3f8350, 0x2a694c, 0x1c4f43, 0x133a39], heart: 0x1c564a, blossoms: [0xfdf6ea, 0xeda0bd, 0xb9c4f0],
  bark: [0x8a5a48, 0x68433d, 0x453038], cut: 0xdba468, rock: [0xc4b9a6, 0x978c98, 0x6a6282], moss: [0xa0c45a, 0x6aa352],
  plants: {
    grass: { leaf: 0x62aa56, petals: [] }, fern: { leaf: 0x3a8450, petals: [] }, broad: { leaf: 0x2f7a50, petals: [] },
    lupin: { leaf: 0x3f8a50, petals: [0x6a5ccb, 0xffec9e, 0xe8568c] }, foxglove: { leaf: 0x3f8a50, petals: [0xe0508a, 0xee86ac, 0xe0508a] },
    daisy: { leaf: 0x4f9a52, petals: [0xfbf8f0, 0xf2b63d, 0xf6cf5c] }, wild: { leaf: 0x5aa254, petals: [0xf7f0cf, 0xc08ed8, 0xf7f0cf] },
    reed: { leaf: 0x3f8a50, petals: [0x8a4a34] }, poppy: { leaf: 0x4f9a52, petals: [0xf0634a, 0xff8f5c, 0xf0634a] }, iris: { leaf: 0x3f8a50, petals: [0xf6f2ff, 0xc3b0ee, 0xa9bdf2] },
    lily: { leaf: 0x3f8a50, petals: [0xf0a3b4, 0xf6c6cc, 0xe88aa0] }, pad: { leaf: 0x66ab55, petals: [] }, boulder: { leaf: 0x86b458, petals: [0xb3a89f] },
  },
} as const;
export type PlantKind = keyof typeof STYLE.plants;

/** What the test panel can change while playing. */
export interface ForestSettings { plants: number; outline: number; open: number; leafSize: number; shade: number; fade: boolean }
export const MOST_PLANTS = 40;
export const usualSettings = (): ForestSettings => ({ plants: 14, outline: STYLE.outline, open: 3.4, leafSize: 1, shade: 1, fade: true });
/** The panel's sliders. To try a new one, add it to the settings above and use it in forest.ts. */
export const SLIDERS: readonly { name: Exclude<keyof ForestSettings, 'fade'>; label: string; min: number; max: number; step: number }[] = [
  { name: 'plants', label: 'Plants on each tile', min: 0, max: MOST_PLANTS, step: 1 },
  { name: 'outline', label: 'Outlines', min: 0, max: 1, step: 0.05 },
  { name: 'open', label: 'Opening in the treetops', min: 1, max: 5, step: 0.1 },
  { name: 'leafSize', label: 'Leaf size', min: 0.6, max: 1.6, step: 0.05 },
  { name: 'shade', label: 'Darkness of shade', min: 0, max: 1.3, step: 0.05 },
];
