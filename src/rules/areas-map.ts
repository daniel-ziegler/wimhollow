// The larger land around the wide one, as Becca drew it up: eight areas of the Meadow and the Mushroom Hollow with a look of their own, the paths between them, a river and glowing pools.
// areas.ts turns this into land. Once people play there, never change it: a newer map needs a new list and a new name in lands.ts.
import type { Layout } from './redrawn-land';

/** Tiles along each side. */
export const LARGE = 720;

type Point = readonly [x: number, z: number];
/** A round spot. Those of one area grow together, and its edge wanders. */
type Spot = readonly [x: number, z: number, radius: number];
export interface Area {
  readonly id: string; readonly name: string; readonly line: string;
  /** Whether it is in the Mushroom Hollow, or else in the Meadow. */
  readonly hollow: boolean;
  readonly spots: readonly Spot[];
}
export const AREAS = [
  { id: 'giants', name: 'The Giant Trees', line: 'Nobody has ever seen their tops.', hollow: false, spots: [[92, 520, 54], [70, 446, 46], [58, 372, 38], [72, 308, 30], [48, 262, 22], [130, 590, 50], [106, 436, 38], [180, 634, 34]] },
  { id: 'birches', name: 'The Birch Grove', line: 'Light trunks over purple flowers.', hollow: false, spots: [[520, 92, 50], [452, 70, 46], [386, 74, 38], [330, 50, 32], [280, 58, 24], [590, 128, 52], [638, 180, 36], [560, 60, 40]] },
  { id: 'flowers', name: 'The Giant Flowers', line: 'A meadow that grew and grew.', hollow: false, spots: [[566, 270, 54], [500, 222, 48], [430, 196, 42], [388, 226, 34], [624, 316, 48], [600, 380, 28], [470, 268, 38], [646, 250, 30]] },
  { id: 'brook', name: 'The Boulder Brook', line: 'You can wade across where the stones are.', hollow: false, spots: [[262, 540, 52], [226, 474, 44], [246, 414, 36], [288, 384, 26], [318, 588, 48], [272, 634, 40], [196, 526, 28], [330, 516, 24]] },
  { id: 'caps', name: 'The Mushroom Forest', line: 'Caps as wide as houses.', hollow: true, spots: [[424, 560, 52], [388, 498, 42], [380, 440, 34], [456, 622, 48], [410, 650, 32], [360, 556, 26]] },
  { id: 'glow', name: 'The Glowing Deeps', line: 'It is never quite day here.', hollow: true, spots: [[596, 606, 50], [546, 642, 38], [636, 566, 36], [572, 566, 30], [520, 664, 22]] },
  { id: 'shelves', name: 'The Shelf Stumps', line: 'Something felled these long ago.', hollow: true, spots: [[512, 530, 48], [470, 478, 40], [432, 438, 26], [548, 494, 36], [500, 586, 34]] },
  { id: 'puffs', name: 'The Puffball Field', line: 'Round, soft and very quiet.', hollow: true, spots: [[552, 436, 52], [488, 398, 42], [436, 384, 28], [612, 468, 44], [640, 512, 30], [520, 366, 22]] },
] as const satisfies readonly Area[];
export type AreaId = (typeof AREAS)[number]['id'];

/** The Hollow between its old part and the new areas: from, to, and how far to each side. */
export const LINKS: readonly (readonly [Point, Point, number])[] = [[[318, 306], [366, 350], 26], [[366, 350], [396, 408], 24], [[396, 408], [440, 440], 34]];
/** The same once more along the shore, for an island. */
export const TO_THE_SEA: typeof LINKS = [[[425, 706], [640, 690], 34], [[640, 690], [690, 640], 48], [[690, 640], [706, 470], 34]];

