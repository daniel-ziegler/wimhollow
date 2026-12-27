// The stars over an enemy that is more than a Grunt: one for a Veteran, two for an Elite, three for a Champion.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TIER_IDS, tierOf, traitsOf } from '../../../rules/features/kinds/ranks';
import { COLORS, INK } from '../palette';
import { TRAIT_COLORS } from './coats';

/** In tiles: from the middle to a tip, and from one star to the next. */
const WIDE = 0.125, APART = 0.25;
function star(wide: number, color: number, x: number, y: number) {
  const shape = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2, r = i % 2 ? wide * 0.55 : wide; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); }));
  const flat = new THREE.ShapeGeometry(shape).translate(x, y, 0), { r, g, b } = new THREE.Color(color);
  return flat.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: flat.getAttribute('position').count }, () => [r, g, b]).flat(), 3));
}
const known = new Map<string, THREE.BufferGeometry>();
/** colored: each star has the color of one trait, and any that are left over are gold. */
export function starsOf(rank: number, colored: boolean): THREE.BufferGeometry | null {
  const count = TIER_IDS.indexOf(tierOf(rank));
  if (!count) return null;
  const traits = colored ? traitsOf(rank) : [], colors = Array.from({ length: count }, (_, i) => (traits[i] ? TRAIT_COLORS[traits[i]].star : COLORS.golds[1])), key = colors.join();
  let shape = known.get(key);
  if (!shape) {
    // The middle one of three stands a little higher.
    const at = (i: number) => [(i - (count - 1) / 2) * APART, count === 3 && i === 1 ? 0.05 : 0] as const;
    known.set(key, shape = mergeGeometries([...colors.map((_, i) => star(WIDE * 1.42, INK, ...at(i))), ...colors.map((color, i) => star(WIDE, color, ...at(i)))])!);
  }
  return shape;
}
