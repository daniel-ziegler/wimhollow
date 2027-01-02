// Small islands with one enemy camp each, for the page where camps are tried (/?test=camps). Only the ground is here. Who lives there and what happens is in features/isles/.
import { type AreaId, AREAS } from './areas-map';
import type { LandmarkLook } from './things';
import type { Deck } from './decks';
import { atRockFace, stepDown } from './divided-land';
import { chance, CHUNK, noise } from './forest';
import { type Scenery, type SceneryKind, type Tile, type WorldMap } from './map';
import { meadow } from './meadow';
import { greatSolids } from './solid-rocks';
import { along } from './trail';

/** Each island has a square of its own in the sea, so many tiles wide, five in a row. */
export const CELL = 128;
/** How high the first step of a camp on a hill is, in tiles. Each further one is a little higher. */
const STEP_HIGH = 1.9;
/** Rocks and bushes in turn along a line, for a cliff edge that faces away from the camera: nothing of its rock face shows there, so something else has to say that people can't go on. */
const edged = (line: readonly At[], apart = 1.5): (readonly [right: number, up: number, kind: SceneryKind, size: number])[] => line.slice(1).flatMap(([r, u], i) => {
  const [a, b] = line[i]!, parts = Math.max(1, Math.round(Math.sqrt((r - a) * (r - a) + (u - b) * (u - b)) / apart));
  return Array.from({ length: parts }, (_, n) => [a + (r - a) * n / parts, b + (u - b) * n / parts, (i + n) % 2 ? 'bush' : 'rock', [1.25, 1, 0.95, 1][(i + n) % 4]!] as const);
});
const ROW = 5, SIZE = CELL * ROW;
/** So many tiles to the right on the screen, and so many up. */
export type At = readonly [right: number, up: number];
/** A strip of ground from one spot to another, this wide to each side. A round place has the same spot twice. */
export type Strip = readonly [right: number, up: number, toRight: number, toUp: number, wide: number];
interface Ground {
  /** Where people arrive, at the lower end. */
  readonly begins: At;
  readonly ground: readonly Strip[];
  /** Water inside of it. */
  readonly ponds?: readonly Strip[];
  /** Boardwalks over the water, from spot to spot, each two tiles and a half wide. The camp lays the planks by itself. */
  readonly boards?: readonly (readonly [fromRight: number, fromUp: number, toRight: number, toUp: number])[];
  /** A path of bare earth, from spot to spot. */
  readonly paths: readonly (readonly At[])[];
  /** The area of the world that it belongs to, so that its ground looks like there. */
  readonly home?: AreaId;
  /** Violet ground without an area of its own, like the Mushroom Hollow. */
  readonly hollow?: true;
  /** Its edge is of rocks, without trees. */
  readonly rocky?: true;
  /** Where the ground steps up, from the right end to the left one: a rock face, with stairs where a path crosses it. Everyone walks on flat ground, see drops.ts. */
  readonly rims?: readonly (readonly At[])[];
  /** How high each of them is, if not STEP_HIGH. */
  readonly highs?: readonly number[];
  /** It stands in a forest instead of the water: so far in from the shore trees grow. */
  readonly woods?: number;
  /** What the stairs of each rim are made of, by whoever lives there. */
  readonly stairs?: readonly LandmarkLook[];
  /** Great boulders, each by its shape, see GREATS in client/view/forest/rocks.ts. */
  readonly greats?: readonly (readonly [right: number, up: number, shape: number, size: number])[];
  /** Where many paws have worn the grass away. */
  readonly dust?: readonly Strip[];
  /** Where no bush or tree grows by itself, such as along a palisade. */
  readonly bare?: readonly Strip[];
  /** What grows or lies there. The camp puts up the mushrooms, because only the Mushroom Hollow itself has them as scenery. */
  readonly stands: readonly (readonly [right: number, up: number, kind: SceneryKind, size?: number])[];
}
export const ISLE_IDS = ['watch', 'lamps', 'quiet', 'harbour', 'terraces', 'den', 'court', 'supper', 'pier', 'ring', 'lair', 'town', 'shields', 'well', 'brothers', 'beds', 'puffball', 'tower', 'drill'] as const;
export type IsleId = (typeof ISLE_IDS)[number];
/** Those that the land of the game may have. */
export type GameIsle = IsleId | 'barracks' | 'larder' | 'frozen' | 'band' | 'flock' | 'pass' | 'quarry' | 'twins';
export const isIsle = (value: unknown): value is IsleId => ISLE_IDS.some(id => id === value);

