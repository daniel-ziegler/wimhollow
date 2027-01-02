// The look of the forest, all in one place, following the official art style. Change these to try another style.
// Colors are plain screen colors. Each plant has a leaf color and up to three petal colors.
import { LIGHT } from '../palette';

export const STYLE = {
  /** Fine lines around leaves and petals. 0 is none, 1 is full. leafLine and petalLine are what they multiply the color by. */
  outline: 1, leafLine: [0.5, 0.63, 0.66], petalLine: [0.7, 0.56, 0.7], /** The same for treetops and bushes, closer to the leaf's own color. */ treeLine: [0.49, 0.56, 0.59],
  /** In softly shaded plants, what the darkest and the lightest parts of leaves and petals multiply their color by, and the paler color that a petal's light goes toward. */
  soft: { leafDark: [0.62, 0.9, 1.12], leafLight: [1.1, 1.05, 0.82], petalDark: [0.86, 0.66, 1.1], petalLight: [1.04, 1.02, 0.93], glow: [1, 0.9, 0.95] },
  /** What sunlight and shade multiply colors by. */
  sun: LIGHT.sun, shade: LIGHT.shade,
  /** Grass in broad patches: most of it, sunny, cool, and the darkest. blades is how clearly single blades show in between. */
  grass: [0x62aa56, 0x78b954, 0x4c9854, 0x3a8451], blades: 0.05, cleared: 0xb3a56a, bank: 0x6d4f45,
  /** Dirt paths: most of the earth, paler where feet go, crumbled spots, where green comes through, warmer drifts, and half-buried stones. */
  earth: [0xa88a63, 0xbf9f78, 0x71503a, 0x8a8a55, 0xb1855a, 0xa09a98],
  water: { shallow: 0x70c0ac, middle: 0x3e9c9c, deep: 0x287a8c, glint: 0xb0e2de, shoreLine: 0xe2f6e8 },
  /** Treetops from their sunniest leaves to their darkest. */
  leaves: [0xb4ca62, 0x8cb35a, 0x5f9c55, 0x3f8350, 0x2a694c, 0x1c4f43, 0x133a39], heart: 0x1c564a, blossoms: [0xfdf6ea, 0xeda0bd, 0xb9c4f0],
  /** An oak's bark from its deepest shade to its sunniest side, and then its cracks. barkTints are what single trees multiply it by, so that they differ a little. */
  trunk: [0x4f373d, 0x60423c, 0x785240, 0x906548, 0xa67a56, 0x4c3237], barkTints: [[1, 1, 1], [1.16, 1.1, 1.02], [0.84, 0.85, 0.92], [1.02, 1.1, 1.16], [1.1, 0.98, 0.9]],
  bark: [0x8a5a48, 0x68433d, 0x453038], cut: 0xdba468, cutRim: 0xb0714a, rock: [0xc4b9a6, 0x978c98, 0x6a6282], /** The line around a rock, in the shade and in the sun. */ rockLine: [0x453f50, 0x7d7472],
  plants: {
    grass: { leaf: 0x62aa56, petals: [] }, fern: { leaf: 0x3a8450, petals: [] }, broad: { leaf: 0x2f7a50, petals: [] },
    lupin: { leaf: 0x3f8a50, petals: [0x6a5ccb, 0xffec9e, 0xe8568c] }, foxglove: { leaf: 0x3f8a50, petals: [0xe0508a, 0xee86ac, 0xe0508a] },
    daisy: { leaf: 0x4f9a52, petals: [0xfbf8f0, 0xf2b63d, 0xf6cf5c] }, wild: { leaf: 0x5aa254, petals: [0xf7f0cf, 0xc08ed8, 0xf7f0cf] },
    reed: { leaf: 0x3f8a50, petals: [0x8a4a34] }, poppy: { leaf: 0x4f9a52, petals: [0xf0634a, 0xff8f5c, 0xf0634a] }, iris: { leaf: 0x3f8a50, petals: [0xf6f2ff, 0xc3b0ee, 0xa9bdf2] },
    // The Mushroom Hollow's own.
    duskfern: { leaf: 0x493e86, petals: [], stamp: 'fern' }, dusktuft: { leaf: 0x963c81, petals: [], stamp: 'broad' }, spire: { leaf: 0x395e84, petals: [0x70d0cd, 0xea9bd7, 0xa587e6], stamp: 'lupin' }, snowbell: { leaf: 0x50509a, petals: [0xe6f0ff, 0xc8b4f4, 0xe6f0ff], stamp: 'wild' },
    // Where thistle cubs live.
    bracken: { leaf: 0xc08c3c, petals: [], stamp: 'fern' },
    lily: { leaf: 0x3f8a50, petals: [0xf0a3b4, 0xf6c6cc, 0xe88aa0] }, pad: { leaf: 0x66ab55, petals: [] }, boulder: { leaf: 0x86b458, petals: [0xb3a89f] },
  },
  /** The three rare trees, from their sunniest leaves to their darkest. */
  rare: {
    golden: [0xfff0a0, 0xffd95c, 0xf5b93c, 0xdd9230, 0xb86c2c, 0x8f4e2c, 0x6a3a2c], moon: [0xf4faff, 0xcfe0ff, 0xa3bdf5, 0x7a94e0, 0x586fc0, 0x42529a, 0x303b74], ember: [0xffd9a0, 0xffab62, 0xf27c44, 0xd2523a, 0xa33a3e, 0x742d40, 0x4d2338],
  },
  /** The Mushroom Hollow, where it differs from the woods around it. In the same order as above. */
  hollow: {
    grass: [0x816ab1, 0x9d84c4, 0x6f5aa1, 0x604e91], cleared: 0xa388b7, bank: 0x9678b2,
    /** Its dirt paths are a dusky plum, which suits the violet grass. */
    earth: [0x8a6480, 0xa67f95, 0x553a5e, 0x7d649f, 0x966474, 0x9a90aa],
    water: { shallow: 0x2f9a92, middle: 0x15757c, deep: 0x0b4c5c, glint: 0x7fd6cc, shoreLine: 0xbdf5e4 },
    /** Two shades that its trees mix, each from the sunniest leaves to the darkest. */
    pink: [0xd291c6, 0xb566ae, 0x924996, 0x70307c, 0x521f62, 0x371547], violet: [0xb193da, 0x8f69bf, 0x7049a4, 0x533583, 0x3b2566, 0x271749],
    bushes: [[0xa57bc8, 0x7f56aa, 0x5f3d8b, 0x452b6e, 0x311e54, 0x23153f, 0x190f30], [0xc46fae, 0x9f4a90, 0x7c3376, 0x5c235d, 0x421847, 0x2e1034, 0x200b26], [0x8093cc, 0x5f70ae, 0x475590, 0x343f73, 0x262e5a, 0x1a2044, 0x121632]],
    /** Its trees' bark, in the order of `trunk` above: a brown that is darker and more purple than the Meadow's, which Becca chose. `bark` is for stumps. */
    trunk: [0x35202f, 0x4a2e3d, 0x64404a, 0x80575a, 0xa0776f, 0x2c1a28], bark: [0x80575a, 0x64404a, 0x4a2e3d], cut: 0xd9a9a0,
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
