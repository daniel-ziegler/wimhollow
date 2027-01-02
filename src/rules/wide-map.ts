// What lies where on the wide land: its ponds, its paths, the puzzles, and the areas that have a character of their own.
// wide-land.ts turns this into land. Once people play there, never change it: a newer map needs a new list and a new name in lands.ts.
import type { ImpKind } from './features/kinds';
import type { Layout } from './redrawn-land';
import type { TO_HOLLOW } from './trail';

/** How far the Mushroom Hollow is from where it was first, in whole chunks. */
export const HOLLOW_BY = { x: 104, z: 88 };
/** The stone path, from the end of the first trail to a little way into the Hollow. */
export const TO_WIDE_HOLLOW: typeof TO_HOLLOW = [
  [106.6, 35.8], [111, 40.6], [113.6, 47], [114.6, 55], [117, 63.4], [122.4, 71], [129.6, 77.6], [137.4, 84], [143.6, 92], [148, 101.6], [155, 108.6], [163.6, 112], [172.6, 115.6], [181, 120.4], [189, 127.4], [194.6, 136.6], [197.4, 147], [202.6, 156], [209.4, 164], [215.6, 172.4], [221.4, 180.4], [226.6, 188.6], [232, 197.4],
];
/** Dirt paths: the old one from the start to the first garden, and those that lead off the stone path to places worth a look. */
export const WIDE_DIRT: Layout['dirt'] = [
  [[57.09, 62.29], [60.32, 63.15], [64.76, 62.77], [71.71, 60.15], [73.78, 57.71], [74.46, 51.9]],
  // Past the ruin and the moth, and round to the stone path.
  [[63, 66.4], [67.6, 72], [71.4, 78.6], [77, 85.4], [85.6, 89], [95.6, 88], [105.6, 84], [114.6, 79], [123.4, 73.4]],
  // To the imp camp.
  [[143.6, 91], [150.6, 86.4], [158.4, 84.6], [166.4, 87], [174, 88.6]],
  // To the thistle down in the south.
  [[86, 90], [88.6, 99], [88, 110], [94, 120], [106, 127.6], [112.6, 138], [113, 150], [110.4, 162], [108, 173], [106.4, 184]],
  // To Honeywood in the east.
  [[181, 119.4], [190.6, 114], [201, 113.4], [212, 117], [224, 118.6], [234, 121.4]],
];
/** The same since `wide-10`, without the two that led new players away near the start, because Becca wants nothing to distract them there. The way to Thistle Down begins far off in the woods now, and none leads to the imp camp. */
export const CALM_DIRT: Layout['dirt'] = [WIDE_DIRT[0]!, WIDE_DIRT[1]!, WIDE_DIRT[3]!.slice(6), WIDE_DIRT[4]!];
/** Ponds in the forest that nobody had seen before. */
export const WIDE_PONDS: Layout['ponds'] = [
  [[24.15, 250.0], [23.81, 251.87], [22.54, 253.74], [20.0, 254.89], [17.23, 254.08], [16.04, 251.94], [15.83, 250.0], [16.5, 248.28], [17.52, 246.35], [20.0, 244.96], [23.03, 245.54], [23.99, 248.04]],
  [[44.36, 300.0], [46.06, 302.98], [43.44, 305.06], [40.0, 304.63], [37.84, 303.19], [34.68, 302.61], [32.33, 300.0], [35.67, 297.87], [37.79, 296.74], [40.0, 293.88], [43.84, 294.35], [44.41, 297.84]],
  [[124.6, 300.0], [123.75, 301.84], [121.87, 302.76], [120.0, 304.7], [117.01, 304.41], [115.2, 302.36], [115.19, 300.0], [116.27, 298.17], [118.1, 297.2], [120.0, 295.78], [123.19, 295.31], [125.24, 297.43]],
  [[79.51, 345.0], [79.45, 347.18], [78.03, 349.46], [75.0, 351.02], [71.41, 350.29], [69.68, 347.61], [70.76, 345.0], [70.4, 342.74], [72.22, 340.9], [75.0, 338.58], [78.79, 339.42], [79.67, 342.71]],
  [[157.12, 385.0], [155.26, 387.58], [152.41, 388.55], [150.0, 389.53], [147.13, 389.22], [143.9, 387.99], [142.49, 385.0], [144.97, 382.53], [147.65, 381.54], [150.0, 380.53], [152.94, 380.67], [156.3, 381.91]],
  [[219.12, 345.0], [218.94, 346.93], [218.3, 349.86], [215.0, 348.96], [213.17, 347.69], [210.61, 347.15], [208.42, 345.0], [210.77, 342.92], [212.91, 341.92], [215.0, 340.74], [218.02, 340.56], [219.21, 342.93]],
  [[35.74, 390.0], [35.22, 392.56], [32.82, 394.15], [30.0, 393.96], [28.29, 392.52], [26.16, 391.88], [24.08, 390.0], [25.0, 387.54], [27.06, 385.68], [30.0, 386.33], [31.79, 387.37], [33.88, 388.1]],
  [[265.75, 390.0], [265.78, 392.84], [263.56, 395.24], [260.0, 396.03], [257.39, 393.84], [256.39, 391.77], [254.14, 390.0], [254.14, 387.12], [256.46, 384.79], [260.0, 384.53], [262.33, 386.57], [263.88, 388.09]],
  [[335.53, 370.0], [335.52, 372.71], [333.7, 375.44], [330.0, 376.15], [327.22, 374.09], [326.21, 371.86], [325.09, 370.0], [324.77, 367.43], [326.36, 364.65], [330.0, 363.62], [333.04, 365.53], [334.1, 367.99]],
  [[402.28, 330.0], [400.29, 332.6], [397.43, 333.57], [395.0, 334.01], [392.28, 334.0], [388.49, 333.19], [387.87, 330.0], [389.64, 327.37], [392.85, 326.84], [395.0, 326.18], [397.99, 325.6], [401.39, 326.86]],
  [[416.61, 255.0], [414.19, 257.05], [411.76, 257.58], [410.0, 259.54], [406.91, 259.55], [405.48, 257.22], [406.36, 255.0], [405.83, 252.95], [407.0, 250.58], [410.0, 250.77], [411.98, 252.09], [414.24, 252.92]],
  [[387.1, 190.0], [384.92, 192.41], [382.57, 193.78], [380.0, 195.86], [376.11, 195.72], [374.98, 192.46], [375.24, 190.0], [374.18, 187.14], [376.55, 184.92], [380.0, 185.18], [382.61, 186.16], [385.78, 187.17]],
  [[409.32, 120.0], [409.98, 122.44], [408.71, 125.46], [405.0, 125.72], [402.71, 123.38], [400.17, 122.37], [397.37, 120.0], [399.2, 117.15], [402.55, 116.39], [405.0, 115.8], [408.48, 114.87], [410.62, 117.24]],
  [[367.53, 75.0], [365.64, 77.77], [362.79, 79.11], [360.0, 78.66], [357.75, 78.32], [354.82, 77.54], [352.8, 75.0], [354.22, 72.17], [357.36, 71.11], [360.0, 71.51], [362.47, 71.36], [365.41, 72.34]],
  [[399.73, 30.0], [398.2, 31.57], [397.07, 33.05], [395.0, 34.99], [391.74, 34.79], [389.76, 32.57], [390.3, 30.0], [391.66, 28.36], [392.65, 26.54], [395.0, 25.32], [398.01, 25.57], [399.8, 27.65]],
  [[324.76, 30.0], [325.45, 32.67], [322.79, 34.11], [320.0, 33.63], [317.76, 33.29], [314.9, 32.5], [314.67, 30.0], [316.47, 28.27], [317.8, 26.76], [320.0, 24.55], [323.04, 25.53], [323.54, 28.26]],
  [[333.94, 120.0], [334.32, 122.12], [333.24, 124.77], [330.0, 125.09], [327.65, 123.45], [326.33, 121.8], [325.9, 120.0], [325.6, 117.84], [326.73, 115.19], [330.0, 114.94], [332.42, 116.44], [333.53, 118.27]],
  [[243.99, 40.0], [244.03, 41.98], [243.2, 44.71], [240.0, 45.18], [237.47, 43.72], [236.65, 41.64], [235.66, 40.0], [235.79, 37.93], [237.11, 35.75], [240.0, 34.84], [242.39, 36.48], [243.59, 38.24]],
  [[261.47, 95.0], [259.29, 97.11], [257.12, 98.13], [255.0, 98.07], [252.5, 98.68], [249.77, 97.57], [249.05, 95.0], [250.51, 92.8], [253.05, 92.12], [255.0, 91.38], [257.21, 91.75], [260.09, 92.5]],
  [[164.52, 240.0], [163.63, 241.78], [162.66, 243.91], [160.0, 246.11], [156.23, 245.55], [154.2, 242.85], [155.47, 240.0], [156.17, 238.12], [157.13, 235.77], [160.0, 233.8], [163.51, 234.84], [165.12, 237.49]],
  [[114.36, 250.0], [113.43, 251.68], [112.24, 253.29], [110.0, 255.31], [106.99, 254.43], [105.53, 252.19], [105.8, 250.0], [106.5, 248.28], [107.55, 246.4], [110.0, 244.59], [112.99, 245.6], [114.32, 247.88]],
  [[294.86, 140.0], [293.94, 141.93], [291.49, 142.19], [290.0, 142.78], [287.46, 143.75], [286.17, 141.88], [286.78, 140.0], [286.87, 138.46], [287.62, 136.5], [290.0, 136.49], [291.63, 137.61], [293.39, 138.34]],
  [[209.48, 230.0], [208.18, 231.56], [207.12, 233.12], [205.0, 234.55], [202.67, 233.43], [201.83, 231.56], [200.27, 230.0], [200.5, 227.79], [202.71, 226.62], [205.0, 226.76], [207.5, 226.32], [209.97, 227.56]],
  [[63.57, 240.0], [63.95, 241.94], [62.5, 243.69], [60.0, 244.96], [57.45, 243.75], [56.67, 241.63], [56.57, 240.0], [56.5, 238.28], [57.47, 236.27], [60.0, 235.1], [62.17, 236.8], [62.98, 238.54]],
];
/** Where the Seamantis hangs. */
export const WIDE_GLADE = { x: 158, z: 131, radius: 12 };
/** Where she hangs since `wide-9`: 7 tiles from the stone path, so that whoever walks along it sees her, on a phone too. The older glade stays open below it.
 * `edge`: a spot on the path, and which way it is from there to her. What grows on the other side of the path stays. */
