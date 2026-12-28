// The divided land, as Becca drew it up over five pictures: a start on a plateau with cliffs and a deep river around it, more room before the Mushroom Hollow, and rivers, rocks and steps between the areas.
// All places here are those of the wide land (`intro-3`), before divided-land.ts moves the southern part away from the start. Once people play there, never change it: a newer map needs a new list and a new name in lands.ts.
import type { Beach } from './coast';

type Point = readonly [x: number, z: number];

/** How far everything past the start's river moves away from it, along x and along z. Whole chunks, so that what stands there keeps its place in them. */
export const FURTHER_OFF = 40;
/** The strip that is stretched to make that room. For places across the way it moves (x - z), where the strip begins and ends along it (x + z). */
export const STRETCH: readonly (readonly [across: number, from: number, to: number])[] = [[-338, 396, 506], [-184, 397, 495], [-134, 371, 464], [-100, 367, 456], [-47, 366, 440], [-9, 368, 426], [25, 370, 415], [63, 372, 420], [96, 377, 435], [162, 398, 484], [256, 414, 537], [370, 420, 552]];

/** The middle of the deep river around the start, from the sea in the east to the sea in the west. */
export const DEEP_RIVER: readonly Point[] = [[172, -6], [161, 6], [156.5, 22], [164.4, 44.3], [179.7, 71.5], [197.5, 97.4], [207.6, 125.6], [204.4, 140.6], [190.6, 153], [178.4, 169.6], [160, 171], [138.7, 168.6], [108.3, 154], [80.3, 139.1], [43.4, 130.5], [23.8, 137.1], [-4, 146], [-30, 150]];
/** The two bridges over it: past the Seamantis to the Hollow, and to the west. `turn` is one of the painted bridges, see brook.ts. */
export const OUT_OF_THE_START = [{ x: 197.2, z: 147, turn: 4 }, { x: 168.7, z: 170.4, turn: 3 }] as const;

/** The river around the Giant Flowers, from its spring near the birches to the sea. */
export const FLOWER_RIVER: readonly Point[] = [[428.9, 119.5], [416.3, 121.8], [398.5, 131.4], [364, 158.8], [356.3, 196.8], [350.1, 240.5], [364.9, 287.3], [397.7, 321.6], [436.2, 317.9], [482.2, 318.4], [532, 337.3], [574.8, 362.6], [607.5, 396.9], [622, 406.5], [636, 411], [652, 411], [668, 413]];
/** Where it runs out as drawn, straight into the sea: its last course (which ends close to the mouth, because the sea knows only of what is near its end), in place of the last five spots, and the middle of its mouth. */
export const FLOWER_END: readonly Point[] = [[601.6, 394.8], [616, 406.5], [629, 418.5], [641, 430], [652, 441]], FLOWER_MOUTH = { x: 634, z: 423 } as const;
export const FLOWER_SPRING = { x: 427.6, z: 119.6, reach: 5.2 } as const;

/** Rocks in rows, with many ways through: mossy ones between the forest's areas, light ones in the Hollow. */
export const RIDGES: readonly { readonly line: readonly Point[]; readonly hollow: boolean }[] = [
  { hollow: false, line: [[222.3, 630.8], [206, 594.4], [190.4, 562.9], [179.3, 500], [170.5, 439.6], [146.1, 384.2], [135, 339.5], [127.9, 309.4]] },
  { hollow: false, line: [[200.6, 295], [190, 313.6], [171.1, 327]] },
  { hollow: true, line: [[349.7, 414], [386.6, 386.3], [413.4, 351.2]] },
  { hollow: true, line: [[367.5, 403.5], [404.2, 452.4], [434.9, 506.7], [471.2, 565.2], [502.8, 620.5]] },
  { hollow: true, line: [[407.1, 360.5], [461.1, 410.3], [501.9, 455.6], [542.6, 482.6], [592.4, 501.5], [622.6, 510.8]] },
  { hollow: true, line: [[490.8, 665.9], [502.8, 620.5], [531.9, 577.9], [546.5, 555.7], [579.5, 529.6], [622.6, 510.8], [680, 532], [708.7, 551.7]] },
];

