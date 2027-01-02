// The shape of every item, for when it lies in the world. What people gather has the softer look of soft.ts. The tools and the stones have the cleaner one of ink.ts.
import * as THREE from 'three';
import type { ItemId } from '../../rules/items';
import { ahead } from './ahead';
import { seeded } from '../../rules/map';
import { workbench } from './features/crafting';
import { chestShape } from './features/storage';
import { GEAR_GRIPS, GEAR_SHAPES } from './gear-items';
import { gemFruit, gemSeed } from './gem';
import { branch, chestKey, glowcaps, thistleTuft } from './gathered';
import { goldenAcorn } from './finds';
import { COLORS } from './palette';
import { rockShape } from './forest/rocks';
import { keepSmall } from './kept';
import { bare, block, fine, join, leaf, part, put } from './shapes';
import { thornSword } from './thorn-sword';

export interface Shape { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }
const { golds, leaves, woods, corals } = COLORS;
const round = (r: number) => new THREE.SphereGeometry(r, 14, 10);

/** The leather sheath that a sword is worn in, tied with twine. It fits a sword standing in the same place. */
export function sheath(): THREE.BufferGeometry {
  const flat = (top: number, bottom: number, from: number, to: number, color: number) => part(put(new THREE.CylinderGeometry(top, bottom, to - from, 14), [0, (from + to) / 2, 0], [0, 0, 0], [1, 1, 0.42]), color);
  return join([flat(0.095, 0.16, 0.56, 1.22, woods[1]), flat(0.17, 0.175, 0.53, 0.59, woods[2]), flat(0.15, 0.16, 0.66, 0.69, 0xe6d9ba), flat(0.145, 0.155, 0.72, 0.75, 0xe6d9ba), flat(0.04, 0.104, 1.17, 1.3, woods[0])]);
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

const PEBBLE = [0xc9b9a4, 0xbcac9c, 0xaea09a].map(c => new THREE.Color(c)), MOSS = [0x86b04e, 0x6f9d48].map(c => new THREE.Color(c));
/** A small stone in the colors of the forest's rocks. Every side has a tone of its own. */
function pebble(size: readonly [number, number, number], seed: number, x: number, z: number, mossy = false) {
  const shape = fine(part(rockShape({ size, seed, turn: seed, chips: 3, ledges: 0 }, 6), 0xffffff, x, 0, z)), at = shape.getAttribute('position'), color = shape.getAttribute('color'), random = seeded(seed), side = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const tones = new Map<string, THREE.Color>();
  for (let i = 0; i < at.count; i += 3) {
    a.fromBufferAttribute(at, i); b.fromBufferAttribute(at, i + 1); c.fromBufferAttribute(at, i + 2);
    side.copy(b).sub(a).cross(c.clone().sub(a)).normalize(); a.add(b).add(c).divideScalar(3);
    const way = [side.x, side.y, side.z].map(v => Math.round(v * 2)).join();
    if (!tones.has(way)) tones.set(way, PEBBLE[Math.floor(random() * PEBBLE.length)]!);
    const moss = mossy && Math.hypot(a.x - x - size[0] * 0.55, (a.y - size[1] * 0.75) * 0.8, a.z - z) < size[0] * (0.42 + 0.16 * random());
    const tone = moss ? MOSS[random() < 0.6 ? 0 : 1]! : tones.get(way)!;
    for (let k = i; k < i + 3; k++) color.setXYZ(k, tone.r, tone.g, tone.b);
  }
  return shape;
}

/** TypeScript complains if a new item has none. */
export const ITEM_SHAPES: Record<ItemId, () => Shape> = {
  // Standing, because it lies in tall grass that would hide it.
  gem_seed: () => ({ solid: gemSeed(0.95, [0.04, 0, 0], [0.12, 0, -0.42]) }),
  glow_gem: () => gemFruit(0.42, [0, 0.22, 0], [0.12, 0, -0.16]),
  thistle_tuft: () => ({ solid: thistleTuft() }),
  golden_acorn: () => ({ solid: goldenAcorn() }),
  branch: () => ({ solid: branch() }),
  // The moss is on one side of the pile, so that only some of those lying around show it.
  stone: () => ({ solid: join([pebble([0.19, 0.17, 0.165], 427, -0.08, -0.06, true), pebble([0.13, 0.12, 0.115], 440, 0.18, 0.05), pebble([0.095, 0.085, 0.09], 453, 0, 0.2)]) }),
  glowcap: glowcaps,
  chest_key: () => ({ glow: chestKey() }),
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
  storage_chest: () => ({ solid: chestShape().scale(0.55, 0.55, 0.55) }),
  ...GEAR_SHAPES,
};

const made = new Map<ItemId, Shape>();
/** The same shape for everyone who only draws it. Making one can take 50 milliseconds, so what people win or cut out of something is made behind the loading screen (`soonShown`). */
export function shapeOfItem(item: ItemId): Shape { let shape = made.get(item); if (!shape) { made.set(item, shape = ITEM_SHAPES[item]()); for (const part of [shape.solid, shape.glow]) if (part) keepSmall(part); } return shape; }
export function soonShown(items: Iterable<ItemId>) { for (const item of items) ahead(() => { shapeOfItem(item); }); }

/** How an item is held. at: the point of it that is in the middle of the fist. turn: its own turn there, for one that lies on its side in the world. */
export interface Grip { at: readonly [number, number, number]; turn?: readonly [number, number, number]; size?: number }
/** For anything without its own grip: by its foot, which suits something small and round. */
const BY_THE_FOOT: Grip = { at: [0, 0.05, 0] };
const GRIPS: Partial<Record<ItemId, Grip>> = {
  branch: { at: [-0.2, 0.12, 0], turn: [0, 0, 0.98] },
  chest_key: { at: [0, 0.26, 0] },
  spark: { at: [0, 0.16, 0] },
  builders_wand: { at: [0.02, 0.2, 0] },
  ...GEAR_GRIPS,
};
export const gripOf = (item: ItemId): Grip => GRIPS[item] ?? BY_THE_FOOT;
