// A small sign at the left end of an enemy's health bar for each step above a Grunt: a seed, a ring of thorns, a silver mask with horns, a golden one with four horns, and a dark one with a crown. Each goes with what has grown on the body (`LOOKS` in rank-looks.ts).
// Every sign has an outline and a color of its own, so that it can be told apart in a crowd, where nobody counts. The crown of a Champion hints at its level (`crownOf`), and the number is on the card for pointing at one.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { levelOfChampion, tierOf, type TierId } from '../../../rules/features/kinds/ranks';
import { COLORS, INK } from '../palette';
import { BURNT, SILVER } from './health-bar';

/** In tiles: the dark line around a sign, and how far its middle is from the marks of the bar. */
const LINE = 0.03, BESIDE: Readonly<Record<TierId, number>> = { grunt: 0, scrapper: 0.11, veteran: 0.15, elite: 0.2, master: 0.27, champion: 0.34 };
type Dot = readonly [x: number, y: number];
/** bare: without a line around it, for what is painted on another piece. */
export interface Piece { points: readonly Dot[]; color: number; bare?: true }

const around = (count: number, r: (i: number) => number): Dot[] => Array.from({ length: count }, (_, i) => { const a = i / count * Math.PI * 2; return [Math.sin(a) * r(i), Math.cos(a) * r(i)]; });
/** The same on both sides. */
const both = (points: readonly Dot[], color: number, bare?: true): Piece[] => [-1, 1].map(s => ({ color, bare, points: points.map(([x, y]): Dot => [s * x, y]) }));
/** A pair of horns along a curve from a to c, bent toward b, which get thinner to a point. */
function horns(a: Dot, b: Dot, c: Dot, thick: number, color: number, light: number): Piece[] {
  const steps = 9, at = (t: number): Dot => [0, 1].map(k => a[k]! * (1 - t) ** 2 + 2 * b[k]! * t * (1 - t) + c[k]! * t * t) as unknown as Dot;
  const side = (s: number, from = 0) => Array.from({ length: steps + 1 }, (_, i): Dot => {
    const t = from + (1 - from) * i / steps, [x, y] = at(t), [u, v] = at(Math.min(1, t + 0.01)), [p, q] = at(Math.max(0, t - 0.01)), long = Math.hypot(u - p, v - q), r = s * thick * (1 - t) ** 0.7;
    return [x - (v - q) / long * r, y + (u - p) / long * r];
  });
  return [...both([...side(1), ...side(-1).reverse().slice(1)], color), ...both([...side(1, 0.15), ...side(0.1, 0.15).reverse().slice(1)], light, true)];
}
/** A cross face with a pointed chin and slanted eyes. wide: half of it. */
const face = (wide: number, y: number, shade: number, light: number, eyes: number): Piece[] => [
  { color: shade, points: ([[-0.62, 0.8], [0, 0.62], [0.62, 0.8], [1, 0.2], [0.72, -0.5], [0, -1.15], [-0.72, -0.5], [-1, 0.2]] as const).map(([x, up]): Dot => [x * wide, y + up * wide]) },
  { color: light, bare: true, points: ([[-0.62, 0.8], [0, 0.62], [0, -1.15], [-0.72, -0.5], [-1, 0.2]] as const).map(([x, up]): Dot => [x * wide, y + up * wide]) },
  ...both(([[0.14, -0.12], [0.76, 0.32], [0.62, -0.14], [0.3, -0.3]] as const).map(([x, up]): Dot => [x * wide, y + up * wide]), eyes, true),
];

const { golds, teals, corals, woods } = COLORS;
const SIGNS: Readonly<Record<Exclude<TierId, 'grunt'>, readonly Piece[]>> = {
  scrapper: [{ points: [[0, 0.105], [0.085, 0], [0, -0.105], [-0.085, 0]], color: woods[2] }, { points: [[0, 0.105], [0, -0.105], [-0.085, 0]], color: woods[3], bare: true }],
  veteran: [{ points: around(16, i => (i % 2 ? 0.088 : 0.165)), color: teals[2] }, { points: around(8, i => (i % 2 ? 0.05 : 0.075)), color: teals[0], bare: true }, { points: around(12, () => 0.038), color: teals[3], bare: true }],
  elite: [...horns([0.06, 0.06], [0.24, 0.04], [0.2, 0.27], 0.05, corals[0], corals[1]), ...face(0.13, -0.035, SILVER.shade, SILVER.light, corals[0])],
  master: [
    ...horns([0.08, -0.02], [0.24, -0.08], [0.27, 0.06], 0.036, golds[0], golds[1]), ...horns([0.06, 0.07], [0.28, 0.08], [0.2, 0.34], 0.056, golds[1], golds[2]),
    ...face(0.14, -0.035, golds[1], golds[2], corals[0]),
  ],
  champion: [
    ...horns([0.1, -0.05], [0.29, -0.12], [0.33, 0.06], 0.04, BURNT.black, BURNT.red), ...horns([0.1, 0.06], [0.33, 0.07], [0.31, 0.33], 0.056, BURNT.red, BURNT.gold),
    ...face(0.155, -0.065, 0x2c1724, 0x4a2433, 0xff7a3c),
  ],
};