/** The rim above the Birch Grove, which lies lower, from the northern shore to the eastern one. The grove is on the left of whoever goes along it. */
export const GROVE_RIM: readonly Point[] = [[352, 74], [366, 84], [378.2, 89.6], [397.9, 97.3], [422.4, 106.3], [444.9, 115.1], [471.3, 124.2], [497.9, 129.4], [520.2, 142.1], [544.4, 156.8], [558.7, 176.7], [580, 190.3], [595.1, 213.1], [620.3, 226.9], [646.3, 223.5], [668.6, 219.8], [684, 212], [706, 206]];

/** Winding ways through the Hollow in place of the straight ones: stone, then dirt. */
export const HOLLOW_WAYS: readonly (readonly Point[])[] = [
  [[232.1, 197.4], [234.3, 219.1], [252.9, 229.7], [250.6, 255.4], [263.8, 278.2], [288.3, 287.1], [295.7, 309.6], [321.2, 317.6], [345.8, 322.8], [354.3, 344.3], [371.1, 352.8], [381.1, 382.1], [407.1, 396.9], [411, 423.5], [434.9, 433.8], [467.4, 445.6], [481.7, 473.7], [483.7, 510.2], [503.4, 536.2], [537.5, 543.7], [557.7, 560.1], [564.8, 590.2], [590, 604]],
  [[411, 423.5], [407.1, 444.4], [390.9, 449.8], [388.7, 473.6], [403.1, 491.6], [394.2, 516.1], [402.6, 537.6], [427.1, 546.6], [430.3, 576.5], [419.8, 595.1], [431.9, 618.7], [458.2, 629.7], [464.6, 655]],
  [[427.1, 546.6], [455.1, 543.2], [464, 518.8], [483.7, 510.2]],
  [[434.9, 433.8], [445.5, 415.2], [468.5, 414.5], [477.2, 395.8], [498.2, 396.9], [509.6, 417.6], [536.5, 417.1], [548.8, 438.9], [577.4, 440.4], [588.7, 463], [616.3, 467.3], [627.5, 491.9]],
  [[509.6, 417.6], [506.5, 440.5], [512.6, 469.6], [481.7, 473.7]],
  [[588.7, 463], [581.5, 491.4], [588.3, 525.3], [578.3, 552.6], [557.7, 560.1]],
  [[564.8, 590.2], [557.7, 616.7], [533.1, 627.9], [525.8, 658.2]],
  [[559.8, 419.8], [556.7, 433.5], [548.8, 438.9]],
  [[263.8, 278.2], [254.1, 297.8], [235.8, 299.7]],
  [[252.9, 229.7], [282.4, 215.9], [295.9, 196.5], [295.2, 173.4]],
];
export const NEWER_DIRT: readonly (readonly Point[])[] = [
  // Past the Hollow bridge toward the birches, and over the west bridge to the woods under the giant trees.
  [[205.4, 158.6], [214, 160.5], [227.2, 153.6], [240.3, 140.8], [256.8, 136.9], [269.7, 138]],
  [[183.1, 124.9], [173.4, 137.3], [167.6, 156.1], [168.7, 170.4], [170.2, 180.3], [160.7, 196.1], [146, 202], [131, 199.5], [118, 204], [107, 215], [100, 228], [95.6, 246]],
  [[480, 233], [486.4, 201.7], [508.3, 185.5], [514.6, 158.1], [525.8, 144.3], [545.5, 135.7], [553.4, 112.2]],
  [[563.5, 267.1], [609.4, 269.5], [644.2, 245.4], [674.3, 238.3], [686.8, 219.8], [674.3, 201.9], [646.2, 188.9], [611.5, 174.7], [585.7, 135.9]],
  [[328.2, 540], [346, 547.6], [359.9, 538.7], [377.9, 542.6], [399.4, 535.1]],
  [[582, 380.7], [571.8, 391.6], [571.5, 407.4], [559.8, 419.8]],
];
/** Older ways that the forest takes back, and one beside them that stays. */
export const LOST_WAYS: readonly (readonly Point[])[] = [
  [[185, 118], [190.6, 114], [201, 113.4], [212, 117], [224, 118.6], [231, 120.6], [262, 134.5]],
  [[238, 214], [240, 220], [248, 246], [262, 274], [290, 298], [326, 314], [364, 346], [390, 392], [430, 432], [470, 474], [512, 524], [552, 566], [590, 600]],
  [[430, 432], [404, 480], [404, 530], [430, 580], [456, 622]], [[430, 432], [480, 402], [540, 426], [604, 466]],
  [[331, 540], [352, 540], [398, 540]], [[579, 385], [560, 420]], [[113, 148], [110.4, 162], [108, 173], [106.4, 184], [104.6, 193], [102, 206], [99.6, 218]],
  [[203, 156.6], [209.4, 164], [215.6, 172.4], [221.4, 180.4], [226.6, 188.6], [231, 195.5]],
];
/** The way from the bridge to the Hollow, in place of the last of those. Unlike everything else here this lies on the new ground, where it is meant to be. */
export const TO_THE_HOLLOW: readonly Point[] = [[197.6, 129], [193.4, 136.4], [192.6, 141.9], [197.2, 147], [201.8, 152.1], [205.6, 159], [207.4, 165.5], [206, 172], [214.5, 180.5], [226.5, 184.5], [230.5, 196], [240.5, 205], [252.5, 208.5], [256.5, 220], [266.5, 228], [272.1, 237.4]];
/** Puzzles that lay where the deep river runs now, on the new ground. */
export const MOVED_GARDENS = { 'even-2': [243, 191], 'mole-first': [205, 74], 'hogs-small': [92, 172] } as const satisfies { readonly [board: string]: Point };
export const KEPT_WAY: readonly Point[] = [[172.6, 115.6], [181, 120.4], [189, 127.4], [194.6, 136.6]];

