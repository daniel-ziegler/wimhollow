// The shape of every item, for when it lies in the world. They follow the official art style: chunky, a few big forms, clear facets on gems.
import * as THREE from 'three';
import type { ItemId } from '../../rules/items';
import { workbench } from './features/crafting';
import { gemSeed, roseGem } from './gem';
import { COLORS } from './palette';
import { bare, block, boulder, join, leaf, part, put } from './shapes';

interface Shape { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }
const { golds, teals, plums, leaves, stones, woods, corals, iron } = COLORS;
const round = (r: number) => new THREE.SphereGeometry(r, 14, 10);

export function lantern(lit: boolean, size = 1): Shape {
  const flame = lit ? part(put(new THREE.OctahedronGeometry(0.12, 1), [0, 0.3, 0], [0, 0, 0], [0.9, 1.4, 0.9]), golds[2]) : part(put(new THREE.OctahedronGeometry(0.1, 1), [0, 0.24, 0], [0, 0, 0], [0.9, 1.2, 0.9]), stones[1]);
  const frame = join([
    part(new THREE.CylinderGeometry(0.17, 0.21, 0.09, 10), iron, 0, 0.045), part(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 10), golds[1], 0, 0.1),
    ...[0, 1, 2, 3].map(i => part(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), iron, Math.cos(i * 1.571 + 0.4) * 0.15, 0.31, Math.sin(i * 1.571 + 0.4) * 0.15)),
    part(new THREE.CylinderGeometry(0.06, 0.185, 0.11, 10), iron, 0, 0.57), part(put(new THREE.TorusGeometry(0.06, 0.016, 8, 14), [0, 0.67, 0], [0, 0.73, 0]), golds[1]),
    ...[0.5, 3.6].map(turn => part(put(leaf(0.15, 0.09, 0.5).rotateX(1.2), [0, 0.62, 0], [0, turn, 0]), leaves[2])),
    ...(lit ? [] : [flame]),
  ]).scale(size, size, size);
  return lit ? { solid: frame, glow: flame.scale(size, size, size) } : { solid: frame };
}

const mushroom = (x: number, z: number, tall: number, wide: number, lean: number) => ({
  stem: part(put(new THREE.CylinderGeometry(wide * 0.24, wide * 0.34, tall, 10), [x, tall / 2, z], [0, 0, lean]), stones[4]),
  cap: part(put(new THREE.SphereGeometry(1, 16, 8, 0, 6.2832, 0, 1.75), [x - lean * tall * 0.5, tall * 0.88, z], [0, 0, lean], [wide, wide * 0.8, wide]), teals[2]),
  spots: [[0.3, 0.5], [2.3, 0.65], [4.4, 0.55]].map(([a, d]) => bare(part(put(round(1), [x - lean * tall * 0.5 + Math.sin(a!) * wide * d!, tall * 0.88 + wide * 0.8 * Math.sqrt(1 - d! * d!), z + Math.cos(a!) * wide * d!], [0, 0, 0], [wide * 0.17, wide * 0.1, wide * 0.17]), golds[3]))),
});