export const GROUNDS: { readonly [I in GameIsle]: Ground } = {
  watch: {
    home: 'giants',
    // A cliff with a forest around its foot, so that it can stand anywhere in the world. Its rock face is climbed in two parts, with a ledge between them, and the village lies on top.
    begins: [3, -36.4], woods: 5,
    ground: [[3, -36, 1, -34, 5.4], [0, -29, 0, -22, 15], [0, -10, 0, 8, 17.4], [0, 16, 0, 18, 13.4]],
    paths: [[[4, -41], [2.4, -35], [-3, -32.4], [-7.4, -30.6], [-7.6, -25.4], [-6.6, -23.6], [-2, -23.2], [0, -21.6], [0, -13], [1.6, -8.6], [4.8, -5], [4.8, -0.6], [1.4, 3.6], [-4.8, 7.4], [-4.8, 12], [-1.6, 14.4], [1.6, 14.2], [1.6, 16.6], [-1.6, 16.6]]],
    stairs: ['stairhigh', 'stairhigh', 'stairlogs', 'stairlogs'], highs: [3.4, 3.4, STEP_HIGH, STEP_HIGH],
    rims: [
      [[11.2, -15.4], [13.2, -18.4], [13, -22], [10.6, -24.8], [6, -26.2], [0, -26.5], [-5, -26], [-9.6, -25], [-12.8, -22.4], [-13.4, -18.6], [-11.2, -15.4]],
      [[0.1, 25.8], [5.4, 24.6], [8.8, 21], [10.4, 14], [11.6, 6], [12, -4], [11.4, -11.6], [8.6, -15.8], [4, -17.2], [0, -17.4], [-4, -17.2], [-8.6, -15.8], [-11.4, -11.6], [-12, -4], [-11.6, 6], [-10.4, 14], [-8.8, 21], [-5.4, 24.6], [0, 25.8]],
      [[12.3, -3.2], [6, -2.2], [0, -1.8], [-6, -2.3], [-12.3, -3.4]], [[11.5, 8.8], [5.4, 10.2], [0, 10.8], [-5.4, 10.4], [-11.5, 9]]],
    stands: [[-9.6, -4.6, 'rock', 1.2], [9.8, -4.5, 'rock', 1.3], [-9.4, 7.6, 'rock', 1.3], [9.5, 7.5, 'rock', 1.2], [8.8, 0.6, 'bush'], [-7.4, 20.4, 'bush'], [7.4, 18, 'bush'], [-8.4, 12.6, 'rock', 0.8],
      // At the foot of the cliff, where pieces of it have come down.
      [5.4, -31.6, 'rock', 1.5], [7.6, -31.8, 'rock', 0.9], [-12.4, -28.6, 'rock', 1.4], [-2.4, -31.4, 'rock', 0.8], [11, -29.4, 'bush'], [9.6, -22.6, 'rock', 1],
      // At both ends of the ledge and behind the leader's place, where the edge can't be seen.
      [-12.9, -21.7, 'rock', 0.9], [-13.2, -20.3, 'rock', 1.3], [-13.2, -18.8, 'rock', 1.5], [-12.6, -17.4, 'rock', 1.2], [13.2, -18.7, 'rock', 1.4], [12.7, -17.4, 'rock', 1.2],
      ...edged([[10.1, 12.6], [8.6, 20.8], [5.3, 24.2], [0, 25.4], [-5.3, 24.2], [-8.6, 20.8], [-10.4, 12.6]])],
  },
  lamps: {
    home: 'glow',
    begins: [0, -23],
    // The leader's hill stands in the middle, behind a wall of rock that nobody gets up, so that everybody sees it right away and has to go around. At the left and at the right, over the water, a flight of stairs leads to a ledge with a glowing stone, and from there a neck of land to the hill.
    // The dark hollow lies behind the left ledge.
    ground: [[0, -24, 0, -19, 4.8], [0, -12.6, 0, -11.4, 6.8], [-6, -11.6, -14.4, -10.8, 4], [6, -11.6, 14.4, -10.8, 4], [0, 0.4, 0, 4.4, 8], [-14.8, -2.6, -14.8, 0.6, 5.2], [14.8, -2.6, 14.8, 0.6, 5.2], [-9.6, 4, -7, 4, 2.3], [9.6, 4, 7, 4, 2.3], [-14.4, 5, -14, 7, 2.8], [-14, 11.2, -13.4, 11.6, 5.4], [-8.6, 10.6, -6, 9.4, 2]],
    ponds: [[-8.7, -5.4, -8.6, -1.2, 1.3], [8.7, -5.4, 8.6, -1.2, 1.3]],
    paths: [[[0, -27], [0, -13.4], [0, -11.4]], [[0, -12.4], [-8, -11.6], [-14, -10.8], [-14.8, -7], [-14.8, -2], [-13.4, 2.6], [-9, 4], [-3, 2.4], [0, 1.8]], [[0, -12.4], [8, -11.6], [14, -10.8], [14.8, -7], [14.8, -2], [13.4, 2.6], [9, 4], [3, 2.4], [0, 1.8]], [[-13.8, 3], [-14, 9.6]], [[-12, 10.6], [-8, 10.2], [-4, 6], [-1, 3]]],
    stairs: ['stairlogs', 'stairlogs', 'stairstones'], highs: [STEP_HIGH, 2.6, STEP_HIGH],
    rims: [[[19.8, -5.8], [14.8, -6.4], [10, -6]], [[7, -5], [3.6, -5.5], [-3.6, -5.5], [-7, -5]], [[-10, -6], [-14.8, -6.4], [-19.8, -5.8]]],
    bare: [[-7, -4, 7, -4, 2], [-10, -8.4, 10, -8.4, 3]],
    stands: [[-18.6, -1.4, 'rock', 1.2], [-11, -2.4, 'rock', 1.1], [-19, 2, 'bush'], [-17, 14.6, 'mushroom', 1.2], [-10.6, 14.8, 'mushroom', 1.1], [-18, 9.4, 'mushroom'], [-10.8, 7.6, 'mushroom', 0.8], [18.8, 2.4, 'bush'], [11, -2.6, 'rock', 1.1], [-5.4, -15.2, 'bush'], [5.6, -15, 'rock', 1.1], [-6.8, 7, 'rock', 1.1], [6.8, 7, 'bush'], [-6.6, -1.6, 'rock', 0.9], [6.6, -1.6, 'rock', 0.9]],
  },
  quiet: {
    home: 'birches',
    begins: [0, -25], bare: [[-9, -15.8, 9, -15.8, 2.4]], ground: [[0, -25, 0, -20, 5], [0, -9.4, 0, -6, 9.8], [-10, -4, -13, -3.4, 5.2], [10, -4, 13, -3.4, 5.2], [0, 6, 0, 13, 8.8]],
    paths: [[[0, -28], [0, -4], [0, 11], [-1.6, 11.8], [1.6, 11.8], [1.6, 14.2], [-1.6, 14.2]], [[-12, -4.6], [0, -5.4], [12, -4.6]]], stairs: ['stairlogs'], rims: [[[9.8, 3.4], [5, 4.1], [0, 4.3], [-5, 4.1], [-9.8, 3.4]]],
    stands: [[-8.8, -12.6, 'bush'], [8.8, -13, 'bush'], [-16.6, -1.4, 'rock', 1.1], [16.8, -1.6, 'bush'], [-8.4, 1.6, 'rock', 1.1], [8.6, 1.4, 'rock', 1.1], [-8, 15.4, 'bush'], [8, 14.8, 'bush']],
  },
  harbour: {
    home: 'brook',
    begins: [-5, -24],
    ground: [[-8, -23, -2, -22, 5.2], [7.4, -6.4, 9.6, -4.4, 5.4], [-6, 12.6, -2.6, 13.6, 4.8], [12, 4, 12.2, 4.4, 2.8], [13, 16, 15, 17, 6.6]],
    // Over the water: to the yard, to the market and its three rows, on to the smokehouse and the ship, and the short way over the small island.
    boards: [[0.6, -18.6, 5.4, -10], [3.6, -5, -5.6, -3.6], [-14, -3.6, -5.6, -3.6], [-14, -0.7, -5.6, -0.7], [-14, 2.2, -5.6, 2.2], [-8, 2.8, -6.6, 9.4], [1, 13.4, 8.4, 15], [9.6, -0.6, 11.4, 2.4], [12.4, 6, 13, 10.6]],
    paths: [[[-6, -26], [-2, -21], [0.8, -18.4]], [[5.4, -10], [8, -6], [3.6, -5]], [[8, -6], [9.6, -0.6]], [[-6.8, 9], [-4.4, 12.6], [1, 13.4]], [[8.4, 15], [13.6, 16.4]], [[13, 10.4], [13.6, 16]]],
    stands: [[-12.4, -24, 'bush'], [2.4, -20.4, 'rock', 0.9], [13.6, -4, 'bush'], [4.2, -2.6, 'rock', 0.9], [-9.8, 11, 'rock', 1], [20, 16.4, 'bush'], [8.4, 11.8, 'rock', 0.9]],
  },
  terraces: {
    home: 'flowers',
    begins: [3, -26],
    // It winds up the hill: each step reaches out to the other side than the one below, so that people look down on where they have been.
    ground: [[3, -26, 3, -20, 4.8], [0, -13, 6, -12.6, 5.6], [-9, -3.6, 0, -3.4, 5.4], [1, 5, 9, 5.4, 5.4], [-3, 15, 2.6, 15, 7.6], [0, 7, 0, 13, 7.6], [-1, 16, -1, 19, 9.8]],
    paths: [[[3, -29], [3, -17], [4, -13], [0, -11], [-2.6, -8.4], [-4, -5], [-8, -3.8], [-4, -2.6], [1.6, 0.6], [4, 3.6], [8.4, 5], [4.6, 7.2], [1, 9.7], [-0.6, 13], [-1, 19.4]]], stairs: ['staircombs', 'staircombs', 'staircombs'],
    rims: [[[7, -6.6], [3, -8], [0, -8.3], [-4, -8.4], [-7.6, -9.6]], [[9.5, -0.9], [7, -0.6], [4, 0.4], [1, 0.9], [-2, 1.2], [-6, 2.8]], [[9, 11.4], [5, 10], [2, 9.7], [-2, 9.7], [-6.4, 10.8]]],
    stands: [[-3.6, -16, 'bush'], [10.6, -12, 'bush'], [-13, -5.4, 'bush'], [-13.2, -1.4, 'rock', 1.1], [13.2, 3.4, 'bush'], [12.6, 7.4, 'rock', 1.1], [-8.4, 14.6, 'bush'], [7, 15.6, 'bush']],
  },
  den: {
    home: 'giants',
    // As in a good zoo: rock all around, a waterhole, ledges to lie on in the sun, and a cave in the shade. Nothing here is made by anybody.
    begins: [0, -27], rocky: true,
    ground: [[0, -28, 0, -20, 5.4], [0, -11, 0, -9, 13.4], [-6, -3, -11, 4, 8.4], [6, -3, 11, 4, 8.4], [-6, 8, 6, 8, 4], [0, 14, 0, 18, 11.6]], ponds: [[-1, -9.6, 0.8, -8.8, 2], [0, -1, 0, 3.6, 2.2]],
    paths: [[[0, -31], [0, -14.4], [-5, -10.6], [-7, -5], [-8.6, 2], [-5, 8.4], [0, 9.4], [0, 18]], [[0, -14.4], [5, -10.6], [7, -5], [8.8, 2], [5, 8.4], [0, 9.4]]],
    stairs: ['ramp', 'ramp', 'ramp'],
    rims: [[[-2.4, -3.6], [-6.4, -3.9], [-10.4, -3.6], [-14.6, -2.6]], [[14.6, -2.6], [10.4, -3.6], [6.4, -3.9], [2.4, -3.6]], [[10.4, 10.6], [4.6, 11.7], [0, 12], [-4.6, 11.7], [-10.4, 10.6]]],
    dust: [[-3.6, -12.4, 4, -11, 2.2], [-9.8, 2.8, -8, 4.2, 2.5], [9.4, 3, 9.6, 3.4, 1.4], [-0.6, 16.6, 0.8, 18.4, 3], [0, -20, 0, -16, 1.4]],
    greats: [
      // The way in, between two of them.
      [-6, -18.6, 1, 3.4], [6.2, -18.4, 3, 3.6], [-3.9, -20.6, 8, 1.7], [4.4, -20.8, 11, 1.8],
      // Around the waterhole.
      [-11.4, -11.6, 4, 3.6], [-14, -11.7, 7, 2.5], [11.6, -12, 0, 3.8], [-11.8, -7.4, 9, 2.4], [12, -7.6, 5, 2.6], [2.9, -7, 8, 1.3],
      // The left ledge, with slabs to lie on.
      [-17.4, 0, 6, 3.4], [-17, 6.6, 10, 3.8], [-12.2, 5.4, 2, 3], [-13.2, 0.8, 11, 1.9], [-12.6, 10.4, 3, 3.2], [-11.2, 8, 5, 1.7],
      // The right one.
      [17.4, 0.4, 7, 3.6], [17.2, 6.8, 0, 3.8], [13.6, 9.4, 4, 3], [13.8, 1.2, 8, 1.6],
      // Around the cave.
      [-9.8, 15.4, 9, 3.4], [-9, 20.6, 6, 4.2], [9.8, 15.2, 5, 3.6], [9, 20.8, 4, 4.4], [-4.6, 24, 0, 4.6], [4.8, 24.2, 3, 4.4], [-5.6, 17.6, 2, 2.6], [-12.4, 14.2, 7, 2.4], [-8.4, 17.6, 0, 1.6], [0.8, 24.4, 5, 2]],
    stands: [[-7.6, -14.4, 'rock', 1], [8, -14.8, 'rock', 0.9], [-3.4, -4.8, 'rock', 1.3], [3.4, -4.8, 'rock', 1.2], [-14.6, -8.4, 'bush'], [14.8, -9, 'bush'], [6.6, 13.4, 'rock', 0.8]],
  },
  court: {
    home: 'caps',
    begins: [0, -26],
    ground: [[0, -26, 0, -20, 4.8], [0, -13.6, 0, -13, 6.4], [0, -1, 0, 0, 10.4], [-9, 1, -13, 3, 2.6], [-16.6, 4.4, -16, 4.6, 6], [9, 1, 13, 3, 2.6], [16.6, 4.4, 16, 4.6, 6], [0, 14, 0, 18.6, 8.8]],
    paths: [[[0, -29], [0, -9]], [[-8, 0], [-14, 3.4]], [[8, 0], [14, 3.4]], [[0, 5], [0, 19]]],
    stairs: ['stairroots'],
    rims: [[[9.6, 9.6], [5, 10.4], [0, 10.7], [-5, 10.4], [-9.6, 9.6]]],
    stands: [[-5.4, -11, 'mushroom', 1.1], [5.6, -10.8, 'mushroom', 1.1], [-20.4, 1.4, 'mushroom', 1.1], [20.6, 1.2, 'mushroom'], [-12.6, 0, 'mushroom', 0.8], [12.6, 0, 'mushroom', 0.8], [-7.6, 21.6, 'mushroom', 1.2], [7.6, 21.8, 'mushroom', 1.1], [-8.8, 7.4, 'mushroom', 0.8], [8.8, 7.4, 'mushroom', 0.8]],
  },
  // ---- small ones: a single group in an enclosure of its own ----
  supper: {
    // A nook under a rock face.
    begins: [0, -17], woods: 3.4, ground: [[0, -17, 0, -12, 5.6], [0, 0, 0, 3, 12]],
    paths: [[[0, -22], [0, -9], [1, -3]]], dust: [[-0.6, -1.4, 1.4, -1, 2.4]],
    rims: [[[14.4, -0.4], [11.5, 0.8], [9.4, 6], [5, 8.8], [0, 9.6], [-5, 8.8], [-9.4, 6], [-11.5, 0.8], [-14.4, -0.4]]], highs: [2.6],
    greats: [[-7.4, -6.8, 5, 2.6], [7.6, -7, 3, 2.8], [-9.6, -2.4, 9, 2.2], [-12.4, 0.3, 2, 2], [12.4, 0.3, 6, 2], [-11.8, -4.4, 6, 2.2], [11.9, -4.2, 2, 2.2]],
    stands: [[-4.8, -9.6, 'bush'], [5.2, -9.8, 'bush'], [9.4, -2.6, 'rock', 1.2]],
  },
  pier: {
    begins: [-4, -17], ground: [[-6, -17, -1, -16, 5], [2.6, 5.4, 4.4, 6, 5.2]],
    boards: [[0.8, -12.8, 3.4, -6.6], [-1.6, -5, 5.8, -5], [-1.6, -2.2, 5.8, -2.2], [2.8, -2, 3, 1.6]],
    paths: [[[-4, -21], [-2, -15.6], [0.8, -12.8]], [[3, 1.4], [3.4, 5]]],
    stands: [[-9.4, -17.4, 'bush'], [2, -18.4, 'rock', 0.9], [7.8, 7.4, 'bush'], [-1.2, 6.6, 'rock', 1]],
  },
  ring: {
    begins: [0, -17], hollow: true, ground: [[0, -17, 0, -12, 5], [0, 0, 0, 1, 11]],
    paths: [[[0, -21], [0, -8]]],
    stands: [[-7.6, -5.4, 'mushroom', 1.2], [7.6, -5.2, 'mushroom', 1.1], [-9, 1, 'mushroom', 1.1], [9, 1.4, 'mushroom', 1.2], [-6.8, 6.8, 'mushroom', 1.2], [6.8, 7, 'mushroom', 1.1], [-3.6, -8.8, 'mushroom', 0.8], [3.8, -8.8, 'mushroom', 0.8], [-9.4, -2.4, 'mushroom', 0.8], [9.2, -2, 'mushroom', 0.8], [-8.8, 4.4, 'mushroom', 0.8], [8.6, 4.8, 'mushroom', 0.8]],
  },
  lair: {
    home: 'birches',
    // One rock with a flat top, where an old mother lies and looks out.
    begins: [0, -20], rocky: true, ground: [[0, -20, 0, -14, 5.4], [0, -5, 0, -3, 10.4], [0, 5, 0, 6, 10]],
    paths: [[[0, -24], [0, -12], [-3.4, -7], [-3.4, 2], [0, 6]]], dust: [[-0.4, 6, 0.8, 7, 2.6]],
    stairs: ['ramp'], rims: [[[10.6, 1.6], [6, 0], [0, -0.7], [-5, -0.4], [-10.4, 1.4]]], highs: [STEP_HIGH],
    greats: [[-5.8, -11.4, 1, 2.8], [6, -11, 7, 3], [-9.8, -6, 0, 3.2], [10, -5.6, 6, 3], [-8.6, 8, 10, 3.4], [8.8, 7.6, 4, 3.4], [-4.6, 12, 3, 3.6], [4.4, 12.4, 0, 3.8], [0, 13.4, 9, 3.2], [5.4, 5.6, 2, 2.2], [7.4, 11.6, 8, 2]],
    stands: [[4.4, -13, 'rock', 1], [-4, -14, 'rock', 0.8]],
  },
  // ---- a large one: three times as much ground, with several ways ----
  town: {
    home: 'shelves',
    begins: [-18, -51],
    // Three tongues of land in a bay, a long ledge above them, and the chief's rock.
    ground: [[-20, -49, -15, -46, 6.8], [-20, -42, -20, -32, 7], [-27, -23, -25, -8, 9], [-14, -8, 14, -8, 6.6], [27, -22, 26, -8, 8.8], [-26, 8, -22, 11, 10.4], [-14, 10, 14, 10, 7.4], [-15, 0, 15, 0, 6], [24, 11, 27, 8, 10.4], [0, 14, 0, 22, 8], [0, 29, 0, 33, 11.6]],
    boards: [[-11, -45, 2, -42.4], [2, -42.4, 11, -35.4], [11, -36, 20, -36], [11, -33.2, 20, -33.2], [11, -30.4, 20, -30.4], [18.6, -30, 24, -24.6]],
    paths: [[[-19, -56], [-20, -46], [-20, -28], [-25, -22], [-24.6, -8], [-24.6, 8], [-12, 10], [0, 9.6], [12, 10], [24, 8], [24.4, -8], [24.8, -20], [23, -25]], [[-19, -47], [-11, -45]], [[-24.6, -8], [0, -8], [24.4, -8]], [[0, -8], [0, 9.6], [0, 24], [-1.6, 28], [1.6, 28], [0, 32]]],
    dust: [[-26, -21, -23, -20, 2.4], [-1, -8.4, 1, -8, 2.6], [23, 8, 25, 9, 2.6], [0, 27, 0, 29, 3], [-22, -26, -18, -26, 1.8]],
    stairs: ['stairhigh', 'stairlogs', 'stairlogs', 'stairlogs', 'stairhigh'], highs: [3.4, STEP_HIGH, 3.4],
    rims: [[[-6, -24], [-11, -29.6], [-16, -32.4], [-20, -33], [-24, -32.6], [-31, -30], [-39, -24]], [[40, 6], [35, 0.6], [30, -1.4], [24, -2], [18, -1], [11, 2.4], [5, 4], [0, 4.2], [-5, 4], [-11, 2.4], [-18, -0.6], [-24, -1.4], [-31, -0.4], [-38, 5]], [[17, 25], [12, 20.6], [6, 18.4], [0, 18], [-6, 18.4], [-12, 20.6], [-17, 25]]],
    greats: [[33.6, -24, 5, 2.8], [-34, -16, 3, 2.8], [-36, 13, 9, 3], [36.4, 13.4, 1, 3], [-12, 33.6, 6, 2.8], [12.4, 34.4, 4, 2.8]],
    stands: [[-26, -50.4, 'bush'], [-14.6, -40, 'rock', 1.2], [-33.6, -9, 'bush'], [33, -8, 'bush'], [-10, -13, 'bush'], [10, -13.2, 'rock', 1.1], [-14, 15.4, 'bush'], [14, 15.6, 'bush'], [-8.6, 22.6, 'bush'], [8.8, 22.8, 'bush'], [-12.6, 6.6, 'rock', 1.1], [12.4, 6.4, 'bush'], [-34, 7.6, 'bush'], [34, 5.4, 'rock', 1.2], [-15.6, -12.6, 'rock', 1], [17.4, -5.6, 'bush'], [-31.8, -5, 'rock', 1.1], [31.6, -4.6, 'bush']],
  },
  // ---- each about one thing, see features/camp-grounds/ideas.ts ----
  shields: {
    home: 'puffs',
    // A gap between rocks, and a narrow way around it on each side.
    begins: [0, -26], rocky: true, ground: [[0, -27, 0, -18, 5.4], [0, -9, 0, -3, 12.4], [0, 6, 0, 10, 10.6]],
    paths: [[[0, -30], [0, 8]], [[0, -16], [-6, -13.6], [-9.4, -8], [-9.4, -1], [-4, 3.4]], [[0, -16], [6, -13.6], [9.4, -8], [9.4, -1], [4, 3.4]]], dust: [[-1, 6, 1, 7, 3]],
    greats: [[-5.2, -10.2, 5, 2.4], [-5.6, -6.4, 9, 2.6], [-5.2, -2.6, 3, 2.3], [5.2, -10, 7, 2.5], [5.6, -6.2, 2, 2.6], [5.2, -2.4, 8, 2.3], [-13.4, -10, 1, 3.2], [-13.8, -3.4, 4, 3.4], [-4.4, -8.4, 1, 2], [4.5, -4.2, 6, 2], [-4.5, -4.4, 0, 2.1], [4.4, -8, 3, 2], [13.4, -9.4, 3, 3.3], [13.8, -2.8, 0, 3.4], [-10.6, 6.6, 6, 3], [10.8, 7, 10, 3.2], [-8, 13.6, 2, 3.4], [8.4, 14, 5, 3.4], [-3, 17, 9, 3.4], [3.4, 17.2, 4, 3.6], [-6.4, -20.6, 7, 2.4], [6.6, -21, 1, 2.6]],
    stands: [[-4.6, -14.6, 'rock', 0.8], [4.8, -14.4, 'rock', 0.9]],
  },
  well: {
    home: 'puffs',
    begins: [-1, -26], ground: [[-2, -27, 1, -22, 5.6], [0, 0, 0, 0.4, 7.4], [-18, 1.6, -16.6, 2.4, 5], [16.4, -2.4, 18, -1.4, 4.8], [0.6, 18, 3, 18.4, 5]],
    boards: [[0, -17.6, 0, -6.6], [-13, 1.8, -6.6, 0.8], [12.8, -1.8, 6.6, -0.8], [1.6, 14.2, 0.8, 6.8]],
    paths: [[[-1, -30], [0, -17.6]], [[-17, 2], [-12.6, 1.8]], [[17, -2], [12.4, -1.8]], [[1.8, 18], [1.6, 13.8]]], dust: [[0, 0, 0, 0.6, 5.4]], bare: [[0, -20, 0, -17, 5], [-14, 1, -13, 2, 3]],
    stands: [[-6, -25.6, 'bush'], [5, -26, 'bush'], [-21, 4.4, 'bush'], [20.8, 1, 'bush'], [7, 20, 'bush'], [-3.4, 18.4, 'rock', 1], [6.2, -4, 'rock', 0.9], [-20.4, 1, 'rock', 0.9]],
  },
  brothers: {
    home: 'shelves',
    // Two rocks in the water with a bridge between them, below a third one with the chest.
    begins: [0, -27], rocky: true, ground: [[0, -28, 0, -19, 5.4], [0, -11, 0, -10, 8.6], [-5, -6, -12, 1, 4.4], [5, -6, 12, 1, 4.4], [-14, 4, -14, 6.4, 8], [14, 4, 14, 6, 8], [-12, 11, -4, 15.6, 3.8], [12, 11, 4, 15.6, 3.8], [0, 16, 0, 17, 5.6]],
    boards: [[-7.4, 4.8, 7.4, 4.4]],
    stairs: ['ramp', 'ramp'], rims: [[[-6.4, -0.8], [-9, -1], [-12, -1.2], [-16, -0.8], [-23, 1.6]], [[23, 1.4], [16, -1], [12, -1.4], [9, -1.2], [6.4, -1]]],
    paths: [[[0, -31], [0, -10], [-6, -5], [-12, 1], [-14, 6], [-10, 11.6], [0, 16]], [[0, -10], [6, -5], [12, 1], [14, 6], [10, 11.6], [0, 16]], [[-14, 5], [-7, 4.8]], [[14, 5], [7, 4.4]]], dust: [[-14, 5, -14, 6, 3.4], [14, 5, 14, 5.6, 3.4]],
    greats: [[-21.6, 1.8, 1, 3.4], [-20.8, 8.6, 5, 3.6], [-17, 13, 9, 3.2], [20.6, 2, 4, 3.4], [20.8, 8.2, 0, 3.6], [17, 12.8, 7, 3.2], [-8.8, -11.4, 3, 3], [8.8, -11, 8, 3], [-4.4, 20.6, 6, 3.2], [4.6, 20.8, 2, 3.4], [0, 22, 10, 3.2], [-6, -21, 4, 2.4], [6.2, -21.6, 9, 2.6]],
    stands: [[-3.6, -17, 'rock', 0.9], [-17.6, -1.6, 'rock', 1.1], [17.8, -2, 'rock', 1.1]],
  },
  beds: {
    home: 'flowers',
    begins: [2, -26], ground: [[2, -27, 2, -20, 5.2], [0, -10, 2, -9.6, 11.4], [0, 4, 0, 6, 12.6], [0, 17, 0, 19, 10.4]], ponds: [[8.8, -4.6, 9, -4.4, 1.5], [-10, 7, -10, 7.4, 1.5], [-7.6, 20.4, -7.4, 20.8, 1.5]],
    paths: [[[2, -30], [2, -18], [-2, -12], [-6, -6], [-6, 1], [0, 3], [5, 6], [6, 13], [2, 16], [0, 21]]], stairs: ['stairlogs', 'stairlogs'],
    rims: [[[13, 0.4], [8, -1.6], [2, -2.4], [-2, -2.6], [-6, -2.8], [-10, -2.4], [-14, -0.6]], [[13, 12.6], [9, 10.6], [6, 10], [2, 9.8], [-2, 10.4], [-7, 11.8], [-13, 14]]],
    dust: [[4, -11, 6.6, -9.4, 2.6], [-6.4, 5.4, -4.4, 7.4, 2.8], [-1.6, 17, 1.8, 18, 3]],
    stands: [[-4.4, -21.6, 'bush'], [8.6, -14.8, 'bush'], [-10.4, -11, 'bush'], [11, -5.6, 'rock', 1], [10.4, 3.4, 'bush'], [-11.4, 2, 'rock', 1.1], [9.4, 17, 'bush'], [-9, 17.4, 'bush']],
  },
  puffball: {
    home: 'puffs',
    // One road in three bends, wide enough to fight on, and a neck of land with the gate at its end. The puffball comes along the road (ROAD in features/camp-grounds/puffball.ts).
    begins: [0, -34],
    ground: [[0, -35, 0, -27, 5.4], [0, -21, 0, -19, 8], [-6, -14, -8, -10, 7], [-5, -5, 6, -1, 6.4], [8, 2, 8, 5, 7], [3, 9, 0, 11, 6.8], [0, 14, 0, 20, 3.8], [0, 26, 0, 28, 9.4]],
    paths: [[[0, -39], [0, -20], [-7, -13], [-6, -7], [5, -1.4], [8, 3.4], [2, 9.6], [0, 13], [0, 26]]],
    dust: [[-1, -20.6, 1, -20, 2.6], [0, 26, 0, 27, 3]], bare: [[0, 14, 0, 20, 5], [0, -24, 0, -17, 5]],
    stands: [[-6.6, -23, 'mushroom', 1.1], [7, -20.4, 'mushroom', 1.2], [-13, -9.6, 'mushroom', 1.1], [0.6, -10.8, 'mushroom', 0.8], [-10.4, -3, 'mushroom', 0.8], [9.6, -5.4, 'mushroom', 0.8], [13.8, 4.6, 'mushroom', 1.1], [-5.2, 11, 'mushroom', 1], [-7.6, 30, 'mushroom', 1.2], [7.6, 30.4, 'mushroom', 1.1], [-4.4, -29.6, 'bush'], [4.6, -31, 'rock', 0.9]],
  },
  tower: {
    home: 'caps',
    // A waiting place, two ledges on the way, and a wide round clearing where the tower stands between four nests.
    begins: [0, -33],
    ground: [[0, -34, 0, -27, 5.2], [0, -20, 0, -18, 8.4], [-6, -10, -9, -8, 5.6], [6, -10, 9, -8, 5.6], [-7, -5, -3, -1, 4], [7, -5, 3, -1, 4], [0, 9, 0, 11, 13.4], [0, 23, 0, 25, 6]], ponds: [[0, -9.4, 0, -7.4, 1.9]],
    paths: [[[0, -38], [0, -19], [-6, -12], [-8, -8], [-4, -2], [0, 3], [0, 22]], [[0, -19], [6, -12], [8, -8], [4, -2], [0, 3]]], dust: [[0, 9, 0, 10, 4.6]],
    stands: [[-7, -22, 'mushroom', 1.1], [7.2, -21, 'mushroom', 1.2], [-13.6, -9, 'mushroom', 1.1], [13.6, -8.4, 'mushroom', 1], [-12, 5, 'mushroom', 1.1], [12.2, 5.4, 'mushroom', 1.2], [-11.6, 16.6, 'mushroom', 1.2], [11.4, 17, 'mushroom', 1.1], [-5, 27.4, 'mushroom', 1.1], [5, 27.6, 'mushroom', 1.2], [-3.8, -13.6, 'mushroom', 0.8], [3.8, -13.4, 'mushroom', 0.8]],
  },
  drill: {
    home: 'shelves',
    // Three yards along a winding way, the last one up a step.
    begins: [-4, -32],
    ground: [[-4, -32, -2, -27, 5], [-1, -24, 3, -20, 4.4], [5, -18, 9, -16, 8], [3, -12, -2, -7, 4.4], [-8, -5, -5, -3, 8.6], [2, 5, 4, 7, 6], [0, 16, 0, 19, 11]],
    paths: [[[-5, -37], [-3, -28], [4, -20], [7, -16], [2, -10], [-6, -4], [-1, 3], [1, 8], [0, 18]]], dust: [[5, -17, 8, -16, 3.6], [-8, -4, -5, -3.6, 3.8], [-2, 17, 2, 17, 4.6]],
    stairs: ['stairlogs'], rims: [[[13, 8.6], [8, 9.4], [3, 9.8], [-3, 9.8], [-9, 9.2], [-13, 8]]],
    stands: [[-8.4, -29, 'bush'], [2.4, -28.6, 'rock', 1], [14.6, -20, 'bush'], [15, -13, 'rock', 1.2], [-1.6, -17.4, 'rock', 0.9], [-15.4, -7, 'bush'], [-14.4, 0.8, 'rock', 1.1], [8.4, 2.4, 'bush'], [-9.6, 21, 'bush'], [9.4, 22, 'rock', 1.2], [-6.6, 26, 'rock', 1], [6, 26.6, 'bush']],
  },
  // ---- the way to the two hard bosses, each at the end of its camp: a door, the camp, a gate, and the boss's own ground. See features/late.ts ----
  barracks: {
    // A yard with a post on each side of it, then where they sleep, and behind that a round square.
    begins: [0, -50], rocky: true,
    ground: [[0, -52, 0, -47, 5.4], [0, -46, 0, -38, 3.4], [-5, -29, 5, -29, 9.4], [-8, -25, -20, -17, 3.6], [8, -25, 20, -17, 3.6], [-21, -13, -20, -12, 8.2], [21, -13, 20, -12, 8.2], [-17, -6, -7, 0, 3.6], [17, -6, 7, 0, 3.6], [-5, 1.4, 5, 1.4, 8.8], [0, 8, 0, 18, 3.4], [0, 34, 0, 34, 18.2]],
    paths: [[[0, -56], [0, -36], [0, -30], [-9, -24], [-20, -15], [-17, -7], [-6, 0], [0, 2], [0, 14], [0, 27]], [[0, -30], [9, -24], [20, -15], [17, -7], [6, 0], [0, 2]]],
    dust: [[-3, -29, 3, -28, 3.4], [-20, -12, -19, -12, 3], [20, -12, 19, -12, 3], [0, 34, 0, 34, 8]], bare: [[0, -46, 0, -38, 5], [0, 8, 0, 18, 5], [0, 34, 0, 34, 17]],
    stands: [[-12.8, -31, 'rock', 1.2], [12.6, -30.4, 'rock', 1.1], [-4.6, -50.6, 'bush'], [4.8, -49, 'rock', 1], [-27, -15, 'bush'], [27, -15.4, 'rock', 1], [12, 5.4, 'rock', 1.1], [-12, 5.6, 'bush']],
  },
  larder: {
    // One chamber after the other, in bends, and behind the last one the place where the Pandragon naps.
    begins: [0, -50], rocky: true,
    ground: [[0, -52, 0, -47, 5.4], [0, -46, 0, -38, 3.4], [-1, -30, 1, -30, 8.8], [-6, -26, -16, -19, 3.4], [-20, -14, -18, -13, 8.6], [-12, -9, 12, -3, 3.4], [19, -1, 20, 1, 8.6], [13, 4, 5, 8, 3.4], [0, 8.6, 0, 9.4, 5.8], [0, 10, 0, 18, 3.4], [0, 34, 0, 34, 18.2]],
    paths: [[[0, -56], [0, -36], [0, -30], [-7, -25], [-17, -17], [-14, -9.6], [0, -6], [13, -2.6], [18, 0], [11, 5], [2, 9], [0, 14], [0, 27]]],
    dust: [[0, -30, 0, -29, 3], [-19, -13, -18, -13, 3], [19, 0, 20, 0, 3], [0, 34, 0, 34, 7]], bare: [[0, -46, 0, -38, 5], [0, 10, 0, 18, 5], [0, 34, 0, 34, 17]],
    stands: [[-7.4, -33, 'rock', 1.1], [7.6, -28, 'rock', 1.2], [4.6, -50.6, 'bush'], [-26.4, -11, 'rock', 1.1], [-14, -18.6, 'bush'], [26.6, 3, 'rock', 1.2], [15, 6.4, 'bush']],
  },
  // A terrace high up on the mountain, whose ground and cliffs are painted, so this only says where the camp is.
  // On the mountain as it is, in front of the puzzles of four weapons. Only how far each reaches.
  band: { begins: [1.5, -16], ground: [[2, -14, 1, -8, 4.5], [0, -3, 0, -2, 8], [-3, 6, -3, 7, 7]], paths: [], stands: [] },
  flock: { begins: [19, -17], ground: [[19, -17, 17, -16, 5], [8, -16, 9, -15, 7], [-7, 5, -5, 5, 8]], paths: [], stands: [] },
  pass: { begins: [-26, -2], ground: [[-26, -2, -20, -1, 5], [-8, 1, -4, 1, 9], [12, 2, 16, 2, 6], [16, 3, 26, 10, 4], [31, 13, 32, 14, 5]], paths: [], stands: [] },
  quarry: { begins: [-20, -5], ground: [[-20, -5, -17, -4, 5], [-9, -2, -8, -2, 8], [3, 6, 4, 6, 9]], paths: [], stands: [] },
  twins: { begins: [4, -18], ground: [[3, -18, 1, -12, 5.4], [0, -8, 0, -6, 8], [-14, 5, -14, 6.4, 7.5], [14, 5, 14, 6, 7.5], [-6, 5, 6, 5, 6], [0, 14, 0, 16, 5.4]], paths: [], stands: [] },
  frozen: { begins: [16, -19.4], ground: [[-9, 9, 9, 7, 7.5], [-9, -13, 9, -13, 7], [-9, -2, 9, -2, 8.5], [12, -15, 16, -19, 4]], paths: [], stands: [] },
};

