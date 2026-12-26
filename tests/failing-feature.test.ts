// An error inside one feature: the others go on, and the world only starts again where that may help.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE, SaveError, type Host } from '../src/rules/adventure';
import { combat } from '../src/rules/features/combat';
import { FEATURES, type Feature } from '../src/rules/features';
import { valley } from '../src/rules/map';
import { World } from '../src/rules/world';

const broken = combat as Feature, { step, joined, use } = broken;
let now: number, steps: number, others: number, errors: string[], failing: boolean;
const watched = FEATURES.boots as Feature, stepOfWatched = watched.step;
beforeEach(() => {
  now = 1e12; steps = others = 0; errors = []; failing = true;
  broken.step = () => { steps++; if (failing) throw new Error('Oh no'); };
  // Comes after combat in the list.
  watched.step = () => { others++; };
});
afterEach(() => { broken.step = step; broken.joined = joined; broken.use = use; watched.step = stepOfWatched; });

const skip = () => {};
const open = (more: Partial<Host> = {}) => new Adventure(new World(valley()), NEW_ADVENTURE, {
  now: () => now, random: () => 0.5, tell: skip, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, failed: what => { errors.push(what); }, ...more,
}, false, true);
/** As often as the server does. */
function run(adventure: Adventure, seconds: number) { for (let i = 0; i < seconds * 20; i++) { now += 50; adventure.step(); } }

it('lets the failing one rest longer and longer, and the others go on', () => {
  const adventure = open();
  run(adventure, 60);
  expect(others).toBe(1200);
  // After 1, 2, 4, 8 and 16 seconds, and then no more.
  expect([steps, errors]).toEqual([6, Array(6).fill('combat: step')]);
});

it('goes on with it once it works again, and forgives errors that are rare', () => {
  const adventure = open();
  run(adventure, 2);
  failing = false;
  run(adventure, 10);
  expect(steps).toBeGreaterThan(100);
  for (let i = 0; i < 10; i++) { failing = true; run(adventure, 0.05); failing = false; run(adventure, 6 * 60); }
  const before = steps;
  run(adventure, 5);
  expect(steps).toBe(before + 100);
});

it('starts a world again that ran well for long, and not one that just started', () => {
  const adventure = open();
  failing = false; run(adventure, 11 * 60); failing = true;
  expect(() => run(adventure, 60)).toThrow('Oh no');
  expect(() => run(open(), 60)).not.toThrow();
});

it('stops nothing else where someone arrives', () => {
  let heard = 0;
  const bag = FEATURES.bag as Feature, before = bag.joined;
  broken.joined = () => { throw new Error('Oh no'); };
  bag.joined = () => { heard++; };
  const world = new World(valley()), adventure = open();
  try { adventure.joined(world.join('Ada', 0)); } finally { bag.joined = before; }
  expect([heard, errors]).toEqual([1, ['combat: joined']]);
});

it('never goes on after the save failed, nor where nobody listens for errors', () => {
  broken.step = () => { throw new SaveError('Full'); };
  expect(() => run(open(), 1)).toThrow('Full');
  broken.step = () => { throw new Error('Oh no'); };
  expect(() => run(open({ failed: undefined }), 1)).toThrow('Oh no');
});
