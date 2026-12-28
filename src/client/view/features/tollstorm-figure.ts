// The Tollstorm, the new version of the Bellwether (rules/features/kinds/remade.ts): a thundercloud on burnt branches, with a cracked bell for a face. It moves as the Bellwether does.
import * as THREE from 'three';
import { even, eye, MARK, onEgg, piece, softBrow, type Egg } from '../face';
import { COLORS } from '../palette';
import { bare, join, part, put } from '../shapes';
import { BellwetherFigure, CALM, HIPS, type RamShapes } from './bellwether-figure';
import { ball, bar, blob, stroke, tube, type P } from './boss-figure';

const { golds, teals } = COLORS;
/** Burnt wood, its lighter side, and the lightning that still glows in it. */
const BURNT = 0x4f3b46, ASH = 0x6e5560, GLOW = 0xffe27a, INSIDE = 0x5a3b34;
const DARK = [0x6a5c96, 0x54487c, 0x42375f, 0x3f4a78] as const;

/** The cloud: heavy and flat below, and piled up high towards the back. */
const PUFFS: readonly (readonly [x: number, y: number, z: number, r: number, color: number])[] = [
  [0, 0, 0, 1.05, 1], [0.85, -0.05, 0.35, 0.72, 1], [-0.85, -0.05, 0.35, 0.72, 1], [1.05, -0.08, -0.45, 0.74, 1], [-1.05, -0.08, -0.45, 0.74, 1], [0.6, -0.02, -1.2, 0.76, 3], [-0.6, -0.02, -1.2, 0.76, 3],
  [0, 0.15, 0.75, 0.74, 1], [0.4, 0.62, 0.2, 0.72, 0], [-0.42, 0.68, 0.05, 0.76, 0], [0.62, 0.6, -0.65, 0.7, 0], [-0.58, 0.62, -0.75, 0.68, 3], [0, 1.02, -0.35, 0.8, 0], [0.3, 1.5, -0.62, 0.54, 0], [-0.24, 1.62, -0.45, 0.46, 0], [0.02, 0.7, -1.2, 0.72, 3],
  [0, -0.5, 0, 0.85, 2], [0.7, -0.46, 0.1, 0.6, 2], [-0.7, -0.46, 0.1, 0.6, 2], [0.45, -0.44, -0.85, 0.66, 2], [-0.45, -0.44, -0.85, 0.66, 2],
];
const cloud = (colors: readonly number[]) => join(PUFFS.map(([x, y, z, r, c]) => part(put(ball(24, 18), [x, y, z], [0, x * 3 + z, 0], [r, r * 0.9, r]), colors[c]!)));

/** A burnt branch through these points, thinner towards its end, with a thread of light along the side that faces out. */
function branch(points: readonly P[], from: number, to: number, out: P) {
  const inner = points.map(([x, y, z], i): P => { const r = (from + (to - from) * i / (points.length - 1)) * 0.86; return [x + out[0] * r, y + out[1] * r, z + out[2] * r]; });
  return [tube(points, t => from + (to - from) * t, BURNT, 26, 9), blob(points[points.length - 1]!, [to, to, to], BURNT), bare(tube(inner, t => 0.035 * Math.sin(Math.PI * (0.06 + 0.88 * t)) ** 0.5, GLOW, 26, 6))];
}