/** Half of a leaf-shaped blade, on one side of its middle, with a sharp edge. */
function halfBlade(side: number): THREE.BufferGeometry {
  const edge = [[0.07, 0.33], [0.1, 0.42], [0.088, 0.56], [0.12, 0.78], [0.142, 0.94], [0.11, 1.1], [0, 1.27]] as const, thick = 0.026, at: number[] = [];
  for (let i = 0; i + 1 < edge.length; i++) for (const face of [1, -1]) {
    const [w0, y0] = edge[i]!, [w1, y1] = edge[i + 1]!, z0 = face * thick, z1 = i === edge.length - 2 ? 0 : z0;
    const corners = [[0, y0, z0], [side * w0, y0, 0], [side * w1, y1, 0], [0, y1, z1]] as const;
    for (const k of side * face > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) at.push(...corners[k]!);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}
/** A silver leaf with fern curls for a guard and an acorn at the end, like the one in the style guide, and thorns along the blade. Held at 0.16. */
function thornSword(): THREE.BufferGeometry {
  const curl = (side: number) => new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => {
    const t = i / 15, a = -1.9 + t * 6.6, r = 0.085 * (1 - t * 0.68);
    return i < 2 ? new THREE.Vector3(side * i * 0.06, 0.3 - i * 0.02, 0) : new THREE.Vector3(side * (0.19 + Math.cos(a) * r), 0.345 + Math.sin(a) * r, 0);
  }));
  return join([
    part(halfBlade(-1), 0xf2f8ee), part(halfBlade(1), 0xa3d0cb), bare(part(new THREE.BoxGeometry(0.016, 0.8, 0.058), teals[1], 0, 0.74)),
    ...[0.56, 0.7, 0.84, 0.98].flatMap(y => [-1, 1].map(s => bare(part(put(new THREE.BoxGeometry(0.075, 0.011, 0.034), [s * 0.036, y + 0.03, 0], [0, 0, s * 0.75]), teals[1])))),
    ...[[0.5, 0.09], [0.65, 0.1], [0.8, 0.12]].flatMap(([y, x]) => [-1, 1].map(s => part(put(new THREE.ConeGeometry(0.032, 0.13, 6).translate(0, 0.045, 0), [s * x!, y!, 0], [0, 0, -s * 1.05]), plums[1]))),
    ...[-1, 1].map(s => part(new THREE.TubeGeometry(curl(s), 40, 0.023, 7), golds[1])), part(new THREE.OctahedronGeometry(0.065, 1), corals[2], 0, 0.32),
    ...[-1, 1].map(s => part(put(leaf(0.17, 0.1, 0.2), [s * 0.03, 0.34, 0.025], [0, 0, -s * 0.6]), leaves[2])),
    part(new THREE.CylinderGeometry(0.034, 0.034, 0.25, 10), teals[0], 0, 0.17), ...[0.09, 0.145, 0.2, 0.255].map(y => part(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 10), teals[2], 0, y)),
    part(new THREE.CylinderGeometry(0.055, 0.05, 0.04, 10), woods[0], 0, 0.05), part(put(round(0.052), [0, 0.02, 0], [0, 0, 0], [1, 1.25, 1]), golds[1]),
  ]);
}

/** The leather sheath that a sword is worn in, with gold at its ends. It fits a sword standing in the same place. */
export function sheath(): THREE.BufferGeometry {
  const flat = (top: number, bottom: number, from: number, to: number, color: number) => part(put(new THREE.CylinderGeometry(top, bottom, to - from, 14), [0, (from + to) / 2, 0], [0, 0, 0], [1, 1, 0.42]), color);
  return join([flat(0.095, 0.165, 0.46, 1.22, woods[1]), flat(0.18, 0.18, 0.42, 0.49, golds[1]), flat(0.152, 0.158, 0.68, 0.73, woods[2]), flat(0.04, 0.104, 1.17, 1.3, golds[1])]);
}

/** A pair of soft boots with turned-down cuffs, side by side. */
function leatherBoots(): THREE.BufferGeometry {
  return join([-1, 1].flatMap(s => {
    const at = (g: THREE.BufferGeometry, turn = s * 0.14) => put(g, [s * 0.15, 0, 0], [0, turn, 0]);
    return [
      part(at(put(round(1), [0, 0.09, 0.09], [0, 0, 0], [0.105, 0.09, 0.18])), woods[2]), part(at(new THREE.CylinderGeometry(0.095, 0.09, 0.3, 12).translate(0, 0.24, -0.02)), woods[2]),
      part(at(put(new THREE.CylinderGeometry(1, 1, 0.035, 14), [0, 0.018, 0.06], [0, 0, 0], [0.115, 1, 0.215])), woods[0]), part(at(new THREE.CylinderGeometry(0.128, 0.108, 0.1, 12).translate(0, 0.38, -0.02)), woods[3]),
      part(at(put(new THREE.TorusGeometry(0.098, 0.018, 8, 16), [0, 0.17, -0.01], [1.571, 0, 0])), woods[1]), bare(part(at(put(block(0.05, 0.05, 0.02, 0.01), [0, 0.17, 0.105])), golds[1])),
    ];
  }));
}

