// The shapes of growing crops, hiding places and old puzzles, made by a worker while the game goes on (crop-worker.ts).
import * as THREE from 'three';
import type { CropId } from '../../rules/crops';
import { CROP_STAGES } from './crops';
import { hideaway } from './features/hideaway-draw';
import type { Garden } from '../../rules/features/puzzle-board';
import type { OldGarden } from './features/old-garden';
import type { Made, Packed, Wanted } from './crop-worker';
import type { Shape } from './gem-plant';
import { rooted } from './heap';

const made = new Map<string, Shape>(), asked = new Set<string>(), keyOf = (wanted: Wanted) => ('hideaway' in wanted ? wanted.hideaway : 'garden' in wanted ? `garden ${wanted.garden.id}` : `${wanted.crop}/${wanted.stage}${wanted.wild ? '/wild' : ''}`);
/** Who waits for the shapes of an old puzzle. */
const waiting = new Map<string, (made: OldGarden | null) => void>();
/** Undefined until something is asked for, and null where there can't be one, as on the page of `npm run try`. */
let worker: Worker | null | undefined;

function unpack(it: unknown): unknown {
  if (Array.isArray(it)) return it.map(unpack);
  if (!it || typeof it !== 'object') return it;
  if (!('packed' in it)) return Object.fromEntries(Object.entries(it).map(([name, part]) => [name, unpack(part)]));
  const { parts, index } = it as Packed, shape = new THREE.BufferGeometry();
  for (const [name, { list, size }] of Object.entries(parts)) shape.setAttribute(name, new THREE.BufferAttribute(list, size));
  if (index) shape.setIndex(new THREE.BufferAttribute(index, 1));
  return shape;
}
function begin(): Worker | null {
  if (__TRY__) return null;
  try {
    const one = new Worker(new URL('./crop-worker.ts', import.meta.url), { type: 'module' });
    one.onmessage = ({ data: { wanted, made: packed } }: MessageEvent<Made>) => {
      const key = keyOf(wanted), shapes = unpack(packed);
      if ('garden' in wanted) { asked.delete(key); const done = waiting.get(key); waiting.delete(key); done?.(shapes as OldGarden); } else made.set(key, shapes as Shape);
    };
    // Without it, each is made when it is drawn, as on the page for trying.
    one.onerror = () => { one.terminate(); worker = null; for (const done of waiting.values()) done(null); waiting.clear(); };
    return one;
  } catch { return null; }
}
/** Has it made ahead, if it isn't yet. */
export function wantCrop(crop: CropId, stage: number, wild = false) {
  if (CROP_STAGES[crop][stage]) want({ crop, stage, wild });
}
function want(wanted: Wanted) {
  const key = keyOf(wanted);
  if (made.has(key) || asked.has(key)) return;
  worker ??= worker === undefined ? begin() : null;
  if (worker) { asked.add(key); worker.postMessage(wanted); }
}
/** Has the shapes of an old puzzle made. done: gets them, or null if there is no worker. */
export function wantGarden(garden: Garden, done: (made: OldGarden | null) => void) {
  const wanted: Wanted = { garden };
  waiting.set(keyOf(wanted), done); want(wanted);
  if (!worker) { waiting.delete(keyOf(wanted)); done(null); }
}
/** Has a hiding place made, and says whether it is there. Null if there is no worker. */
export function wantHideaway(word: string): boolean | null {
  want({ hideaway: word });
  return made.has(word) || (worker ? false : null);
}
export const hideawayShape = (word: string) => made.get(word)?.solid ?? hideaway(word);
/** Its shape, or null while the worker still makes it. now: make it right here if it isn't there, for what has to be in the very next picture. */
export function cropShape(crop: CropId, stage: number, now: boolean, wild = false): Shape | null {
  const key = keyOf({ crop, stage, wild });
  if (!now && !made.has(key)) { wantCrop(crop, stage, wild); if (worker) return null; }
  let shape = made.get(key);
  if (!shape) made.set(key, shape = wild ? rooted(CROP_STAGES[crop][stage]!) : CROP_STAGES[crop][stage]!());
  return shape;
}