/** Which square each has. The cliff of the Watch needs the most room, so it lies in the middle, far from the mist at the edge. */
const SQUARES: readonly (IsleId | null)[] = ['terraces', 'lamps', 'quiet', 'supper', 'puffball', 'court', 'watch', 'den', 'pier', 'tower', 'harbour', 'town', 'lair', 'ring', 'drill', 'shields', 'well', 'brothers', 'beds'];
export const middleOf = (id: IsleId) => { const i = SQUARES.indexOf(id); return { x: (i % ROW + 0.5) * CELL, z: (Math.floor(i / ROW) + 0.5) * CELL }; };
/** A spot of an island by how it looks on the screen. */
export const onIsle = (id: IsleId, [right, up]: At) => { const { x, z } = middleOf(id); return { x: x + 0.743 * right - 0.669 * up, z: z - 0.669 * right - 0.743 * up }; };
/** Which way that is on the land, in radians. */
export const wayOf = (right: number, up: number) => Math.atan2(0.743 * right - 0.669 * up, -0.669 * right - 0.743 * up);
/** The island in whose square a place is, or null out at sea. */
export const isleAt = (x: number, z: number): IsleId | null => (x < 0 || z < 0 || x >= SIZE ? null : SQUARES[Math.floor(z / CELL) * ROW + Math.floor(x / CELL)] ?? null);
/** Where the middle of a camp's boardwalks is, which are one thing (client/view/features/decks.ts). */
export const deckMiddle = (id: GameIsle): At => { const all = GROUNDS[id].boards ?? [], mid = (some: readonly number[]) => (Math.min(...some) + Math.max(...some)) / 2; return [mid(all.flatMap(b => [b[0], b[2]])), mid(all.flatMap(b => [b[1], b[3]]))]; };
/** How far up the screen a place of an island is. */
export const upOf = (id: IsleId, { x, z }: { x: number; z: number }) => localOf(id, x, z)[1];
/** How far to the right of its middle that is. */
export const sideOf = (id: IsleId, { x, z }: { x: number; z: number }) => localOf(id, x, z)[0];
const localOf = (id: IsleId, x: number, z: number): At => { const m = middleOf(id), dx = x - m.x, dz = z - m.z; return [0.743 * dx - 0.669 * dz, -0.669 * dx - 0.743 * dz]; };