/** Champions go on without end, so their crown says it in tens: red fills it from the middle with every level, and every ten levels it is empty again, a little wider and has one more spike. More than MOST_SPIKES would run together. */
const SPIKES = 3, MOST_SPIKES = 9, TEN = 10, RED = 0xf02a35, MIDDLE = 0.125;
/** The part of the way from the middle of the crown to its edge that red takes at most: at first, and so much more with each level, so that the last ones differ too and gold always stays around it. */
const RIM = 0.4, RIM_MORE = 0.052;
function crownOf(level: number): Piece[] {
  const tens = Math.min(MOST_SPIKES - SPIKES, Math.floor((level - 1) / TEN)), ones = (level - 1) % TEN, count = SPIKES + tens, wide = 0.175 * (1 + 0.05 * tens), high = 1 + 0.03 * tens;
  const tips = Array.from({ length: count }, (_, i): Dot => { const u = i / (count - 1) * 2 - 1; return [u * wide, 0.05 + (0.18 + 0.09 * (1 - Math.abs(u))) * high]; });
  // Between two spikes it goes down, less far the closer they are.
  const top = tips.flatMap(([x, y], i): Dot[] => { const next = tips[i + 1]; return next ? [[x, y], [(x + next[0]) / 2, 0.14 + 0.006 * tens]] : [[x, y]]; });
  const foot = wide * 0.74, edge: Dot[] = [[-foot, 0.05], ...top, [foot, 0.05], [0, 0.02]];
  const left = edge.filter(([x]) => x < -1e-6), peak = top.find(([x]) => Math.abs(x) < 1e-6)!;
  /** How far the edge is from the middle that way. */
  const reach = (u: number, v: number) => Math.min(...edge.map(([x, y], i) => {
    const [p, q] = edge[(i + 1) % edge.length]!, ex = p - x, ey = q - y, under = u * ey - v * ex; if (Math.abs(under) < 1e-9) return Infinity;
    const far = (x * ey - (y - MIDDLE) * ex) / under, along = (x * v - (y - MIDDLE) * u) / under;
    return far > 0 && along >= -1e-6 && along <= 1 + 1e-6 ? far : Infinity;
  }));
  const r = 0.034 + (ones - 1) * 0.029;
  return [
    { points: edge, color: 0xc4702c }, { points: [...left, peak, [0, 0.02]], color: BURNT.gold, bare: true },
    ...(ones ? [{ points: Array.from({ length: 72 }, (_, i): Dot => { const a = i / 72 * Math.PI * 2, u = Math.sin(a), v = Math.cos(a), far = Math.min(r, reach(u, v) * (RIM + RIM_MORE * ones)); return [u * far, MIDDLE + v * far]; }), color: RED, bare: true as const }] : []),
  ];
}

const inColor = (flat: THREE.BufferGeometry, color: number) => { const { r, g, b } = new THREE.Color(color); return flat.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: flat.getAttribute('position').count }, () => [r, g, b]).flat(), 3)); };
const filled = ({ points, color }: Piece) => inColor(new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))), color);
/** The line around a piece, equally wide everywhere. */
const lined = ({ points }: Piece) => points.flatMap(([x, y], i) => {
  const [u, v] = points[(i + 1) % points.length]!;
  return [inColor(new THREE.CircleGeometry(LINE, 8).translate(x, y, 0), INK), inColor(new THREE.PlaneGeometry(LINE * 2, Math.hypot(u - x, v - y)).rotateZ(-Math.atan2(u - x, v - y)).translate((x + u) / 2, (y + v) / 2, 0), INK)];
});

/** From so many levels on only the red changes. */
const looksOf = (level: number) => { const most = (MOST_SPIKES - SPIKES) * TEN; return level > most ? most + 1 + (level - 1) % TEN : level; };
/** The flat pieces of a sign, from back to front, also for the card in `client/hover/`. None for a Grunt. */
export function signOf(rank: number): readonly Piece[] {
  const tier = tierOf(rank);
  return tier === 'grunt' ? [] : tier === 'champion' ? [...SIGNS.champion, ...crownOf(looksOf(levelOfChampion(rank)))] : SIGNS[tier];
}
/** The same sign as flat shapes with their colors, from back to front, for a picture of it on something in the world. */
export const flatsOf = (rank: number): { shape: THREE.BufferGeometry; color: number }[] => signOf(rank).flatMap(piece => [...(piece.bare ? [] : lined(piece).map(shape => ({ shape, color: INK as number }))), { shape: filled(piece), color: piece.color }]);
const known = new Map<string, THREE.BufferGeometry>();
/** Null for a Grunt. */
export function badgeOf(rank: number): THREE.BufferGeometry | null {
  const tier = tierOf(rank);
  if (tier === 'grunt') return null;
  const key = `${tier} ${looksOf(levelOfChampion(rank))}`;
  let shape = known.get(key);
  if (!shape) known.set(key, shape = mergeGeometries(signOf(rank).flatMap(piece => [...(piece.bare ? [] : lined(piece)), filled(piece)]))!);
  return shape;
}
/** Where its middle is beside a bar this wide, in tiles. */
export const besideBar = (wide: number, rank: number) => -wide / 2 - BESIDE[tierOf(rank)];