/** The bell is its face: a round top, and a wide rim below. */
const BELL: Egg = { at: [0, 0.02, 0.2], size: [0.56, 0.6, 0.56] };
/** The tip of the branch it rams with, on its left. */
const TIP: P = [0.92, 0.72, 1.02];
const head = () => join([
  even(part(put(ball(34, 26), BELL.at, [0, 0, 0], BELL.size), golds[1])),
  part(new THREE.LatheGeometry([[0.5, 0.1], [0.56, -0.08], [0.6, -0.26], [0.7, -0.42], [0.84, -0.54], [0.84, -0.62], [0.74, -0.62]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 36), golds[1], 0, 0, 0.2),
  bare(part(new THREE.CylinderGeometry(0.76, 0.76, 0.02, 32), INSIDE, 0, -0.6, 0.2)), bare(part(new THREE.TorusGeometry(0.71, 0.026, 6, 40).rotateX(Math.PI / 2), golds[2], 0, -0.43, 0.2)),
  // The loop on its top, tied with a teal ribbon.
  part(new THREE.TorusGeometry(0.16, 0.055, 9, 22), golds[2], 0, 0.72, 0.2), blob([0, 0.63, 0.24], [0.15, 0.09, 0.13], teals[1]), ...[-1, 1].map(s => put(blob([0, 0, 0], [0.17, 0.1, 0.06], teals[1]), [s * 0.2, 0.66, 0.28], [0, 0, s * 0.45])),
  // The crack goes up from the rim, and light comes out of it.
  bare(tube([[0.42, -0.56, 0.93], [0.34, -0.42, 0.87], [0.45, -0.31, 0.75], [0.36, -0.2, 0.71]], t => 0.05 * (1 - t) + 0.012, GLOW, 18, 6)),
  ...[-1, 1].flatMap(s => [
    ...branch([[s * 0.42, 0.3, 0], [s * 0.8, 0.42, 0.18], [s * 0.86, 0.36, 0.55], [s * TIP[0], TIP[1], TIP[2]]], 0.15, 0.05, [s * 0.7, 0.6, 0]), ...branch([[s * 0.8, 0.42, 0.2], [s * 1.12, 0.62, 0.16], [s * 1.16, 0.92, 0.3]], 0.09, 0.035, [s * 0.3, 0.2, 0.9]),
    ...onEgg(BELL, s * 0.23, 0.07, -0.005, [...eye(0.15, 0.185), softBrow(0.165, 0.175, s, BURNT, true)]),
  ]),
  stroke([[-0.08, -0.2, 0.775], [-0.04, -0.175, 0.785], [0, -0.168, 0.788], [0.04, -0.175, 0.785], [0.08, -0.2, 0.775]], 0.015, MARK),
]);
const lids = () => join([-1, 1].flatMap(s => onEgg(BELL, s * 0.23, 0.09, -0.01, [bare(even(piece(ball(24, 16), golds[1], [0, 0.02, 0], [0, 0, 0], [0.175, 0.195, 0.075]))), stroke([[-0.09, -0.03, 0.062], [-0.05, -0.065, 0.074], [0, -0.078, 0.078], [0.05, -0.065, 0.074], [0.09, -0.03, 0.062]], 0.017, MARK)])));
/** The cloud goes on around the back of the bell. */
const hood = (colors: readonly number[]) => join(([[0, 0.3, -0.28, 0.46, 0], [0.36, 0.1, -0.22, 0.38, 1], [-0.36, 0.1, -0.22, 0.38, 1], [0, -0.1, -0.3, 0.46, 1]] as const).map(([x, y, z, r, c]) => part(put(ball(20, 14), [x, y, z], [0, 0, 0], r), colors[c]!)));
const clapper = () => join([bar([0, 0.1, -0.1], [0, -0.14, -0.1], 0.04, 0.04, ASH, 8), blob([0, -0.2, -0.1], [0.15, 0.15, 0.15], golds[2])]);
/** A leg: a crooked branch with a knee, and three twigs for a foot. */
const leg = (s: number, back: boolean) => join([
  ...branch([[0, 0.35, 0], [s * 0.2, -0.05, back ? -0.14 : 0.1], [s * 0.05, -0.45, back ? 0.02 : 0], [s * 0.12, -0.93, 0.03]], 0.19, 0.1, [s * 0.75, 0, 0.65]),
  ...[-0.7, 0, 0.7].map(a => bar([s * 0.12, -0.9, 0.03], [s * 0.12 + Math.sin(a) * 0.27, -0.96, 0.03 + Math.cos(a) * 0.27], 0.08, 0.035, BURNT, 8)), bar([s * 0.17, -0.1, 0], [s * 0.42, 0.06, back ? -0.2 : 0.14], 0.06, 0.025, ASH, 8),
]);

let shapes: RamShapes | null = null;
const make = (): RamShapes => shapes ??= {
  fleece: cloud(CALM), storm: cloud(DARK), head: head(), lids: lids(), tuft: hood(CALM), dark: hood(DARK), bell: clapper(), collar: blob([0, -0.05, -0.1], [0.4, 0.4, 0.3], CALM[2]),
  tail: join([blob([0, 0, -0.05], [0.36, 0.3, 0.36], CALM[3]), blob([0.05, 0.12, -0.36], [0.22, 0.19, 0.22], CALM[0]), blob([0.02, 0.24, -0.58], [0.12, 0.11, 0.12], CALM[0])]), legs: HIPS.map((_, i) => leg(i % 2 ? 1 : -1, i > 1)),
};
export class TollstormFigure extends BellwetherFigure {
  constructor() { super(make()); }
  override horn(side: 1 | -1) { return this.headAt([side * TIP[0], TIP[1], TIP[2]]); }
}

/** A small storm that it shakes out: a tuft of cloud on three twigs, with a spark on its top. Its feet are on the ground at 0. */
export const stormlingShape = () => {
  const face: Egg = { at: [0, 0.48, 0.08], size: [0.3, 0.27, 0.28] };
  return join([
    ...([[0.2, 0.42, -0.08, 0.2, 1], [-0.2, 0.42, -0.08, 0.2, 1], [0, 0.66, -0.06, 0.22, 0], [0.05, 0.86, -0.08, 0.13, 0], [0, 0.42, -0.22, 0.24, 3]] as const).map(([x, y, z, r, c]) => part(put(ball(18, 13), [x, y, z], [0, 0, 0], r), CALM[c]!)),
    even(part(put(ball(22, 16), face.at, [0, 0, 0], face.size), CALM[0]!)), ...[-1, 1].flatMap(s => onEgg(face, s * 0.11, 0.03, -0.002, eye(0.066, 0.088))),
    bare(tube([[0.05, 0.95, -0.08], [0.13, 1.05, -0.06], [0.03, 1.1, -0.06], [0.12, 1.23, -0.05]], () => 0.026, GLOW, 14, 6)),
    ...[[-0.17, 0.1], [0.17, 0.1], [0, -0.2]].map(([x, z]) => bar([x! * 0.7, 0.3, z!], [x!, 0, z! * 1.2], 0.045, 0.03, BURNT, 8)),
  ]);
};
