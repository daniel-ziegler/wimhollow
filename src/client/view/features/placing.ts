// The see-through plant or workbench where the one in your hand would go: in its own colors where it can, and red where it can't.
import * as THREE from 'three';
import type { ItemId } from '../../../rules/items';
import type { Game } from '../../game';
import { placing as hand } from '../../placing';
import { inkGhost, ON_GROUND } from '../ink';
import { COLORS } from '../palette';
import { join } from '../shapes';
import { workbench } from './crafting';
import { fireShape } from './cooking';
import { tableShape } from './slicing';
import { chestShape } from './storage';
import { cropFrom, PLANTER_SEEDS } from '../../../rules/crops';
import { CROP_STAGES } from '../crops';
import { canoe } from '../canoe';
import { gardenPlot, planter, SOIL } from '../planter';
import { lanternPost } from '../yard';
import { grownPlant } from './plants';
import type { FeatureView, Scene } from './scene';

/** A seed shows the plant that it will be, because the seed itself is lost in the grass. */
const SHAPES: { readonly [I in ItemId]?: () => { solid: THREE.BufferGeometry; glow?: THREE.BufferGeometry } } = { ...Object.fromEntries(PLANTER_SEEDS.map(seed => [seed, () => { const { solid, glow } = CROP_STAGES[cropFrom(seed)!].at(-1)!(); return { solid: (glow ? join([solid, glow]) : solid).translate(0, SOIL, 0) }; }])), canoe: () => ({ solid: canoe() }), lantern: lanternPost, gem_seed: grownPlant, workbench, storage_chest: () => ({ solid: chestShape() }), planter: () => ({ solid: planter() }), garden_plot: () => ({ solid: gardenPlot() }), cooking_fire: () => ({ solid: fireShape() }), chopping_table: () => ({ solid: tableShape() }) };
/** How wide the ring on the ground is, in tiles. */
const RING: { readonly [I in ItemId]?: number } = { gem_seed: 0.55, workbench: 1.05, storage_chest: 0.75, planter: 0.8, garden_plot: 1.55, cooking_fire: 1, chopping_table: 1.2, lantern: 0.6, canoe: 1.7 };
/** It follows you this quickly, in milliseconds. */
const FOLLOWS = 45;

function live(_game: Game): Scene {
  const group = new THREE.Group(), made = new Map<ItemId, THREE.BufferGeometry>();
  // First only how near it is, so that you don't see its own back through its front.
  const near = new THREE.MeshBasicMaterial({ colorWrite: false }), paint = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthFunc: THREE.LessEqualDepth });
  const none = new THREE.BufferGeometry(), first = new THREE.Mesh(none, near), ghost = new THREE.Mesh(none, paint), veiled = inkGhost(COLORS.golds[2], {}), behind = new THREE.Mesh(none, veiled);
  const mark = new THREE.MeshBasicMaterial({ transparent: true, ...ON_GROUND }), ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), mark);
  behind.renderOrder = 2; first.renderOrder = 3; ghost.renderOrder = 3.1; ring.renderOrder = 1.9;
  group.add(ring, behind, first, ghost); group.visible = false;
  let shown: ItemId | null = null;
  return {
    group,
    frame(now, elapsed) {
      const at = hand.ghost;
      group.visible = at !== null;
      if (!at) { shown = null; return; }
      if (shown !== at.item) {
        let shape = made.get(at.item);
        if (!shape) { const { solid, glow } = SHAPES[at.item]!(); made.set(at.item, shape = glow ? join([solid, glow]) : solid); }
        shown = at.item;
        first.geometry = ghost.geometry = behind.geometry = shape;
        group.position.set(at.x, 0.01, at.z);
        for (const mesh of [first, ghost, behind]) mesh.rotation.y = cropFrom(at.item) ? 0.733 : 0;
      }
      if (at.way !== undefined) for (const mesh of [first, ghost, behind]) mesh.rotation.y = at.way;
      const k = 1 - Math.exp(-elapsed / FOLLOWS), beat = Math.sin(now / 260);
      group.position.x += (at.x - group.position.x) * k; group.position.z += (at.z - group.position.z) * k;
      ring.scale.setScalar((RING[at.item] ?? 0.62) * (1 + beat * 0.05));
      paint.color.set(at.allowed ? 0xffffff : COLORS.refused); paint.opacity = (at.allowed ? 0.76 : 0.55) + beat * 0.08;
      mark.color.set(at.allowed ? COLORS.golds[3] : COLORS.refused); mark.opacity = 0.85;
      (veiled.uniforms.uColor!.value as THREE.Color).set(at.allowed ? COLORS.golds[2] : COLORS.refused);
    },
  };
}

export const placing = { live } satisfies FeatureView;
