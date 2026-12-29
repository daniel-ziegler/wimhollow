// What is over an enemy that is more than a Grunt: one star for a Scrapper up to four for a Master, and for a Champion one big star with its level in it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ImpKind } from '../../../rules/features/kinds';
import { levelOfChampion, TIER_IDS, tierOf } from '../../../rules/features/kinds/ranks';
import { COLORS, INK } from '../palette';

/** In tiles: from the middle to a tip, and from one star to the next. */
const WIDE = 0.125, APART = 0.25;
/** The star of a Champion, and how much higher its middle is than those of the others, so that its lower tips are clear of the health bar. */
const BIG = 0.21, HIGH = 0.24;
/** How far the horns of a Champion stand out over the top of each kind, at its usual size. */
const HORNS: { readonly [K in ImpKind]?: number } = { oompaw: 0.32, hive: 0.26, cub: 0.1, imp: 0.08, netter: 0.1, thistlurk: 0.08, whirl: 0.08 };
/** So much higher the star of a Champion is for them. */
export const overHorns = (kind: ImpKind, rank: number, size: number) => (levelOfChampion(rank) ? (HORNS[kind] ?? 0) * size : 0);
/** How much higher something over the stars has to be than over one row of small ones. */
export const overStars = (kind: ImpKind, rank: number, size: number) => (levelOfChampion(rank) ? 0.4 : 0) + overHorns(kind, rank, size);
const inColor = (flat: THREE.BufferGeometry, color: number) => { const { r, g, b } = new THREE.Color(color); return flat.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: flat.getAttribute('position').count }, () => [r, g, b]).flat(), 3)); };
/** inner: how deep it is cut, next to its tips. */
function star(wide: number, color: number, x: number, y: number, inner = 0.55) {
  const shape = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2, r = i % 2 ? wide * inner : wide; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); }));
  return inColor(new THREE.ShapeGeometry(shape).translate(x, y, 0), color);
}
/** Each digit as lines through points on a grid of 2 by 4, from the bottom left. */
const DIGITS = ['00 20 24 04 00', '03 14 10', '04 24 22 02 00 20', '04 24 20 00;02 22', '04 02 22;24 20', '24 04 02 22 20 00', '24 04 00 20 22 02', '04 24 10', '00 20 24 04 00;02 22', '00 20 24 04 02 22'] as const;
const TALL = 0.17;
function digit(n: number, x: number, y: number, thick: number, color: number): THREE.BufferGeometry[] {
  const u = TALL / 4, at = (p: string) => [x + (Number(p[0]) - 1) * u * 1.1, y + (Number(p[1]) - 2) * u] as const;
  return DIGITS[n]!.split(';').flatMap(line => {
    const points = line.split(' ').map(at);
    return points.flatMap((p, i) => {
      const dot = inColor(new THREE.CircleGeometry(thick, 10).translate(p[0], p[1], 0), color), q = points[i + 1];
      if (!q) return [dot];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return [dot, inColor(new THREE.PlaneGeometry(thick * 2, long).rotateZ(-Math.atan2(q[0] - p[0], q[1] - p[1])).translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0), color)];
    });
  });
}
const known = new Map<number, THREE.BufferGeometry>();
export function starsOf(rank: number): THREE.BufferGeometry | null {
  const count = TIER_IDS.indexOf(tierOf(rank)), level = levelOfChampion(rank);
  if (!count) return null;
  let shape = known.get(rank);
  if (!shape) {
    if (level) {
      const text = [...String(level)], wide = BIG * (1 + 0.16 * (text.length - 1)), step = 0.125, x = (i: number) => (i - (text.length - 1) / 2) * step;
      shape = mergeGeometries([star(wide * 1.24, INK, 0, HIGH, 0.68), star(wide, COLORS.golds[1], 0, HIGH, 0.67), ...text.flatMap((d, i) => digit(Number(d), x(i), HIGH - 0.005, 0.022, INK))])!;
    } else {
      // Those in the middle stand a little higher.
      const at = (i: number) => [(i - (count - 1) / 2) * APART, count > 2 && i > 0 && i < count - 1 ? 0.05 : 0] as const, all = Array.from({ length: count }, (_, i) => i);
      shape = mergeGeometries([...all.map(i => star(WIDE * 1.42, INK, ...at(i))), ...all.map(i => star(WIDE, COLORS.golds[1], ...at(i)))])!;
    }
    known.set(rank, shape);
  }
  return shape;
}
