// Makes shapes beside the game: crops, hiding places, old puzzles, the forest's trees, the Hollow's vines, the old ruin, all weapons, outfits, and what can show of large shapes. One takes up to a third of a second on an older computer, and the picture stood still for that long whenever a crop reached a stage that nobody had seen yet, or somebody came near a puzzle.
import * as THREE from 'three';
import type { CropId } from '../../rules/crops';
import type { ItemId } from '../../rules/items';
import { finished } from './ahead';
import type { OutfitId } from '../../rules/features/outfits';
import type { Garden } from '../../rules/features/puzzle-board';
import { CROP_STAGES } from './crops';
import { hideaway } from './features/hideaway-draw';
import { oldGarden } from './features/old-garden';
import { fromAbove, type Trees } from './forest/grown';
import { Masks, type Stamped } from './forest/hidden';
import { growShapes, type Shape } from './forest/shapes';
import { growVine, type Vine } from './forest/hollow-things';
import { handOver } from './handed';
import { rooted } from './heap';
import { heldShape } from './held-shapes';
import type { Made } from './later';
import { DESIGNS } from './outfits/designs';
import { shading } from './outfits/shade';
import { LIGHT } from './palette';
import { buildRuin } from './ruin/ruin';
import { coarse, seenFrom } from './sides';

/** What `sides.ts` needs of a shape. */
export interface Bare { at: Float32Array; out?: Float32Array; pale?: Float32Array; index: Uint16Array | Uint32Array | null }
export type Wanted = { crop: CropId; stage: number; /** It grows in the wild, without a heap of earth. */ wild?: boolean } | { hideaway: string } | { garden: Garden } | { vine: Vine } | { /** All shapes of the forest. */ trees: true } | { /** The second shape of one of them, see grown.ts. */ second: Shape; version: number; stamped: Stamped }
  | { ruin: true } | { weapon: ItemId } | { outfit: OutfitId } | { /** The triangles of a shape that show from there. */ seen: Bare; turns: number; from: readonly [number, number, number]; line: boolean } | { /** Its shadow. */ shade: Bare };

let grown: ReturnType<typeof growShapes> | null = null, masks: Masks | null = null;
function trees(): Trees {
  const { shapes, crowns } = grown = growShapes(new THREE.Vector3(...LIGHT.from).normalize(), fromAbove().negate());
  return { shapes, crowns, opens: Object.fromEntries(Object.entries(shapes).map(([name, list]) => [name, list.map(g => !!g.userData.seen)])) as Trees['opens'] };
}
const second = (shape: Shape, version: number, stamped: Stamped) => (grown!.shapes[shape][version]!.userData.seen as (masks: Masks) => THREE.BufferGeometry)(masks ??= new Masks(null, stamped));

function shapeOf({ at, out, pale, index }: Bare): THREE.BufferGeometry {
  const shape = new THREE.BufferGeometry();
  for (const [name, list] of [['position', at], ['aOut', out], ['aPale', pale]] as const) if (list) shape.setAttribute(name, new THREE.BufferAttribute(list, 3));
  return index ? shape.setIndex(new THREE.BufferAttribute(index, 1)) : shape;
}
function ruin() {
  const { carving, leaves, ...shapes } = finished(buildRuin()), { data, width, height } = carving.image as { data: Uint8Array; width: number; height: number };
  return { ...shapes, carving: { data, width, height }, leaves: [...leaves].map(([color, places]) => ({ color, places: new Float32Array(places.flatMap(m => m.elements)) })) };
}
const make = (wanted: Wanted): unknown => ('ruin' in wanted ? ruin() : 'weapon' in wanted ? heldShape(wanted.weapon) : 'outfit' in wanted ? finished(shading(DESIGNS[wanted.outfit]())) : 'seen' in wanted ? seenFrom(shapeOf(wanted.seen), wanted.turns, new THREE.Vector3(...wanted.from), wanted.line).index!.array : 'shade' in wanted ? coarse(shapeOf(wanted.shade)) : 'trees' in wanted ? trees() : 'vine' in wanted ? growVine(wanted.vine) : 'second' in wanted ? second(wanted.second, wanted.version, wanted.stamped) : 'hideaway' in wanted ? { solid: hideaway(wanted.hideaway) } : 'garden' in wanted ? oldGarden(wanted.garden) : wanted.wild ? rooted(CROP_STAGES[wanted.crop][wanted.stage]!) : CROP_STAGES[wanted.crop][wanted.stage]!());

addEventListener('message', ({ data: { id, wanted } }: MessageEvent<{ id: number; wanted: Wanted }>) => {
  try { handOver(make(wanted), made => ({ id, made }) satisfies Made); } catch { postMessage({ id } satisfies Made); }
});
