// A small sign at the left end of an enemy's health bar for each step above a Grunt: a seed, a ring of thorns, a face with horns, golden horns, a crown. Each goes with what has grown on the body (`LOOKS` in rank-looks.ts).
// Every sign has an outline and a color of its own, so that it can be told apart in a crowd, where nobody counts. The level of a Champion is only on the card for pointing at one.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tierOf, type TierId } from '../../../rules/features/kinds/ranks';
import { COLORS, INK } from '../palette';

/** In tiles: the dark line around a sign, and how far its middle is from the end of the bar. */
const LINE = 0.032, BESIDE = 0.1;
type Dot = readonly [x: number, y: number];
interface Piece { points: readonly Dot[]; color: number }

const around = (count: number, r: (i: number) => number): Dot[] => Array.from({ length: count }, (_, i) => { const a = i / count * Math.PI * 2; return [Math.sin(a) * r(i), Math.cos(a) * r(i)]; });
const disc = (r: number, y = 0): Dot[] => around(20, () => r).map(([px, py]) => [px, py + y]);
/** A pair of horns that curve up from the sides of a face. */
const horns = (long: number, thick: number, color: number): Piece[] => [-1, 1].map(s => ({ color, points: ([[0.03, 0.045], [0.085, -0.02], [0.1 + long * 0.45, 0.02 + long * 0.35], [0.085 + long * 0.4, 0.05 + long], [0.09 + long * 0.45 - thick, 0.05 + long * 0.5], [0.075, 0.075]] as const).map(([x, y]): Dot => [s * x, y]) }));

const { golds, teals, violets, corals, woods } = COLORS, IVORY = 0xfff3dc;
const SIGNS: Readonly<Record<Exclude<TierId, 'grunt'>, readonly Piece[]>> = {
  scrapper: [{ points: disc(0.068), color: woods[3] }],
  veteran: [{ points: around(16, i => (i % 2 ? 0.08 : 0.145)), color: teals[2] }, { points: disc(0.045), color: teals[3] }],
  elite: [...horns(0.12, 0.05, IVORY), { points: disc(0.095, -0.02), color: violets[2] }],
  master: [...horns(0.18, 0.055, golds[2]), { points: disc(0.1, -0.02), color: golds[1] }],
  champion: [
    { points: [[-0.15, -0.1], [-0.2, 0.12], [-0.095, 0.035], [0, 0.18], [0.095, 0.035], [0.2, 0.12], [0.15, -0.1]], color: golds[1] },
    { points: disc(0.042, -0.025), color: corals[2] },
  ],
};

const inColor = (flat: THREE.BufferGeometry, color: number) => { const { r, g, b } = new THREE.Color(color); return flat.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: flat.getAttribute('position').count }, () => [r, g, b]).flat(), 3)); };
const filled = ({ points, color }: Piece) => inColor(new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))), color);
/** The line around a piece, equally wide everywhere. */
const lined = ({ points }: Piece) => points.flatMap(([x, y], i) => {
  const [u, v] = points[(i + 1) % points.length]!;
  return [inColor(new THREE.CircleGeometry(LINE, 8).translate(x, y, 0), INK), inColor(new THREE.PlaneGeometry(LINE * 2, Math.hypot(u - x, v - y)).rotateZ(-Math.atan2(u - x, v - y)).translate((x + u) / 2, (y + v) / 2, 0), INK)];
});

const known = new Map<TierId, THREE.BufferGeometry>();
/** Null for a Grunt. */
export function badgeOf(rank: number): THREE.BufferGeometry | null {
  const tier = tierOf(rank);
  if (tier === 'grunt') return null;
  let shape = known.get(tier);
  if (!shape) known.set(tier, shape = mergeGeometries(SIGNS[tier].flatMap(piece => [...lined(piece), filled(piece)]))!);
  return shape;
}
/** Where its middle is beside a bar this wide, in tiles. */
export const besideBar = (wide: number) => -wide / 2 - BESIDE;
