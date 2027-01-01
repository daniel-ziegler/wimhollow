// A wooden board with a map on it. It only stands in for whoever will sell the weapon maps, until Becca has decided who that is and how they look. Put their own shape in its place then.
import { COLORS } from '../palette';
import { bare, block, join, part, put } from '../shapes';
import type { FeatureView } from './scene';

const { woods, teals, golds } = COLORS, PAPER = 0xfbf3dc, ROLL = 0xeed4a4;
/** Everything on the board leans back a little with it. */
const LEANS = -0.14;
const box = (wide: number, tall: number, deep: number, color: number, x: number, y: number, z: number, turn = 0) => part(put(block(wide, tall, deep, 0.015), [x, y, z], [0, 0, turn]), color);
const flat = (wide: number, tall: number, color: number, x: number, y: number, turn = 0) => bare(part(put(block(wide, tall, 0.008, 0.002), [x, y, 0.075], [0, 0, turn]), color));
const board = () => [
  ...[-0.56, 0.56].map(x => box(0.13, 1.66, 0.13, woods[1], x, 0.83, 0)),
  ...[0, 1, 2, 3].map(i => box(1.18, 0.23, 0.07, i % 2 ? woods[3] : woods[2], 0, 0.62 + i * 0.235, 0)),
  box(1.46, 0.1, 0.24, woods[0], 0, 1.62, 0.02),
  part(put(block(0.82, 0.68, 0.02, 0.006), [0, 0.98, 0.055], [0, 0, 0.03]), PAPER),
  ...[0.36, -0.36].map(y => part(put(block(0.88, 0.06, 0.05, 0.02), [0, 0.98 + y, 0.06], [0, 0, 0.03]), ROLL)),
  // A way through the land in dashes, water, and the spot it leads to.
  ...([[-0.28, 0.8, 0.5], [-0.17, 0.87, 0.6], [-0.06, 0.93, 0.3], [0.06, 0.98, 0.7]] as const).map(([x, y, turn]) => flat(0.075, 0.025, woods[0], x, y, turn)),
  flat(0.3, 0.05, teals[2], -0.2, 1.16, -0.25), flat(0.05, 0.19, 0xc4524a, 0.2, 1.1, 0.8), flat(0.05, 0.19, 0xc4524a, 0.2, 1.1, -0.8),
  ...[-0.35, 0.35].map(x => part(put(block(0.05, 0.05, 0.04, 0.02), [x, 1.28, 0.09]), golds[1])),
].map(shape => shape.rotateX(LEANS));
const stitched = () => [
  ...[-0.56, 0.56].map(x => box(0.13, 1.66, 0.13, woods[1], x, 0.83, 0)),
  ...[0, 1, 2, 3].map(i => box(1.18, 0.23, 0.07, i % 2 ? woods[3] : woods[2], 0, 0.62 + i * 0.235, 0)),
  box(1.46, 0.1, 0.24, woods[0], 0, 1.62, 0.02),
  part(put(block(0.62, 0.62, 0.05, 0.03), [0, 0.98, 0.07], [0, 0, 0.06]), teals[2]),
  ...[-0.24, -0.08, 0.08, 0.24].flatMap(at => [[at, 1.24], [at, 0.72], [-0.26, 0.98 + at], [0.26, 0.98 + at]] as const).map(([x, y], i) => bare(part(put(block(i % 4 < 2 ? 0.09 : 0.03, i % 4 < 2 ? 0.03 : 0.09, 0.01, 0.002), [x, y, 0.1]), PAPER))),
].map(shape => shape.rotateX(LEANS));

/** The same board stands in for the teacher of patches too, with a patch on it in place of the map, until she has a figure of her own. */
export const mapmaker = { shapes: { patch_board: { draw: () => ({ solid: join(stitched().map(shape => shape.rotateY(Math.atan2(0.6691, 0.7431)))) }) }, mapmaker: { draw: () => ({ solid: join(board().map(shape => shape.rotateY(Math.atan2(0.6691, 0.7431)))) }) } } } satisfies FeatureView;
