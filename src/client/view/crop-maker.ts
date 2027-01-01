// The shapes of growing crops, hiding places, old puzzles, the forest's trees and the Hollow's vines, made by a worker while the game goes on (crop-worker.ts).
import * as THREE from 'three';
import type { CropId } from '../../rules/crops';
import { CROP_STAGES } from './crops';
import { hideaway } from './features/hideaway-draw';
import type { Garden } from '../../rules/features/puzzle-board';
import type { OldGarden } from './features/old-garden';
import type { Made, Packed, Wanted } from './crop-worker';
import type { Shape } from './gem-plant';
import { bring, expect, type Trees } from './forest/grown';
import type { Part, Vine } from './forest/hollow-things';
import { rooted } from './heap';

const made = new Map<string, Shape>(), asked = new Set<string>(), keyOf = (wanted: Wanted) => ('trees' in wanted ? 'trees' : 'vine' in wanted ? `vine ${wanted.vine[0].x} ${wanted.vine[0].z} ${wanted.vine[3]}` : 'second' in wanted ? `second ${wanted.second} ${wanted.version}` : 'hideaway' in wanted ? wanted.hideaway : 'garden' in wanted ? `garden ${wanted.garden.id}` : `${wanted.crop}/${wanted.stage}${wanted.wild ? '/wild' : ''}`);
/** Who waits for something that is made only for them. */
const waiting = new Map<string, (made: unknown) => void>();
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
      if ('garden' in wanted || 'trees' in wanted || 'vine' in wanted || 'second' in wanted) { asked.delete(key); const done = waiting.get(key); waiting.delete(key); done?.(shapes); } else made.set(key, shapes as Shape);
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
  once({ garden }, done);
}
function once<T>(wanted: Wanted, done: (made: T | null) => void) {
  waiting.set(keyOf(wanted), made => done(made as T | null)); want(wanted);
  if (!worker) { waiting.delete(keyOf(wanted)); done(null); }
}
/** Has one of the Hollow's great vines made. done: gets its parts, or null if there is no worker. */
export const wantVine = (vine: Vine, done: (parts: Part[] | null) => void) => once({ vine }, done);
/** Has the forest's shapes made while the page loads, which then lie ready in grown.ts. Resolves when they do, or when there is no worker. */
export const growTrees = () => new Promise<void>(go => { expect(true); once<Trees>({ trees: true }, trees => {
  expect(false);
  if (trees) bring(trees, (second, version, stamped) => new Promise(done => once({ second, version, stamped }, done)));
  go();
}); });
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
