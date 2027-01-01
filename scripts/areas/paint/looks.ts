// @ts-nocheck
// What each area changes in the game's colors and light. The rest stays as in the game, so that an area still belongs to its biome.
export const LOOKS = {
  giants: { mossy: true, light: s => { s.uShade.value.set(.33, .5, .62); }, style: { grass: [0x4f9455, 0x66a555, 0x3f8453, 0x2f7050] } },
  birches: { painted: true },
  flowers: { painted: true, style: { soft: { leafDark: [.52, .8, 1.05] } } },
  brook: {},
  caps: { painted: true, run: '1.', foot: 'vec3(.5, .42, .74)', style: { hollow: { grass: [0x8465aa, 0xa07fbe, 0x70529a, 0x5c4488] } } },
  glow: { style: { hollow: { grass: [0x6460b4, 0x7a7ac6, 0x5550a2, 0x474492] } }, light: s => { s.uTint.value.set(.27, .28, .55); s.uTop.value.set(1.15, 1.1, 1.1); s.uDark.value = .86; } },
  // The stumps and the log are brown, which Becca asked for: near the bark of the Hollow's trees (`hollow.trunk` in style.ts), but less purple.
  shelves: { style: { hollow: { grass: [0x8468a6, 0xa184b8, 0x715696, 0x614886], trunk: [0x3a2426, 0x51352f, 0x6b483b, 0x886050, 0xa88068, 0x2e1c20] } } },
  puffs: { painted: true, run: '1.', foot: 'vec3(.55, .42, .8)', style: { hollow: { grass: [0x8965be, 0xa47fd1, 0x7452ab, 0x5e4198] } } },
};