export const NEAR_GLADE = { x: 164, z: 119.7, radius: 12, edge: { x: 163.6, z: 112, toX: -0.371, toZ: 0.928 } };
/** Where she hangs in the world `divided`: 3 tiles further into the same glade, 10 from the middle of the path, so that people can walk past. Only she moves, and nothing that grows there. */
export const FURTHER_IN = { x: 162.9, z: 122.5 };

type Point = readonly [x: number, z: number];
/** Ground that a hedge of roses closes off all around, and the ways through it. */
export interface Hedge {
  /** Raise this when it should stand elsewhere, and saved worlds plant it again. */
  readonly planted: number;
  /** `stage`: how many gates people have to open before they can be there. */
  readonly clearings: readonly { readonly x: number; readonly z: number; readonly reach: number; readonly stage: number }[];
  /** The ways between them. `from`: the gate across its first spot, or none. */
  readonly trails: readonly { readonly from: string; readonly stage: number; readonly spots: readonly Point[] }[];
  /** Pieces of the hedge itself that open: around a spot, on the way `to` another. */
  readonly doors: readonly { readonly gate: string; readonly at: Point; readonly to: Point; readonly reach: number }[];
  /** Bushes stand only around ground of this stage and later. Without it, around all of it. */
  readonly from?: number;
}
/** The first trail as it was when this land was made. Trees made room for these ways, so it is part of the land and never changes. The hedge that stands now is `HEDGE`. */
export const FIRST_TRAIL: Hedge = {
  planted: 101,
  clearings: [
    // The waterfall with its pond and spring, and the ruin.
    { x: 50, z: 75.4, reach: 13.6, stage: 0 }, { x: 41, z: 62.4, reach: 13.4, stage: 0 }, { x: 56.4, z: 61.4, reach: 8.6, stage: 0 },
    // The three gardens. What the first sword takes lies around the last one.
    { x: 72.4, z: 49.4, reach: 5.8, stage: 1 }, { x: 82.9, z: 39.4, reach: 4.8, stage: 2 }, { x: 98, z: 28, reach: 9, stage: 3 },
  ],
  trails: [
    { from: 'bench', stage: 1, spots: [[67, 62.2], [71.6, 60.1], [73.7, 57.2], [73.6, 52]] },
    { from: '', stage: 0, spots: [[62, 63], [67, 62.2]] },
    { from: 'first', stage: 2, spots: [[77.3, 44.7], [78.6, 43.6], [79.4, 42.2], [80.3, 41]] },
    { from: '', stage: 1, spots: [[74.4, 46.6], [77.3, 44.7]] },
    { from: 'pen', stage: 3, spots: [[87.2, 36.1], [88.6, 34.4], [90, 32.6], [91.6, 31.2]] },
    { from: '', stage: 3, spots: [[103, 32.4], [106.6, 35.8]] },
    { from: '', stage: 0, spots: [[58, 65], [63.6, 67.2]] },
  ],
  doors: [
    { gate: 'briar', at: [107.9, 37], to: [109, 38.2], reach: 2.1 },
    { gate: 'home', at: [65.3, 68], to: [66.4, 69], reach: 2.1 },
    // Where the path to the mountain comes through, see mountain-path.ts.
    { gate: 'mountain', at: [35.6, 50.1], to: [34.4, 48.4], reach: 2.1 },
  ],
};