export const NEW_DIRT: Layout['dirt'] = [
  // From Honeywood through the birches, and down past the flowers to the puffballs.
  [[234, 121.4], [270, 138], [312, 146], [350, 128], [392, 112], [432, 96], [476, 100], [522, 92], [574, 120], [586, 168], [566, 214], [566, 270], [596, 318], [586, 372], [560, 420]],
  // From Thistle Down under the giant trees, over the brook and into the mushroom forest.
  [[106, 184], [100, 214], [92, 262], [84, 318], [74, 372], [76, 440], [92, 500], [130, 560], [184, 566], [232, 536], [262, 520], [310, 540], [352, 540], [398, 540]],
  [[566, 214], [520, 216], [462, 206], [408, 212], [370, 168], [350, 128]],
];
export const NEW_STONES: Layout['dirt'] = [
  [[232, 197.4], [240, 220], [248, 246], [262, 274], [290, 298], [326, 314], [364, 346], [390, 392], [430, 432], [470, 474], [512, 524], [552, 566], [590, 600]],
  [[430, 432], [404, 480], [404, 530], [430, 580], [456, 622]],
  [[430, 432], [480, 402], [540, 426], [604, 466]],
];
export const RIVER: readonly Point[] = [[292, 382], [262, 404], [252, 440], [220, 470], [236, 506], [270, 536], [262, 578], [292, 610], [300, 650], [280, 700], [276, 740]];
/** Where the river is shallow enough to wade through, besides where the path crosses it. */
export const FORDS: readonly Point[] = [[262, 404], [250, 446], [220, 470], [270, 540], [276, 592], [300, 640], [288, 684]];
/** Water that glows: its middle and how far it reaches. */
export const GLOW_POOLS: readonly Spot[] = [[570, 622, 9], [622, 590, 8], [548, 646, 7], [640, 560, 6], [586, 572, 6]];
/** Where the old gate stands across the path under the giant trees: only its z, because the path runs along z there. */
export const GATES: readonly number[] = [404, 292];

