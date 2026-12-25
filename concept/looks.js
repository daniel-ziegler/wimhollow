// The five looks, from the simplest to the most detailed.
const none = { crack: 0, moss: 0, patch: 0, pits: 0, lichen: 0, damp: 0, stroke: 0, edge: 0, facet: 0, uneven: 0, wobble: 0, chips: 0, ledges: 0 };
export const LOOKS = [
  { id: 'pebble', name: 'Smooth Pebble', ...none, sides: 6, slopes: 5, round: 7, soft: 5, uneven: .05, wobble: .03, bands: 3, damp: .5,
    tones: [0x6a6480, 0x85809a, 0xb0abae, 0xd6cfc0, 0xe6dec8], pick: { tones: [0x8a8296, 0xa8a0a8, 0xd8cfbd, 0xf4ead0, 0xf4ead0] } },
  { id: 'facet', name: 'Clean Cut', ...none, sides: 7, slopes: 5, chips: 5, round: 60, soft: 70, facet: .16, wobble: .035, bands: 4, edge: .014, damp: .4,
    tones: [0x57516f, 0x7a728c, 0xa39ba0, 0xc6bba8, 0xe2d6ba], pick: { tones: [0x857b90, 0xa79da2, 0xd2c6b2, 0xeee2c6, 0xf8eed4] } },
  { id: 'worn', name: 'Worn Lavender', ...none, sides: 6, slopes: 6, chips: 4, ledges: 2, round: 19, soft: 15, facet: .1, uneven: .16, wobble: .08, bands: 4, edge: .024, moss: .262, shine: .42, crack: .4, crackSize: 1.3, patch: .55, damp: .8, pits: .1,
    tones: [0x474663, 0x64647f, 0x85879f, 0xa5a8b8, 0xc3c5cd], warm: [1.1, .97, 1.02], cool: [.93, .98, 1.05], lip: 0xe4e4ea, mossTones: [0x4a6344, 0x73874c, 0x9aa85c], pick: { tones: [0x74738f, 0x9294aa, 0xb9bcc9, 0xdadce2, 0xeeeff0] } },
  { id: 'river', name: 'Mossy Riverbank', ...none, sides: 7, slopes: 6, chips: 7, ledges: 1, round: 34, soft: 34, facet: .22, uneven: .2, wobble: .09, bands: 4, edge: .02, moss: .275, crack: .53, seeds: [44, 5, 21], crackSize: 1.9, patch: .8, damp: 1, stroke: .5, pits: .06,
    tones: [0x4d4759, 0x716a7a, 0x9c918f, 0xc4b198, 0xdcc9aa], warm: [1.08, .97, .92], cool: [.93, .97, 1.04], lip: 0xf4e4c4, pick: { tones: [0x7d7480, 0xa0949a, 0xcbbba6, 0xe8d8ba, 0xf6e8cc] } },
  { id: 'ancient', name: 'Ancient Stone', ...none, sides: 8, slopes: 8, chips: 16, ledges: 3, round: 42, soft: 48, facet: .42, uneven: .36, wobble: .12, bands: 4, edge: .026, moss: .305, crack: .58, seeds: [19, 0, 66], crackSize: 2.5, patch: 1, damp: 1, stroke: 1, pits: .2, lichen: .9,
    tones: [0x403c52, 0x645e72, 0x8f8788, 0xb9aa96, 0xd8c8aa], warm: [1.1, .96, .9], cool: [.9, .97, 1.07], lip: 0xf6e8ca, pick: { tones: [0x776e7e, 0x9b9096, 0xc6b7a3, 0xe6d6b8, 0xf6e8cc] } },
];

// Second round. `like` takes the shapes of an earlier look, by its place in the list.
const [, facet, , river] = LOOKS;
LOOKS.push(
  { ...facet, id: 'cutriver', name: 'Mossy Clean Cut', like: 1, tones: river.tones, pick: river.pick, warm: river.warm, cool: river.cool, lip: river.lip,
    facet: .19, uneven: .07, wobble: .05, edge: .017, chips: 6, ledges: 1, round: 48, soft: 55, moss: .235, splits: [3, 1.2, 0], shine: .4, patch: .4, damp: .8 },
  { ...river, pick: { tones: [0x5c5564, 0x80767f, 0xaa9d98, 0xcfbda4, 0xe2d1b3], moss: .3 }, id: 'calmriver', name: 'Mossy Riverbank, fewer cracks', like: 3, splits: [3, 1.2, 0], shine: .36 },
);
