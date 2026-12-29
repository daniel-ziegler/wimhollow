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
import { chestShape } from './storage';
import { cropFrom, PLANTER_SEEDS } from '../../../rules/crops';
import { CROP_STAGES } from '../crops';
import { canoe } from '../canoe';
import { FITS, HOME_IDS, HOMES, TRINKET_IDS } from '../../../rules/planters';
import { archShape, framedPlanter, GARDEN_ITEMS } from '../planter-kinds';
import { gardenPlot, planter, planterRow, shadeCover, SOIL } from '../planter';
import { rainChain } from '../rain-chain';
import { logLantern } from '../yard';
import { grownPlant } from './plants';
import type { FeatureView, Scene } from './scene';

/** A seed shows the plant that it will be, because the seed itself is lost in the grass. */
const SHAPES: { readonly [I in ItemId]?: () => { solid: THREE.BufferGeometry; glow?: THREE.BufferGeometry } } = { ...Object.fromEntries(PLANTER_SEEDS.map(seed => [seed, () => { const { solid, glow } = CROP_STAGES[cropFrom(seed)!].at(-1)!(); return { solid: (glow ? join([solid, glow]) : solid).translate(0, SOIL, 0) }; }])), canoe: () => ({ solid: canoe() }), lantern: logLantern, gem_seed: grownPlant, workbench, storage_chest: () => ({ solid: chestShape() }), planter: () => ({ solid: planter() }), shade_cover: () => ({ solid: shadeCover() }), garden_plot: () => ({ solid: gardenPlot() }), planter_row: () => ({ solid: planterRow(3) }), long_planter: () => ({ solid: planterRow(6) }),
  ...Object.fromEntries(HOME_IDS.flatMap(home => [[HOMES[home].frame, () => framedPlanter({ home, arch: false, turn: null })], [HOMES[home].arch, () => archShape(home)]])),
  // Beside the planter, where it will hang.
  ...Object.fromEntries(TRINKET_IDS.map(item => [item, () => ({ solid: GARDEN_ITEMS[item]().solid.rotateY(Math.PI / 4).translate(0, 0.75, 0) })])), heirloom_seed: () => ({ solid: GARDEN_ITEMS.heirloom_seed().solid.rotateY(Math.PI / 4).translate(0, 0.75, 0) }),
  cooking_fire: () => ({ solid: fireShape() }), rain_chain: () => ({ solid: rainChain(0) }) };
/** How wide the ring on the ground is, in tiles. */
const RING: { readonly [I in ItemId]?: number } = { gem_seed: 0.55, workbench: 1.05, storage_chest: 0.75, planter: 0.8, garden_plot: 1.55, rain_chain: 1.55, shade_cover: 0.8, ...Object.fromEntries([...FITS, 'heirloom_seed'].map(item => [item, 0.8])), cooking_fire: 1, lantern: 0.6, canoe: 1.7 };
/** How quickly it turns red and back, in milliseconds. */
const TURNS_RED = 100;

function live(_game: Game): Scene {
  const group = new THREE.Group(), made = new Map<ItemId, THREE.BufferGeometry>();
  // First only how near it is, so that you don't see its own back through its front.
  const near = new THREE.MeshBasicMaterial({ colorWrite: false }), paint = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthFunc: THREE.LessEqualDepth });
  const none = new THREE.BufferGeometry(), first = new THREE.Mesh(none, near), ghost = new THREE.Mesh(none, paint), veiled = inkGhost(COLORS.golds[2], {}), behind = new THREE.Mesh(none, veiled);
  const mark = new THREE.MeshBasicMaterial({ transparent: true, ...ON_GROUND }), ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), mark);
  behind.renderOrder = 2; first.renderOrder = 3; ghost.renderOrder = 3.1; ring.renderOrder = 1.9;
  group.add(ring, behind, first, ghost); group.visible = false;
  const refused = new THREE.Color(COLORS.refused), white = new THREE.Color(0xffffff), gold = new THREE.Color(COLORS.golds[2]), light = new THREE.Color(COLORS.golds[3]);
  let shown: ItemId | null = null, red = 0;
  hand.moved = ({ x, z }) => { group.position.x = x; group.position.z = z; };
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
        red = at.allowed ? 0 : 1;
        for (const mesh of [first, ghost, behind]) mesh.rotation.y = cropFrom(at.item) ? 0.733 : 0;
      }
      if (at.way !== undefined) for (const mesh of [first, ghost, behind]) mesh.rotation.y = at.way;
      const beat = Math.sin(now / 260);
      red += ((at.allowed ? 0 : 1) - red) * (1 - Math.exp(-elapsed / TURNS_RED));
      ring.scale.setScalar((RING[at.item] ?? 0.62) * (1 + beat * 0.05));
      paint.color.lerpColors(white, refused, red); paint.opacity = 0.76 - red * 0.21 + beat * 0.08;
      mark.color.lerpColors(light, refused, red); mark.opacity = 0.85;
      (veiled.uniforms.uColor!.value as THREE.Color).lerpColors(gold, refused, red);
    },
  };
}

export const placing = { live } satisfies FeatureView;