/** One thing that is far larger than a person, drawn ahead as a picture (scripts/areas). A spot in the land's scenery has its place in this list as `look`, so add new ones at the end only. */
export interface Grand {
  readonly key: string; readonly area: AreaId;
  /** How far from its middle it stops people. 0 for a ruin, which has circles of its own in area-feet.json. */
  readonly foot: number;
  /** How much of a circle around it stays free of others, and how high it is drawn. */
  readonly room: number; readonly tall: number;
  /** How often it comes compared with the others of its layer, and which layer that is. */
  readonly often: number; readonly layer: 0 | 1 | 2;
}
const all = (area: AreaId, layer: Grand['layer'], list: readonly (readonly [key: string, foot: number, room: number, tall: number, often?: number])[]): Grand[] => list.map(([key, foot, room, tall, often = 1]) => ({ key, area, foot, room, tall, often, layer }));
export const GRANDS: readonly Grand[] = [
  ...all('giants', 1, [['trunk1', 2.6, 4.6, 12], ['trunk2', 2.7, 4.8, 12], ['trunk3', 2.5, 4.6, 12], ['trunk4', 2.6, 4.8, 12]]),
  ...all('birches', 1, [['birch1', 0.36, 1.5, 7], ['birch2', 0.36, 1.5, 7], ['birch3', 0.36, 1.5, 7], ['birch4', 0.36, 1.5, 7]]),
  ...all('flowers', 1, [['daisy1', 0.3, 1.5, 5.4, 1.3], ['daisy2', 0.28, 1.3, 4.3, 1.3], ['poppy1', 0.3, 1.5, 5.2], ['poppy2', 0.28, 1.2, 3.5], ['pink1', 0.28, 1.2, 4.3], ['pink2', 0.26, 1, 3.2], ['bells1', 0.3, 1.2, 4], ['bells2', 0.26, 1, 2.5], ['clock1', 0.26, 1.2, 4.9, 0.7], ['clock2', 0.24, 1, 2.9, 0.7]]),
  ...all('caps', 1, [['cap1', 0.7, 3, 7.4], ['cap2', 0.62, 2.4, 5.6], ['flat1', 0.62, 3.2, 6], ['flat2', 0.5, 2.1, 4.2], ['bell1', 0.5, 1.8, 6], ['bell2', 0.42, 1.4, 4], ['hat1', 0.55, 2.1, 5], ['hat2', 0.42, 1.5, 3.2]]),
  ...all('caps', 2, [['little1', 0.3, 1, 1.6], ['little2', 0.3, 0.9, 1.5], ['little3', 0.3, 1, 1.6], ['little4', 0.3, 0.9, 1.5]]),
  ...all('glow', 1, [['mint1', 0.45, 1.8, 6], ['mint2', 0.4, 1.5, 4.6], ['blue1', 0.45, 2.3, 6], ['blue2', 0.4, 1.7, 3.8], ['violet', 0.38, 1.3, 3.1]]),
  ...all('glow', 2, [['shine1', 0.3, 1, 1.6], ['shine2', 0.3, 0.9, 1.5], ['shine3', 0.3, 1, 1.6]]),
  ...all('shelves', 1, [['stump1', 2.5, 4.4, 6.6], ['stump2', 2.7, 5, 8], ['stump3', 2.2, 4, 4], ['stump6', 2.4, 4.2, 6.6], ['stump7', 2.5, 4.4, 7.2]]),
  ...all('shelves', 2, [['amber', 0.3, 1, 1.6], ['rose', 0.3, 0.9, 1.5]]),
  ...all('puffs', 1, [['cream', 1.75, 2.4, 3.2, 0.8], ['pink', 1.3, 1.9, 2.5, 1.2], ['coral', 0.92, 1.4, 1.8, 1.2], ['teal', 0.85, 1.3, 1.6, 1.2]]),
  ...all('puffs', 2, [['wee1', 0.32, 0.8, 0.7], ['wee2', 0.36, 0.8, 0.8], ['wee3', 0.32, 0.8, 0.7], ['wee4', 0.36, 0.8, 0.8]]),
  { key: 'log', area: 'shelves', foot: 0, room: 7, tall: 2, often: 1, layer: 0 },
  ...AREAS.flatMap(({ id }) => [1, 2].map((n): Grand => ({ key: `${id}-ruin${n}`, area: id, foot: 0, room: n === 1 ? 5 : 3, tall: n === 1 ? 4 : 1.8, often: 1, layer: 0 }))),
  ...[1, 2].map((n): Grand => ({ key: `brook-bridge${n}`, area: 'brook', foot: 0, room: 4.6, tall: 1.8, often: 1, layer: 0 })),
  ...[1, 2, 3, 4].map((n): Grand => ({ key: `step${n}`, area: 'brook', foot: 0, room: 0.6, tall: 0.2, often: 1, layer: 0 })),
  // The high ones, which a canoe fits under.
  ...[3, 4, 5, 6].map((n): Grand => ({ key: `brook-bridge${n}`, area: 'brook', foot: 0, room: 6.8, tall: 3, often: 1, layer: 0 })),
];
for (const [area, keys] of Object.entries({ mounds: 'pink1 pink2 blue1 blue2 white1 white2 coral1 coral2', hanging: 'heart1 heart2 blue1 blue2 bell1 bell2 lamp1 lamp2', spires: 'rose1 rose2 blue1 blue2 cream1 cream2 plum1 white2', queens: 'pink1 pink2 pink3 white1 white2 gold1 gold2 gold3 blue2', queens2: 'pink1 pink2 pink3 white1 white2 gold1 gold2 gold3 blue2', queens3: 'pink1 pink2 pink3 white1 white2 gold1 gold2 gold3 blue2', queens4: 'pink1 pink2 pink3 white1 white2 gold1 gold2 gold3 blue2', queens5: 'pink1 pink2 pink3 white1 white2 gold1 gold2 gold3 blue2', queens6: 'pink1 pink2 pink3 white1 white2 gold1 gold2 gold3 blue2', queens7: 'pink1 pink2 pink3 white1 white2 gold1 gold2 gold3 blue2', queens8: 'pink1 pink2 pink3 white1 white2 gold1 gold2 gold3 blue2', queens9: 'pink1 pink2 pink3 white1 white2 gold1 gold2 gold3 blue2', queens10: 'pink1 pink2 pink3 white1 white2 gold1 gold2 gold3 blue2' })) for (const key of keys.split(' ')) (GRANDS as Grand[]).push({ key, area: area as AreaId, foot: 0, room: 2, tall: 4, often: 1, layer: 0 });
/** People walk on these, over the water. */
export const isDeck = (key: string) => key.startsWith('brook-bridge') || key.startsWith('step');
/** For each area, how far apart the things of layer 1 and 2 are, at the least, and how much of the ground they leave open, from 0 to 1. */
export const FILL: { readonly [A in AreaId]: { readonly apart: number; readonly open: number; readonly small?: number } } = {
  giants: { apart: 12.5, open: 0.12 }, birches: { apart: 4.4, open: 0.3 }, flowers: { apart: 3.9, open: 0.34 }, brook: { apart: 0, open: 1 },
  caps: { apart: 6.4, open: 0.3, small: 5 }, glow: { apart: 5.8, open: 0.3, small: 4.6 }, shelves: { apart: 14, open: 0.16, small: 6 }, puffs: { apart: 5.8, open: 0.32, small: 4.4 },
};
