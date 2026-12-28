// The two whetstones that sharpen the sickle for harvests: a long stone with rounded ends, in a leather grip with a cord to hang it by.
import { COLORS } from '../palette';
import { DAWN } from './dawnsilver';
import { bare, golds, join, O, outline, piece, rod, slab, type Flat } from './pieces';

const { woods } = COLORS, TWINE = 0xe6d9ba;
const STONE: Flat = [[-0.1, 0.02], [-0.125, 0.2], [-0.12, 0.44], [-0.075, 0.6], [0, 0.65], [0.075, 0.6], [0.12, 0.44], [0.125, 0.2], [0.1, 0.02], [0, -0.01]];
const GRIP: Flat = [[-0.13, -0.05], [-0.15, 0.1], [-0.145, 0.24], [0, 0.2], [0.145, 0.24], [0.15, 0.1], [0.13, -0.05], [0, -0.075]];

function whetstone(light: number, dark: number, face: number) {
  return { solid: join([
    piece(slab(outline(STONE, true), 0.13, 0.03), dark), piece(slab(outline(STONE, true), 0.175, 0.02), light, [0, 0.035, 0], O, [0.8, 0.9, 1]),
    // Where the blade has worn it smooth.
    ...[1, -1].map(side => bare(piece(slab(outline([[-0.05, 0.3], [0.02, 0.27], [0.065, 0.5], [0, 0.55]], true), 0.006, 0), face, [0, 0, side * 0.109]))),
    piece(slab(outline(GRIP, true), 0.21, 0.02), woods[1]),
    ...[0.01, 0.1].flatMap(y => [1, -1].map(side => bare(piece(slab(outline([[-0.13, y - 0.012], [0.13, y - 0.012], [0.13, y + 0.012], [-0.13, y + 0.012]]), 0.006, 0), TWINE, [0, 0, side * 0.127])))),
    rod([[-0.05, -0.05, 0], [-0.085, -0.15, 0.01], [0, -0.215, 0], [0.085, -0.15, -0.01], [0.05, -0.05, 0]], 0.016, golds[2], 20, 7),
  ]) };
}
export const amberWhetstone = () => whetstone(0xffcf62, 0xe08a2a, 0xffe9ae);
export const silverWhetstone = () => whetstone(DAWN.light, DAWN.shade, 0xffffff);
