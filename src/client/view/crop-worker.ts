// Makes the shapes of crops, hiding places and old puzzles beside the game. One takes up to a third of a second on an older computer, and the picture stood still for that long whenever a crop reached a stage that nobody had seen yet, or somebody came near a puzzle.
import * as THREE from 'three';
import type { CropId } from '../../rules/crops';
import type { Garden } from '../../rules/features/puzzle-board';
import { CROP_STAGES } from './crops';
import { hideaway } from './features/hideaway-draw';
import { oldGarden } from './features/old-garden';
import { rooted } from './heap';

/** A shape's lists of numbers, which can be handed over without copying them. */
export interface Packed { packed: true; parts: Record<string, { list: Float32Array; size: number }>; index: Uint16Array | Uint32Array | null }
export type Wanted = { crop: CropId; stage: number; /** It grows in the wild, without a heap of earth. */ wild?: boolean } | { hideaway: string } | { garden: Garden };
/** made: a shape, or lists and objects with shapes in them, all of them packed. */
export interface Made { wanted: Wanted; made: unknown }

const make = (wanted: Wanted): unknown => ('hideaway' in wanted ? { solid: hideaway(wanted.hideaway) } : 'garden' in wanted ? oldGarden(wanted.garden) : wanted.wild ? rooted(CROP_STAGES[wanted.crop][wanted.stage]!) : CROP_STAGES[wanted.crop][wanted.stage]!());

addEventListener('message', ({ data: wanted }: MessageEvent<Wanted>) => {
  const lists = new Set<ArrayBuffer>();
  // Some shapes are kept here and wanted again with the next puzzle, so their lists are copied and not given away.
  const list = <T extends Float32Array | Uint16Array | Uint32Array>(of: T) => { const own = of.slice() as T; lists.add(own.buffer as ArrayBuffer); return own; };
  const pack = (it: unknown): unknown => {
    if (it instanceof THREE.BufferGeometry) return { packed: true, parts: Object.fromEntries(Object.entries(it.attributes as THREE.NormalBufferAttributes).map(([name, a]) => [name, { list: list(a.array as Float32Array), size: a.itemSize }])), index: it.index && list(it.index.array as Uint16Array | Uint32Array) } satisfies Packed;
    if (Array.isArray(it)) return it.map(pack);
    return it && typeof it === 'object' ? Object.fromEntries(Object.entries(it).map(([name, part]) => [name, pack(part)])) : it;
  };
  const made: Made = { wanted, made: pack(make(wanted)) };
  postMessage(made, { transfer: [...lists] });
});
