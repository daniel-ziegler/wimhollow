// Makes the shapes of crops beside the game. One takes up to a third of a second on an older computer, and the picture stood still for that long whenever a crop reached a stage that nobody had seen yet.
import type * as THREE from 'three';
import type { CropId } from '../../rules/crops';
import { CROP_STAGES } from './crops';

/** A shape's lists of numbers, which can be handed over without copying them. */
export interface Packed { parts: Record<string, { list: Float32Array; size: number }>; index: Uint16Array | Uint32Array | null }
export interface Wanted { crop: CropId; stage: number }
export interface Made extends Wanted { solid: Packed; glow?: Packed }

const pack = (shape: THREE.BufferGeometry): Packed => ({
  parts: Object.fromEntries(Object.entries(shape.attributes).map(([name, a]) => [name, { list: a.array as Float32Array, size: a.itemSize }])),
  index: shape.index && shape.index.array as Uint16Array | Uint32Array,
});
const listsOf = ({ parts, index }: Packed) => [...Object.values(parts).map(p => p.list.buffer), ...(index ? [index.buffer] : [])] as ArrayBuffer[];

addEventListener('message', ({ data: { crop, stage } }: MessageEvent<Wanted>) => {
  const { solid, glow } = CROP_STAGES[crop][stage]!(), made: Made = { crop, stage, solid: pack(solid), ...(glow && { glow: pack(glow) }) };
  postMessage(made, { transfer: [...new Set([...listsOf(made.solid), ...(made.glow ? listsOf(made.glow) : [])])] });
});
