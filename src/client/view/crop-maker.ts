// The shapes of growing crops, hiding places, old puzzles, the forest's trees and the Hollow's vines, made by a worker while the game goes on (crop-worker.ts).
import type { CropId } from '../../rules/crops';
import { CROP_STAGES } from './crops';
import { hideaway } from './features/hideaway-draw';
import type { Garden } from '../../rules/features/puzzle-board';
import type { OldGarden } from './features/old-garden';
import type { Wanted } from './crop-worker';
import { isAlone, later } from './later';
import type { Shape } from './gem-plant';
import { bring, expect, type Trees } from './forest/grown';
import type { Part, Vine } from './forest/hollow-things';
import { rooted } from './heap';

type Kept = { crop: CropId; stage: number; wild: boolean } | { hideaway: string };
const made = new Map<string, Shape>(), asked = new Set<string>(), keyOf = (wanted: Kept) => ('hideaway' in wanted ? wanted.hideaway : `${wanted.crop}/${wanted.stage}${wanted.wild ? '/wild' : ''}`);
const grownHere = (crop: CropId, stage: number, wild: boolean): Shape => (wild ? rooted(CROP_STAGES[crop][stage]!) : CROP_STAGES[crop][stage]!());
/** Has it made ahead, if it isn't yet. */
export function wantCrop(crop: CropId, stage: number, wild = false) {
  if (CROP_STAGES[crop][stage]) want({ crop, stage, wild });
}
function want(wanted: Kept) {
  const key = keyOf(wanted);
  if (made.has(key) || asked.has(key)) return;
  asked.add(key);
  // Without a worker, each is made when it is drawn, as on the page for trying.
  later<Shape>(wanted, shape => { if (shape || !isAlone()) made.set(key, shape ?? ('hideaway' in wanted ? { solid: hideaway(wanted.hideaway) } : grownHere(wanted.crop, wanted.stage, wanted.wild))); });
}
/** Has the shapes of an old puzzle made. done: gets them, or null if there is no worker. */
export function wantGarden(garden: Garden, done: (made: OldGarden | null) => void) {
  once({ garden }, done);
}
const once = <T>(wanted: Wanted, done: (made: T | null) => void) => later<T>(wanted, made => done(made ?? null));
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
  return made.has(word) || (isAlone() ? null : false);
}
export const hideawayShape = (word: string) => made.get(word)?.solid ?? hideaway(word);
/** Its shape, or null while the worker still makes it. now: make it right here if it isn't there, for what has to be in the very next picture. */
export function cropShape(crop: CropId, stage: number, now: boolean, wild = false): Shape | null {
  const key = keyOf({ crop, stage, wild });
  if (!now && !made.has(key)) { wantCrop(crop, stage, wild); if (!isAlone()) return null; }
  let shape = made.get(key);
  if (!shape) made.set(key, shape = grownHere(crop, stage, wild));
  return shape;
}