/** Where the ruin stands: off the dirt path, out of sight from where people wake up, so that they have to look for it. */
const RUIN: Point = [81, 80];
/** The hedge of the first trail. Roses grow only around the first three gardens, one behind the other. The start and the ruin (stage 0) are open on all sides, because Becca wants people to be free to leave. */
export const HEDGE: Hedge = {
  planted: 103,
  from: 1,
  clearings: [...FIRST_TRAIL.clearings, { x: 79.8, z: 81, reach: 8.4, stage: 0 }],
  // Along the dirt path to the ruin.
  trails: [...FIRST_TRAIL.trails.slice(0, -1), { from: '', stage: 0, spots: [[58, 65], [63.6, 67.2], [67.6, 72], [71.4, 78.6], [76, 82]] }],
  doors: FIRST_TRAIL.doors.filter(door => door.gate === 'briar'),
};

/** Where trees made room for puzzles when this land was made: gardens, and then cairns. Part of the land, so it never changes. Which puzzle lies where is WIDE_GARDENS and WIDE_CAIRNS. */
export const PUZZLE_ROOM: { readonly gardens: readonly Point[]; readonly cairns: readonly Point[] } = {
  gardens: [[96, 108], [160, 48], [64, 128], [30, 186], [140, 196], [296, 72], [112, 300], [267.8, 179.6], [313.5, 172.5], [201.5, 297.5], [316.1, 228.1]],
  cairns: [[290.5, 206.5], [232.5, 287.5], [176, 196]],
};
/**
 * Where the puzzles lie, by the id of a garden's board in puzzle-board.ts and more-gardens.json, or by the name of a place with cairns. Those that aren't here lie where they do elsewhere.
 * They get harder with the distance from where people start, in rings, and the really hard ones are far out. Tobias asked for that. docs/guide/wide.md has the rings.
 * These can change: puzzles in saved worlds move along, solved or not. A spot that isn't in PUZZLE_ROOM needs free ground by itself. Trees in front of it are felled by features/views.ts.
 */
