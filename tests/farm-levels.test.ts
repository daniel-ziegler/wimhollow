// The levels of farming: whose they count for, that nothing comes out of nothing, and that a ghost gardener keeps the garden going without losing anything.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { CROPS, cropOf, isRipe, isWet, PAILS, RIPE } from '../src/rules/crops';
import { sow } from '../src/rules/features/farming';
import { keepPicked, learnedOf, setLearned, showsAll, teach } from '../src/rules/features/skills';
import { contents } from '../src/rules/features/storage';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { FROM, HARVEST_TEACHES, KNACK, type KnackId } from '../src/rules/professions';
import { World } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN: WorldMap = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] }, { x: X, z: Z } = OPEN.spawn, { grows } = CROPS.heartbeet;
function start(random?: () => number) {
  let now = 1e12, roll = 7;
  const world = new World(OPEN), skip = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: random ?? (() => (roll = (roll * 16807) % 2147483647) / 2147483647), cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip, forget: skip } } as never, true, true);
  const join = (name: string, level = 1, picks: KnackId[] = []) => { const who = world.join(name, 0, { x: X, z: Z, facing: 0 }); adventure.joined(who); setLearned(adventure, who, 'farming', FROM.farming[level - 1]!); keepPicked(adventure, who, picks); return who; };
  const bed = (many = 1) => { let first = 0; return Array.from({ length: many }, (_, nth) => { const made = adventure.add('planter', X + 1, Z + nth, many > 1 ? { bed: first, long: many, nth, turn: 3 } : {}); if (many > 1 && !first) adventure.change(made, { bed: first = made.id }); return made; }); };
  return { adventure, world, join, bed, wait(ms: number) { now += ms; adventure.step(); }, state: (id: number) => adventure.things.get(id)! };
}

it('growing goes by who planted it, also while they are away, and a harvest by who harvests', () => {
  const { adventure, world, join, bed, wait, state } = start(() => 0.5), ada = join('Ada', 7, ['full_baskets', 'good_soil']), bo = join('Bo'), [one, two] = [bed()[0]!, adventure.add('planter', X - 1, Z)];
  adventure.give(ada, { heartbeet_seed: 1 }); adventure.give(bo, { heartbeet_seed: 1 });
  expect(sow(adventure, ada, one, 'heartbeet_seed') && sow(adventure, bo, two, 'heartbeet_seed')).toBe(true);
  world.leave(ada.id);
  wait(grows / 1.37 + 1000); expect([isRipe(state(one.id)), isRipe(state(two.id))]).toEqual([true, false]);
  const had = adventure.bag(bo).heartbeet ?? 0;
  adventure.receive(bo, { t: 'use', id: one.id });
  expect(adventure.bag(bo).heartbeet! - had).toBe(4); expect(learnedOf(adventure, bo, 'farming')).toBeGreaterThan(0);
  expect(state(one.id).state).toMatchObject({ crop: '', by: '', quick: 0, giant: 0 });
});

it('a ghost gardener waits, brings less into the chest and plants again, and teaches nothing', () => {
  const { adventure, join, bed, wait, state } = start(() => 0.99), ada = join('Ada', 10, ['ghost_gardener']), row = bed(3), points = learnedOf(adventure, ada, 'farming');
  adventure.give(ada, { heartbeet_seed: 3 });
  for (const one of row) sow(adventure, ada, one, 'heartbeet_seed');
  wait(grows); expect(row.every(one => isRipe(state(one.id)))).toBe(true);
  // Without a chest nearby it leaves everything.
  wait(KNACK.farm.waits + 2000); wait(2000); expect(row.every(one => isRipe(state(one.id)))).toBe(true);
  const chest = adventure.add('storage_chest', X + 3, Z);
  for (let i = 0; i < 6; i++) wait(1500);
  const inside = contents(state(chest.id));
  expect(row.every(one => cropOf(state(one.id)) === 'heartbeet' && !isRipe(state(one.id)))).toBe(true);
  expect(inside.heartbeet_seed ?? 0).toBe(0); expect(inside.heartbeet).toBeGreaterThan(9); expect(inside.heartbeet).toBeLessThan(18);
  expect(learnedOf(adventure, ada, 'farming')).toBe(points);
});

