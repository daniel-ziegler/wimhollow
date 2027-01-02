// The see-through plant or workbench where the one in your hand would go: in its own colors where it can, and red where it can't.
import * as THREE from 'three';
import type { ItemId } from '../../../rules/items';
import { along, STATION, TURN } from '../../../rules/station';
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
import { spiritLampShape } from './spirit-lamp';
import { grownPlant } from './plants';
import type { FeatureView, Scene } from './scene';

/** A seed shows the plant that it will be, because the seed itself is lost in the grass. */
const SHAPES: { readonly [I in ItemId]?: () => { solid: THREE.BufferGeometry; glow?: THREE.BufferGeometry } } = { ...Object.fromEntries(PLANTER_SEEDS.map(seed => [seed, () => { const { solid, glow } = CROP_STAGES[cropFrom(seed)!].at(-1)!(); return { solid: (glow ? join([solid, glow]) : solid).translate(0, SOIL, 0) }; }])), canoe: () => ({ solid: canoe() }), lantern: logLantern, spirit_lamp: spiritLampShape, gem_seed: grownPlant, workbench, storage_chest: () => ({ solid: chestShape() }), planter: () => ({ solid: planter() }), shade_cover: () => ({ solid: shadeCover() }), garden_plot: () => ({ solid: gardenPlot() }), planter_row: () => ({ solid: planterRow(3) }), long_planter: () => ({ solid: planterRow(6) }),
  ...Object.fromEntries(HOME_IDS.flatMap(home => [[HOMES[home].frame, () => framedPlanter({ home, arch: false, turn: null })], [HOMES[home].arch, () => archShape(home)]])),
  // Beside the planter, where it will hang.
  ...Object.fromEntries(TRINKET_IDS.map(item => [item, () => ({ solid: GARDEN_ITEMS[item]().solid.rotateY(Math.PI / 4).translate(0, 0.75, 0) })])), heirloom_seed: () => ({ solid: GARDEN_ITEMS.heirloom_seed().solid.rotateY(Math.PI / 4).translate(0, 0.75, 0) }),
  starlit_fruit: () => { const { solid, glow } = GARDEN_ITEMS.starlit_fruit(); return { solid: (glow ? join([solid, glow]) : solid).translate(0, 0.75, 0) }; },
  cooking_fire: () => ({ solid: fireShape() }), rain_chain: () => ({ solid: rainChain(0) }) };
/** How wide the ring on the ground is, in tiles. */
const RING: { readonly [I in ItemId]?: number } = { gem_seed: 0.55, workbench: 1.05, storage_chest: 0.75, planter: 0.8, garden_plot: 1.55, rain_chain: 1.55, shade_cover: 0.8, ...Object.fromEntries([...FITS, 'heirloom_seed', 'starlit_fruit'].map(item => [item, 0.8])), cooking_fire: 1, lantern: 0.6, spirit_lamp: 0.7, canoe: 1.7 };
/** How quickly it turns red and back, in milliseconds. */
const TURNS_RED = 100;

/** The ground that a cooking station covers once it has grown all the way, as a dashed line around it. In tiles: how far that is from its middle line, how thick the line is, and how long a dash and a gap are together. */
const LATER = { far: 0.75, thick: 0.08, dash: 0.36 };
function laterGround(): THREE.BufferGeometry {
  const { far, thick, dash } = LATER, points = along({ x: 0, z: 0 }, STATION.length), [least, most] = [points[0]!, points.at(-1)!].map(p => p.x * Math.cos(TURN) - p.z * Math.sin(TURN)) as [number, number];
  const long = most - least, round = Math.PI * far, all = 2 * (long + round), many = Math.round(all / dash), corners: number[] = [];
  // Along one side, around the end, back and around the other.
  const at = (s: number, out: number): [number, number] => {
    const t = s % all, r = far + out;
    if (t < long) return [least + t, -r];
    if (t < long + round) { const a = (t - long) / far; return [most + Math.sin(a) * r, -Math.cos(a) * r]; }
    if (t < 2 * long + round) return [most - (t - long - round), r];
    const a = (t - 2 * long - round) / far; return [least - Math.sin(a) * r, Math.cos(a) * r];
  };
  for (let i = 0; i < many; i++) for (let k = 0; k < 3; k++) {
    const from = (i + k * 0.2) * all / many, to = (i + (k + 1) * 0.2) * all / many, [a, b, c, d] = [at(from, 0), at(from, thick), at(to, thick), at(to, 0)];
    for (const [x, z] of [a, c, b, a, d, c]) corners.push(x, 0.02, z);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)).rotateY(TURN);
}

/** The ring around what is being put down: strokes of a brush that are thin at both ends, not one even band. It is one tile wide each way, and lies flat. */
const STROKES = 9, SLICES = 10;
function brushed(): THREE.BufferGeometry {
  const corners: number[] = [], each = Math.PI * 2 / STROKES;
  const at = (i: number, k: number, side: number) => { const t = k / SLICES, a = (i + t * 0.8) * each, r = 0.95 + side * 0.058 * Math.sin(Math.PI * t) ** 0.6; corners.push(Math.cos(a) * r, 0, -Math.sin(a) * r); };
  for (let i = 0; i < STROKES; i++) for (let k = 0; k < SLICES; k++) { at(i, k, -1); at(i, k, 1); at(i, k + 1, 1); at(i, k, -1); at(i, k + 1, 1); at(i, k + 1, -1); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
}

function live(_game: Game): Scene {
  const group = new THREE.Group(), made = new Map<ItemId, THREE.BufferGeometry>();
  // First only how near it is, so that you don't see its own back through its front.
  const near = new THREE.MeshBasicMaterial({ colorWrite: false }), paint = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthFunc: THREE.LessEqualDepth });
  const none = new THREE.BufferGeometry(), first = new THREE.Mesh(none, near), ghost = new THREE.Mesh(none, paint), veiled = inkGhost(COLORS.golds[2], {}), behind = new THREE.Mesh(none, veiled);
  const mark = new THREE.MeshBasicMaterial({ transparent: true, ...ON_GROUND }), ring = new THREE.Mesh(brushed(), mark);
  const plan = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, forceSinglePass: true, ...ON_GROUND }), later = new THREE.Mesh(laterGround(), plan); later.renderOrder = 1.9; later.visible = false; group.add(later);
  behind.renderOrder = 2; first.renderOrder = 3; ghost.renderOrder = 3.1; ring.renderOrder = 1.9;
  group.add(ring, behind, first, ghost); group.visible = false;
  const refused = new THREE.Color(COLORS.refused), white = new THREE.Color(0xffffff), gold = new THREE.Color(COLORS.golds[2]), light = new THREE.Color(COLORS.golds[3]);
  let shown: ItemId | null = null, red = 0, tight = 0;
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
      // It turns slowly while the thing may stand there, and stops where it may not.
      ring.rotation.y += elapsed * 0.0004 * (1 - red);
      paint.color.lerpColors(white, refused, red); paint.opacity = 0.76 - red * 0.21 + beat * 0.08;
      mark.color.lerpColors(light, refused, red); mark.opacity = 0.85;
      // Where a full kitchen will need room, red while something is in its way. The fire may still go there.
      later.visible = at.grows !== undefined;
      if (later.visible) { tight += ((at.grows ? 0 : 1) - tight) * (1 - Math.exp(-elapsed / TURNS_RED)); plan.color.lerpColors(light, refused, tight); plan.opacity = 0.8; }
      (veiled.uniforms.uColor!.value as THREE.Color).lerpColors(gold, refused, red);
    },
  };
}

export const placing = { live } satisfies FeatureView;