/** TypeScript complains if a new item has none. */
export const ITEM_SHAPES: Record<ItemId, () => Shape> = {
  gem_seed: () => gemSeed(0.78),
  glow_gem: () => ({ glow: roseGem(0.42, [0, 0.24, 0], [0.18, 0, -0.12]) }),
  thistle_tuft: () => ({ solid: join([
    part(put(round(0.12), [0, 0.13, 0], [0, 0, 0], [1, 1.05, 1]), leaves[2]), ...[0, 1, 2, 3, 4, 5].map(i => part(put(new THREE.ConeGeometry(0.03, 0.1, 5).translate(0, 0.16, 0), [0, 0.13, 0], [1.35, i * 1.05, 0]), leaves[1])),
    ...[[9, 0.62, plums[2]], [6, 0.3, 0xb079c4], [1, 0, plums[3]]].flatMap(([n, lean, color]) => Array.from({ length: n! }, (_, i) => part(put(new THREE.ConeGeometry(0.045, 0.24, 5).translate(0, 0.12, 0), [0, 0.2, 0], [lean!, i * 6.283 / n! + lean!, 0]), color!))),
  ]) }),
  branch: () => ({ solid: join([
    part(new THREE.CylinderGeometry(0.05, 0.065, 0.85, 9).rotateZ(1.5), woods[1], 0, 0.07), part(new THREE.CylinderGeometry(0.047, 0.047, 0.02, 9).rotateZ(1.5), woods[3], -0.43, 0.1), part(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 9).rotateZ(1.5), woods[3], 0.43, 0.04),
    part(put(new THREE.CylinderGeometry(0.025, 0.035, 0.32, 8), [0.1, 0.13, 0.14], [1.1, 0.3, 0]), woods[1]), part(put(leaf(0.2, 0.12, 0.3), [0.14, 0.18, 0.26], [0.8, 0.4, 0]), leaves[3]), part(put(leaf(0.16, 0.1, 0.3), [0.12, 0.18, 0.25], [0.7, -1, 0]), leaves[2]),
  ]) }),
  // A small pile, pale and without moss, so that it doesn't look like one of the shore's own rocks.
  stone: () => ({ solid: join([part(boulder(0.18, 3).scale(1.1, 0.72, 0.95), stones[3], -0.08, 0.11), part(boulder(0.14, 8).scale(1.05, 0.8, 1), stones[2], 0.19, 0.09, 0.05), part(boulder(0.1, 5).scale(1.1, 0.75, 1), stones[1], 0.02, 0.06, 0.2), part(boulder(0.115, 12).scale(1.1, 0.75, 1), stones[4], 0.02, 0.27)]) }),
  glowcap: () => {
    const all = [mushroom(0, 0, 0.3, 0.19, 0.08), mushroom(0.19, 0.1, 0.18, 0.12, -0.2), mushroom(-0.14, 0.15, 0.13, 0.09, 0.2)];
    return { solid: join(all.map(m => m.stem)), glow: join(all.flatMap(m => [m.cap, ...m.spots])) };
  },
  chest_key: () => ({ glow: join([
    ...[0, 2.094, 4.189].map(a => part(new THREE.TorusGeometry(0.06, 0.026, 8, 16), golds[1], Math.sin(a) * 0.075, 0.52 + Math.cos(a) * 0.075)), part(new THREE.CylinderGeometry(0.028, 0.028, 0.34, 8), golds[1], 0, 0.27), part(block(0.12, 0.05, 0.05, 0.01), golds[1], 0.07, 0.12), part(block(0.09, 0.05, 0.05, 0.01), golds[1], 0.055, 0.21),
    part(new THREE.OctahedronGeometry(0.045), corals[2], 0, 0.52, 0.03)]) }),
  spark: () => ({ glow: join([part(put(new THREE.OctahedronGeometry(0.13), [0, 0.32, 0], [0, 0, 0], [0.8, 1.7, 0.8]), golds[2]), part(put(new THREE.OctahedronGeometry(0.12), [0, 0.32, 0], [0, 0.6, 1.571], [0.7, 1.6, 0.7]), corals[3]), part(new THREE.OctahedronGeometry(0.045), corals[2], 0.2, 0.52), part(new THREE.OctahedronGeometry(0.035), golds[1], -0.18, 0.12)]) }),
  // A drop of gold on a cord, around a flame.
  fire_pendant: () => ({
    solid: join([
      part(put(new THREE.TorusGeometry(0.17, 0.018, 8, 28), [0, 0.66, 0], [0, 0, 0], [0.8, 1, 1]), woods[1]),
      part(put(new THREE.TorusGeometry(0.15, 0.036, 9, 26), [0, 0.27, 0]), golds[1]), part(put(new THREE.ConeGeometry(0.07, 0.13, 10), [0, 0.45, 0]), golds[1]), part(put(round(0.036), [0, 0.09, 0]), golds[0]),
    ]),
    glow: join([part(put(new THREE.OctahedronGeometry(0.1), [0, 0.28, 0], [0, 0.4, 0], [0.95, 1.4, 0.7]), corals[2]), part(put(new THREE.OctahedronGeometry(0.05), [0, 0.26, 0.05], [0, 0.4, 0], [0.9, 1.4, 0.7]), golds[3])]),
  }),
  builders_wand: () => ({
    // A crooked stick that splits at the top to hold a gem.
    solid: join([
      part(put(new THREE.CylinderGeometry(0.036, 0.03, 0.32, 9), [0.02, 0.16, 0], [0, 0, 0.12]), woods[1]), part(put(new THREE.CylinderGeometry(0.034, 0.037, 0.34, 9), [0.012, 0.47, 0], [0, 0, -0.16]), woods[1]),
      part(put(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), [0.0, 0.32, 0]), golds[1]), part(put(new THREE.CylinderGeometry(0.052, 0.046, 0.05, 10), [0.036, 0.62, 0], [0, 0, -0.16]), golds[1]),
      ...[-1, 1].map(s => part(put(new THREE.TorusGeometry(0.12, 0.024, 8, 12, 2.3), [0.05, 0.77, 0], [0, 0, s > 0 ? -1.45 : 2.3]), woods[2])),
      part(put(leaf(0.18, 0.11, 0.4), [0.05, 0.6, 0.03], [0.9, 0.7, 0]), leaves[3]), part(put(leaf(0.14, 0.09, 0.4), [0.03, 0.6, 0.02], [0.8, -0.8, 0]), leaves[2]),
    ]),
    glow: part(put(new THREE.OctahedronGeometry(0.1), [0.055, 0.81, 0], [0, 0.4, 0], [0.8, 1.35, 0.8]), COLORS.gem),
  }),
  thorn_sword: () => ({ solid: thornSword() }),
  leather_boots: () => ({ solid: leatherBoots() }),
  // The one that stands in the world, small enough to carry.
  workbench: () => { const { solid, glow } = workbench(); return { solid: solid.scale(0.4, 0.4, 0.4), glow: glow.scale(0.4, 0.4, 0.4) }; },
};

/** How an item is held. at: the point of it that is in the middle of the fist. turn: its own turn there, for one that lies on its side in the world. */
export interface Grip { at: readonly [number, number, number]; turn?: readonly [number, number, number]; size?: number }
/** For anything without its own grip: by its foot, which suits something small and round. */
const BY_THE_FOOT: Grip = { at: [0, 0.05, 0] };
const GRIPS: Partial<Record<ItemId, Grip>> = {
  branch: { at: [-0.12, 0.08, 0], turn: [0, 0, 1.571] },
  chest_key: { at: [0, 0.26, 0] },
  spark: { at: [0, 0.16, 0] },
  builders_wand: { at: [0.02, 0.2, 0] },
};
export const gripOf = (item: ItemId): Grip => GRIPS[item] ?? BY_THE_FOOT;