it('one pour with a Cloud in a pail reaches every dry planter, and the pail holds more', () => {
  const { adventure, join, state } = start(), ada = join('Ada', 7, ['cloud_pail']), all = [[1, 0], [-1, 1], [0, 4], [0, 9]].map(([x, z]) => adventure.add('planter', X + x!, Z + z!, { crop: 'heartbeet', stage: 0, until: 2e12, days: 0 }));
  adventure.give(ada, { pail: 1 });
  adventure.remember(`farming:water:${adventure.key(ada)}`, PAILS.pail);
  adventure.receive(ada, { t: 'ask', feature: 'farming', ask: { pour: all[0]!.id } });
  expect(all.map(one => isWet(state(one.id), adventure.now))).toEqual([true, true, true, false]);
  expect(adventure.recall(`farming:water:${adventure.key(ada)}`)).toBe(PAILS.pail - 1);
});

it('every 25th plant brings a Starlit Fruit, counted over all harvests, and gem plants don’t count and teach only a little', () => {
  const { adventure, join, bed } = start(() => 0.99), ada = join('Ada', 7, ['star_harvest']), [one] = bed();
  const harvest = (crop: string) => { adventure.change(one!, { crop, stage: RIPE, lit: 0 }); adventure.receive(ada, { t: 'use', id: one!.id }); };
  const points = learnedOf(adventure, ada, 'farming');
  for (let i = 0; i < 30; i++) harvest('gem');
  expect([adventure.bag(ada).starlit_fruit ?? 0, learnedOf(adventure, ada, 'farming')]).toEqual([0, points + 30 * HARVEST_TEACHES.gem]);
  for (let i = 0; i < 24; i++) harvest('bellsquash');
  expect(adventure.bag(ada).starlit_fruit ?? 0).toBe(0);
  harvest('bellsquash'); expect(adventure.bag(ada).starlit_fruit).toBe(1);
});

it('a Starlit Fruit makes a slow plant ripe at once, is used up only then, and never comes back out of that plant', () => {
  // Every chance comes up, so the plant would shine if it could.
  const { adventure, join, state } = start(() => 0), ada = join('Ada', 16, ['lucky_garden']), one = adventure.add('planter', X + 1, Z), use = () => adventure.receive(ada, { t: 'useItem', item: 'starlit_fruit', x: one.x, z: one.z } as never);
  adventure.give(ada, { starlit_fruit: 3, edelweiss_seed: 1 });
  use(); expect(adventure.bag(ada).starlit_fruit).toBe(3);
  adventure.change(one, { crop: 'edelweiss', stage: 0, until: 2e12, golden: 1 });
  use(); expect([adventure.bag(ada).starlit_fruit, isRipe(state(one.id)), state(one.id).state.lit]).toEqual([2, true, 0]);
  use(); expect(adventure.bag(ada).starlit_fruit).toBe(2);
  adventure.receive(ada, { t: 'use', id: one.id }); expect(adventure.bag(ada).starlit_fruit).toBe(2);
});

it('whoever had learned something before the professions came one by one sees all of them, and someone new finds them', () => {
  const { adventure, world } = start(), come = (name: string) => { const who = world.join(name, 0, { x: X, z: Z, facing: 0 }); return who; }, old = come('Old'), fresh = come('Fresh');
  adventure.remember(`skill:farming:${adventure.key(old)}`, { learned: 3, kinds: [] });
  for (let visits = 0; visits < 2; visits++) {
    expect([showsAll(adventure, old), showsAll(adventure, fresh)]).toEqual([true, false]);
    teach(adventure, fresh, 'gathering', 'birch', 1);
  }
});