export const WIDE_GARDENS: { readonly [board: string]: Point } = {
  // On the first trail, between the start and the ruin. The first three gardens lie just outside it, 31 to 64 tiles from the start.
  dawn: [59, 74.5],
  // Up to 125 tiles: the small ones that show something new, thistlehogs and then portals, and the easiest of the others.
  'hogs-small': [64, 128], 'mole-first': [160, 48], 'even-1': [30, 186],
  // Up to 240: middling ones. The first lies beside the stone path past the Seamantis, because Becca wants no other puzzle near the first trail.
  'even-2': [193, 148], 'hogs-mid': [144, 231], 'mole-mid': [112, 300],
  // Up to 320: the hard ones begin, the easier of them first.
  'mole-2': [296, 72], 'more-2': [201.5, 297.5], 'both-1': [313.5, 172.5],
  // Beyond that, the hardest, about one in each large area.
  'hogs-2': [386, 148], 'hogs-3': [94, 414], 'both-2': [221, 420.5], 'hogs-1': [479.5, 107], 'more-3': [150, 558], 'mole-3': [557, 246.5], 'more-1': [386, 650],
};
/** The first imps live in a clearing right beside the stone path. Two of the three first puzzles were in these clearings once, and the trees still leave them open. */
export const FIRST_IMPS = { x: 120.6, z: 52.6 };
/** Two more homes of plain imps near the start, off the first trail, for thistle tufts: in the glade north of the waterfall, and south of the ruin, not far from where most people put their workbench. Who lives there is START in features/dens.ts. */
export const START_IMPS: readonly Point[] = [[56, 38], [92, 95]];
export const CLEARED: readonly (readonly [x: number, z: number, radius: number])[] = [[FIRST_IMPS.x, FIRST_IMPS.z, 5], [213, 92, 8]];
export const WIDE_CAIRNS: { readonly [place: string]: Point } = { cairns6: [176, 196], cairns5: [316.1, 228.1], cairns2: [442, 177], cairns3: [420, 264] };