/** The upper edge of the start's plateau, from the west to the deep river, on ground that lies past the edge of the map: headlands, and one that hooks around a bay below the mountain. The coast roughens it like the rest. */
export const TOP_EDGE: readonly Point[] = [[26.7, 118.1], [10.6, 114.4], [-4.7, 131.8], [-21.7, 127.1], [-32.0, 131.8], [-40.2, 114.6], [-29.8, 98.9], [-35.0, 88.0], [-48.2, 94.5], [-57.0, 87.8], [-69.7, 92.0], [-77.0, 76.7], [-66.0, 67.7], [-64.8, 52.9], [-45.5, 52.0], [-39.1, 38.9], [-45.1, 26.2], [-35.2, 10.9], [-25.1, 9.9], [-10.3, -8.0], [5.0, -7.2], [16.3, -21.0], [16.4, -32.9], [36.7, -44.8], [40.7, -56.6], [61.7, -55.5], [69.1, -40.3], [58.6, -32.6], [57.0, -20.3], [43.9, -16.6], [39.0, -5.9], [49.7, 0.9], [49.6, 11.9], [66.0, 9.9], [74.0, -5.5], [85.2, -9.2], [91.0, -29.0], [108.5, -33.9], [114.7, -23.0], [128.4, -28.0], [132.6, -17.3], [143.2, -17.7]];

/** Sand between the river's mouth where the trader stands and that of the deep river, and all along the grove. No driftwood lies there. `inland`: how far the sand reaches from the water. */
export const MORE_SAND: readonly (Beach & { readonly inland?: number })[] = [
  { x: 7, z: 190, wide: 14, inland: 11 }, { x: 8, z: 176, wide: 14, inland: 12 }, { x: 12, z: 163, wide: 13, inland: 11 },
  // The mouth of the flower river.
  { x: 636, z: 410, wide: 14, inland: 9 },
];

/** The middle of the wide part of the Mushroom Hollow, which lies lower than the woods around it. Its rim begins this way from there, at its neck, and goes around in so many turns of 1.5 degrees. */
export const HOLLOW_MIDDLE = { x: 262, z: 238 } as const, HOLLOW_FROM: Point = [0.992, -0.125], HOLLOW_TURNS = 167;
