// A simple shape for every item, for when it lies in the world. Replace any of them without touching the rules.
import * as THREE from 'three';
import type { ItemId } from '../../rules/items';
import { COLORS } from './palette';
import { join, part } from './shapes';

interface Shape { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }

export function lantern(lit: boolean, size = 1): Shape {
  const flame = part(new THREE.IcosahedronGeometry(0.11, 0), lit ? COLORS.glow : COLORS.rock[1], 0, 0.24);
  const frame = join([
    part(new THREE.CylinderGeometry(0.16, 0.19, 0.08, 6), COLORS.iron, 0, 0.04),
    ...[0, 1, 2, 3].map(i => part(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 4), COLORS.iron, Math.cos(i * 1.57 + 0.78) * 0.15, 0.25, Math.sin(i * 1.57 + 0.78) * 0.15)),
    part(new THREE.ConeGeometry(0.22, 0.18, 6), COLORS.iron, 0, 0.51),
    ...(lit ? [] : [flame.clone()]),
  ]).scale(size, size, size);
  return lit ? { solid: frame, glow: flame.scale(size, size, size) } : { solid: frame };
}

/** TypeScript complains if a new item has none. */
export const ITEM_SHAPES: Record<ItemId, () => Shape> = {
  gem_seed: () => ({ glow: part(new THREE.OctahedronGeometry(0.15).scale(0.8, 1.2, 0.8), COLORS.gem, 0, 0.2), solid: part(new THREE.ConeGeometry(0.12, 0.12, 5), COLORS.leaf, 0, 0.05) }),
  glow_gem: () => ({ glow: join([part(new THREE.OctahedronGeometry(0.17), COLORS.gem, 0, 0.2), part(new THREE.OctahedronGeometry(0.1), COLORS.petals[3], 0.16, 0.1, 0.06)]) }),
  thistle_tuft: () => ({ solid: join([part(new THREE.IcosahedronGeometry(0.12, 0), COLORS.leaf, 0, 0.12), part(new THREE.ConeGeometry(0.15, 0.2, 7).rotateX(Math.PI), COLORS.petals[3], 0, 0.28)]) }),
  branch: () => ({ solid: join([part(new THREE.CylinderGeometry(0.035, 0.055, 0.8, 5).rotateZ(1.5), COLORS.bark, 0, 0.06), part(new THREE.CylinderGeometry(0.02, 0.03, 0.3, 4).rotateX(1.2), COLORS.bark, 0.1, 0.08, 0.13)]) }),
  stone: () => ({ solid: join([part(new THREE.IcosahedronGeometry(0.19, 0).scale(1, 0.7, 0.9), COLORS.rock[0], 0, 0.12), part(new THREE.IcosahedronGeometry(0.1, 0), COLORS.rock[1], 0.2, 0.06, 0.08)]) }),
  glowcap: () => ({ solid: part(new THREE.CylinderGeometry(0.05, 0.07, 0.26, 6), COLORS.stone, 0, 0.13), glow: part(new THREE.SphereGeometry(0.19, 9, 5, 0, 6.3, 0, 1.6), COLORS.gem, 0, 0.23) }),
  chest_key: () => ({ glow: join([part(new THREE.TorusGeometry(0.1, 0.035, 5, 10), COLORS.glow, 0, 0.45), part(new THREE.BoxGeometry(0.05, 0.3, 0.05), COLORS.glow, 0, 0.21), part(new THREE.BoxGeometry(0.12, 0.05, 0.05), COLORS.glow, 0.06, 0.1)]) }),
  spark: () => ({ glow: join([part(new THREE.TetrahedronGeometry(0.2), COLORS.petals[2], 0, 0.3), part(new THREE.TetrahedronGeometry(0.2).rotateY(1.6), COLORS.glow, 0, 0.32)]) }),
  ember_lantern: () => lantern(true),
  thorn_sword: () => ({ solid: join([part(new THREE.BoxGeometry(0.08, 0.6, 0.03), COLORS.leaf, 0, 0.55), part(new THREE.ConeGeometry(0.05, 0.14, 4), COLORS.leaf, 0, 0.92), part(new THREE.BoxGeometry(0.28, 0.06, 0.07), COLORS.woodDark, 0, 0.24), part(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 5), COLORS.bark, 0, 0.11)]) }),
};
