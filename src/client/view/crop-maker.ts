// The shapes of growing crops and of hiding places, made by a worker while the game goes on (crop-worker.ts).
import * as THREE from 'three';
import type { CropId } from '../../rules/crops';
import { CROP_STAGES } from './crops';
import { hideaway } from './features/hideaway-draw';
import type { Made, Packed, Wanted } from './crop-worker';
import type { Shape } from './gem-plant';

const made = new Map<string, Shape>(), asked = new Set<string>(), keyOf = (wanted: Wanted) => ('hideaway' in wanted ? wanted.hideaway : `${wanted.crop}/${wanted.stage}`);
/** Undefined until something is asked for, and null where there can't be one, as on the page of `npm run try`. */
let worker: Worker | null | undefined;

function unpack({ parts, index }: Packed): THREE.BufferGeometry {
  const shape = new THREE.BufferGeometry();
  for (const [name, { list, size }] of Object.entries(parts)) shape.setAttribute(name, new THREE.BufferAttribute(list, size));
  if (index) shape.setIndex(new THREE.BufferAttribute(index, 1));
  return shape;
}
function begin(): Worker | null {
  if (__TRY__) return null;
  try {
    const one = new Worker(new URL('./crop-worker.ts', import.meta.url), { type: 'module' });
    one.onmessage = ({ data }: MessageEvent<Made>) => { made.set(keyOf(data), { solid: unpack(data.solid), ...(data.glow && { glow: unpack(data.glow) }) }); };
    // Without it, each is made when it is drawn, as on the page for trying.
    one.onerror = () => { one.terminate(); worker = null; };
    return one;
  } catch { return null; }
}
/** Has it made ahead, if it isn't yet. */
export function wantCrop(crop: CropId, stage: number) {
  if (CROP_STAGES[crop][stage]) want({ crop, stage });
}
function want(wanted: Wanted) {
  const key = keyOf(wanted);
  if (made.has(key) || asked.has(key)) return;
  worker ??= worker === undefined ? begin() : null;
  if (worker) { asked.add(key); worker.postMessage(wanted); }
}
/** Has a hiding place made, and says whether it is there. Null if there is no worker. */
export function wantHideaway(word: string): boolean | null {
  want({ hideaway: word });
  return made.has(word) || (worker ? false : null);
}
export const hideawayShape = (word: string) => made.get(word)?.solid ?? hideaway(word);
/** Its shape, or null while the worker still makes it. now: make it right here if it isn't there, for what has to be in the very next picture. */
export function cropShape(crop: CropId, stage: number, now: boolean): Shape | null {
  const key = keyOf({ crop, stage });
  if (!now && !made.has(key)) { wantCrop(crop, stage); if (worker) return null; }
  let shape = made.get(key);
  if (!shape) made.set(key, shape = CROP_STAGES[crop][stage]!());
  return shape;
}