/** An area with a character of its own, where one kind of enemy is at home. */
export interface Region {
  /** Saved once someone has found it, so never rename one. */
  readonly id: string; readonly name: string; readonly line: string;
  readonly x: number; readonly z: number; readonly radius: number;
  readonly kind: ImpKind;
  /** From one home to the next in it, and how many live in each: how often one, two, three and so on. */
  readonly apart: number; readonly group: readonly number[];
  /** How far its open ground reaches, or 0 where the trees stay. */
  readonly open: number;
  /** Where its homes are, in place of some by chance. */
  readonly homes?: readonly Point[];
}
export const REGIONS: readonly Region[] = [
  { id: 'camp', name: 'The Imp Camp', line: 'Imps live here, and they guard a chest.', x: 183, z: 86, radius: 15, kind: 'imp', apart: 8, group: [1, 2, 1], open: 12 },
  { id: 'down', name: 'Thistle Down', line: 'Thistle cubs everywhere.', x: 106, z: 200, radius: 18, kind: 'cub', apart: 8, group: [2, 2], open: 13 },
  { id: 'honey', name: 'Honeywood', line: 'Mind the honey.', x: 247, z: 126, radius: 17, kind: 'hive', apart: 9, group: [3, 1], open: 9 },
  { id: 'camp2', name: 'The Far Camp', line: 'Imps live here too, and they guard a chest.', x: 356, z: 128, radius: 14, kind: 'imp', apart: 7, group: [0, 2, 1], open: 11 },
  { id: 'down2', name: 'The South Down', line: 'Thistlurks everywhere.', x: 160, z: 358, radius: 18, kind: 'thistlurk', apart: 8, group: [1, 2], open: 13 },
  { id: 'caps', name: 'The Cap Stacks', line: 'Totters stand in rows here.', x: 304, z: 188, radius: 16, kind: 'totter', apart: 9.5, group: [3, 1], open: 0 },
  { id: 'spin', name: 'The Spinning Floor', line: 'Whirls come in packs here.', x: 228, z: 262, radius: 18, kind: 'whirl', apart: 10.5, group: [1, 2, 1], open: 0 },
  { id: 'bells', name: 'The Bell Marsh', line: 'Hold your breath.', x: 318, z: 268, radius: 18, kind: 'bellstilt', apart: 12, group: [1], open: 0 },
];
/** What only the wide land has. */
export interface Places { readonly hedge: Hedge; readonly ruin: Point; readonly firstImps: Point; /** Near where people start. */ readonly startImps?: readonly Point[]; readonly gardens: typeof WIDE_GARDENS; readonly cairns: typeof WIDE_CAIRNS; readonly regions: readonly Region[]; /** Gardens that this land doesn't have, by the id of their board. */ readonly without?: readonly string[] }
export const WIDE_PLACES: Places = { hedge: HEDGE, ruin: RUIN, firstImps: [FIRST_IMPS.x, FIRST_IMPS.z], startImps: START_IMPS, gardens: WIDE_GARDENS, cairns: WIDE_CAIRNS, regions: REGIONS };
