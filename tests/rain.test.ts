// Rainy days: how often they come, and that they water what grows in planters.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { CROPS, isWet, RIPE, WATER } from '../src/rules/crops';
import { ROUND_MS } from '../src/rules/daytime';
import { LANDS, WORLDS } from '../src/rules/lands';
import { isRainyDay, nextDay, rainAt } from '../src/rules/rain';
import type { ThingState } from '../src/rules/things';
import { World } from '../src/rules/world';

const NOON = 6 * 60_000;

it('one day in five is rainy, never two in a row, and never more than a week without', () => {
  const rainy = Array.from({ length: 5000 }, (_, i) => 50_000 + i).filter(isRainyDay), gaps = rainy.slice(1).map((day, i) => day - rainy[i]!);
  expect(rainy.length).toBe(1000);
  expect(Math.min(...gaps)).toBeGreaterThan(1); expect(Math.max(...gaps)).toBeLessThanOrEqual(8);
});

it('rains from dawn until night, and only on a rainy day', () => {
  const wet = nextDay(1e12, true, 0), dry = nextDay(1e12, false, 0);
  expect([rainAt(wet), rainAt(wet + NOON), rainAt(wet + ROUND_MS - 60_000), rainAt(dry + NOON)]).toEqual([0, 1, 0, 0]);
});

it('waters every planter once on a rainy day, also what is planted in the rain, and nothing on a dry one', () => {
  let now = nextDay(1e12, false, NOON);
  const world = new World(LANDS[WORLDS.gear]()), skip = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: Math.random, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, true, true);
  const plant = (x: number) => adventure.add('planter', x, 133, { turn: 0, crop: 'starberry', stage: 1, until: now + CROPS.starberry.grows / RIPE }).id, run = () => { for (let i = 0; i < 40; i++) { now += STEP_MS; adventure.step(); } };
  const of = (id: number) => adventure.things.get(id)!, first = plant(88), empty = adventure.add('planter', 90, 133, { turn: 0 }).id;
  run();
  expect([first, empty].map(id => isWet(of(id), now))).toEqual([false, false]);
  now = nextDay(now, true, NOON);
  adventure.change(of(first), { until: now + 1e6, stage: 1 });
  run();
  expect([first, empty].map(id => isWet(of(id), now))).toEqual([true, true]);
  expect(of(first).state.days).toBe(1); expect(Number(of(first).state.until)).toBeLessThan(now + 1e6 - 100_000);
  // A plot, a cover, a frame, a trinket and what grows only at night: rain reaches all of them.
  const states: ThingState[] = [{ cover: 1, crop: 'moonmorel' }, { crop: 'glowcap' }, { home: 'forest', arch: 1, left: 'moonlight', crop: 'dewberry' }, { cover: 1 }];
  const kinds = states.map((state, i) => adventure.add('planter', 80 + i, 130, { stage: 1, until: now + 1e6, ...state }).id);
  run();
  for (const id of kinds) expect(isWet(of(id), now), JSON.stringify(of(id).state)).toBe(true);
  const later = plant(92); run();
  expect(isWet(of(later), now)).toBe(true); expect(of(first).state.days).toBe(1);
  expect(Number(of(first).state.wet)).toBeGreaterThan(now + WATER.lasts - 60_000);
});