export function away(r: number, u: number, a: At, b: At) {
  const dr = b[0] - a[0], du = b[1] - a[1], along = Math.max(0, Math.min(1, ((r - a[0]) * dr + (u - a[1]) * du) / (dr * dr + du * du || 1)));
  return Math.hypot(r - a[0] - dr * along, u - a[1] - du * along);
}
export function within(strips: readonly Strip[], r: number, u: number): number {
  // As `away`, but without making anything on the way: every step of everybody asks for this.
  let most = -99;
  for (const s of strips) {
    const dr = s[2] - s[0], du = s[3] - s[1], along = Math.max(0, Math.min(1, ((r - s[0]) * dr + (u - s[1]) * du) / (dr * dr + du * du || 1)));
    most = Math.max(most, s[4] - Math.hypot(r - s[0] - dr * along, u - s[1] - du * along));
  }
  return most;
}

export function islesLand(): WorldMap {
  const land = meadow();
  const shore = (x: number, z: number) => {
    const id = isleAt(x, z);
    if (!id) return -30;
    const { ground, ponds = [] } = GROUNDS[id], [r, u] = localOf(id, x, z);
    if (Math.abs(r) > 60 || Math.abs(u) > 60) return -30;
    return Math.max(-30, Math.min(within(ground, r, u), -within(ponds, r, u))) + (noise(x * 0.5, z * 0.5, 611) - 0.5) * 1.2;
  };
  const path = (x: number, z: number) => {
    const id = isleAt(x, z);
    if (!id) return 99;
    const [r, u] = localOf(id, x, z);
    return Math.min(99, 0.9 - within(GROUNDS[id].dust ?? [], r, u), ...GROUNDS[id].paths.flatMap(p => p.slice(1).map((b, i) => away(r, u, p[i]!, b)))) + (noise(x * 0.7, z * 0.7, 613) - 0.5) * 0.8;
  };
  const purple = (x: number, z: number) => { const id = isleAt(x, z), at = id && GROUNDS[id]; return at && (at.hollow || AREAS.find(a => a.id === at.home)?.hollow) ? 1 : 0; };
  const homes = (x: number, z: number) => { const id = isleAt(x, z); return AREAS.findIndex(a => a.id === (id && GROUNDS[id].home)); };
  /** Whether somebody stands on planks there. Past the end of one there is only something where it goes on, on land or on another one. */
  const onBoards = (x: number, z: number) => { const id = isleAt(x, z), boards = id && GROUNDS[id].boards; if (!boards) return false; const [r, u] = localOf(id, x, z); const near = boards.filter(b => away(r, u, [b[0], b[1]], [b[2], b[3]]) < 1.15), past = ([a, b, c, d]: (typeof boards)[number]) => { const t = ((r - a) * (c - a) + (u - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2); return t < 0 || t > 1; };
    return near.length > 1 || near.some(b => !past(b)) || (near.length > 0 && shore(x, z) > -1.6); };
  /** So far from the ends of the planks, or the foam around these shows past them. */
  const DECK_IN = 1.3;
  const decks = ISLE_IDS.flatMap(id => (GROUNDS[id].boards ?? []).flatMap(([a, b, r, u]) => { const long = Math.hypot(r - a, u - b), parts = Math.ceil((long - 2 * DECK_IN) / 0.9), at = (n: number) => (DECK_IN + (long - 2 * DECK_IN) * n / parts) / long; return Array.from({ length: parts + 1 }, (_, n): Deck => ({ ...onIsle(id, [a + (r - a) * at(n), b + (u - b) * at(n)]), cos: 1, sin: 0, long: 0, wide: 1.9, high: 0.2 })); }));
  const tiles = Array.from({ length: SIZE * SIZE }, (_, i): Tile => { const x = (i % SIZE) + 0.5, z = Math.floor(i / SIZE) + 0.5; return shore(x, z) < -0.1 && !onBoards(x, z) ? 'water' : 'grass'; });
  /** Each rim, as far as there is land above and below it. */
  const rimsOf = (id: IsleId) => (GROUNDS[id].rims ?? []).map(rim => {
    const fine = along(rim.map(at => [...at] as const), 6), holds = ([r, u]: readonly [number, number]) => { const o = onIsle(id, [r, u]), below = onIsle(id, [r, u - 2]); return shore(o.x, o.z) > 0.2 && shore(below.x, below.z) > 0; }, from = fine.findIndex(holds), to = fine.findLastIndex(holds);
    return fine.slice(from, to + 1);
  });
  const steps = ISLE_IDS.flatMap(id => rimsOf(id).map((rim, n) => stepDown(rim.map(at => { const { x, z } = onIsle(id, at); return [x, z] as const; }), GROUNDS[id].highs?.[n] ?? STEP_HIGH, [], path))), drops = steps.map(s => ({ ...s.drop, own: true as const }));
  const scenery: Scenery[] = [], put = (kind: SceneryKind, at: { x: number; z: number }, size: number) => { scenery.push({ id: scenery.length, kind, ...at, radius: kind === 'rock' ? 0.55 * size : kind === 'bush' ? 0.45 : 0.35, size }); };
  for (const id of ISLE_IDS) {
    const { stands, rocky, woods = 0 } = GROUNDS[id], salt = 620 + ISLE_IDS.indexOf(id);
    for (const [r, u, kind, size = 1] of stands) if (kind !== 'mushroom') put(kind, onIsle(id, [r, u]), size);
    for (const [r, u, shape, size] of GROUNDS[id].greats ?? []) scenery.push({ id: scenery.length, kind: 'rock', ...onIsle(id, [r, u]), radius: 0.5, size, shape });
    // Rocks where a step ends at the water, so that it doesn't look cut off.
    for (const rim of rimsOf(id)) if (Math.hypot(rim[0]![0] - rim.at(-1)![0], rim[0]![1] - rim.at(-1)![1]) > 2) for (const [side, end] of [[1, rim[0]!], [-1, rim.at(-1)!]] as const) for (const [out, down, size] of [[0.1, 2.5, 1.5], [0.3, 1.4, 1.35], [0.1, 0.3, 1.15]] as const) put('rock', onIsle(id, [end[0] + out * side, end[1] - down]), size);
    // Trees along its edge, but only where it ends up the screen from them, so that no treetop hides anybody.
    const large = id === 'town';
    for (let u = large ? -60 : woods ? -43.5 : -30, n = 0; u < (large ? 46 : woods ? 34 : 30); u += 2.1) for (let r = large ? -39.9 : -28; r < (large ? 40 : 28); r += 2.1, n++) {
      const at = onIsle(id, [r + (chance(n, 1, salt) - 0.5) * 1.3, u + (chance(n, 2, salt) - 0.5) * 1.3]), here = shore(at.x, at.z), up = onIsle(id, [r, u + 2.2]), dry = here > 0.75 && here < (woods || 2);
      if (!dry || atRockFace(drops, at.x, at.z) || within(GROUNDS[id].bare ?? [], ...localOf(id, at.x, at.z)) > 0 || path(at.x, at.z) < 2.2 || scenery.some(s => Math.hypot(s.x - at.x, s.z - at.z) < Math.max(2, s.shape === undefined ? 0 : s.size))) continue;
      const behind = shore(up.x, up.z) < here - 1.4 || woods > 0, roll = chance(n, 3, salt), size = 0.85 + chance(n, 4, salt) * 0.3;
      const dark = purple(at.x, at.z) > 0.5;
      // None in front of a cliff that people should see.
      const hides = (id === 'watch' && Math.abs(r) < 13 && u < -20) || (id === 'supper' && u < -6) || (large && u < 0);
      if (behind && !rocky && !hides) { if (roll < 0.85) put(dark ? 'hollowtree' : roll < 0.4 ? 'pine' : 'oak', at, size); } else if (roll < (rocky ? 0.3 : 0.2)) put(rocky || roll < 0.08 ? 'rock' : 'bush', at, rocky ? size : 0.9);
    }
  }
  const chunks = new Map<number, Scenery[]>();
  for (const s of scenery) { const key = Math.floor(s.z / CHUNK) * 1000 + Math.floor(s.x / CHUNK); chunks.set(key, [...chunks.get(key) ?? [], s]); }
  return { ...land, size: SIZE, tiles, scenery, solids: [...land.solids ?? [], ...steps.flatMap(s => s.faces), ...scenery.flatMap(s => (s.shape === undefined ? [] : greatSolids(s, s.shape)))], spawn: onIsle('watch', GROUNDS.watch.begins), calm: true, wild: { ...land.wild!, drops, decks, shore, path, hollow: purple, area: () => -1, deep: () => 99, homes, scenery: (cx, cz) => chunks.get(cz * 1000 + cx) ?? [], trees: true } };
}
