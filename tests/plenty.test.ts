// The trial of gathering and farming (rules/plenty.ts): nothing that people pick may be lost to a world for good, and no plant comes back where it was picked.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { CROPS, type CropId } from '../src/rules/crops';
import '../src/rules/features';
import { placeOf } from '../src/rules/features/area-mix';
import { prepareGathering } from '../src/rules/features/gather-try';
import { setLearned } from '../src/rules/features/skills';
import { LANDS, WORLDS } from '../src/rules/lands';
import { far } from '../src/rules/numbers';
import { GLOWCAPS } from '../src/rules/plenty';
import { FROM } from '../src/rules/professions';
import { World } from '../src/rules/world';

const map = LANDS[WORLDS.divided](), HOUR = 3600_000;
function start() {
  let now = 1e12, seed = 1;
  const skip = () => {}, world = new World(map), random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, false, true, false);
  prepareGathering(adventure);
  const ada = world.join('Ada', 0); adventure.joined(ada);
  const caps = () => adventure.thingsOf('pickup').filter(t => t.state.item === 'glowcap');
  return { adventure, ada, caps, step: (many: number) => { for (let i = 0; i < many; i++) { now += 1000; adventure.step(); } }, wait: (ms: number) => { now += ms; } };
}

it('lets a new plant sprout elsewhere in the same area for each that was picked, and gives a seed', () => {
  const w = start(), { adventure, ada } = w;
  const wild = ['wild_heartbeet', 'wild_starberry', 'wild_cloudberry'] as const, all = [...wild.map(kind => [...adventure.thingsOf(kind)][0]!), w.caps().find(t => placeOf(adventure.land, t) === 'glow')!, adventure.thingsOf('pickup').find(t => t.state.item === 'edelweiss')!];
  const kinds = all.map(t => ({ t, is: (o: typeof t) => o.kind === t.kind && o.state.item === t.state.item, before: [...adventure.things.values()].filter(o => o.kind === t.kind && o.state.item === t.state.item).map(o => o.id) }));
  const crops: CropId[] = ['heartbeet', 'starberry', 'cloudberry', 'glowcap', 'edelweiss'];
  for (const [i, { t }] of kinds.entries()) {
    adventure.take(ada, adventure.bag(ada)); adventure.moveTo(ada, t.x + 0.5, t.z); adventure.receive(ada, { t: 'use', id: t.id });
    const { seed, fruit } = CROPS[crops[i]!], bag = adventure.bag(ada);
    expect(bag[seed]).toBeGreaterThanOrEqual(1); expect(bag[fruit] ?? 0).toBe([0, 3, 3, 2, 1][i]);
  }
  adventure.moveTo(ada, map.spawn.x, map.spawn.z);
  w.step(60);
  for (const { is, before } of kinds) expect([...adventure.things.values()].filter(is)).toHaveLength(before.length - 1);
  w.wait(3 * HOUR); w.step(240);
  for (const { t, is, before } of kinds) {
    const fresh = [...adventure.things.values()].filter(o => is(o) && !before.includes(o.id));
    expect([t.state.item ?? t.kind, fresh.length]).toEqual([t.state.item ?? t.kind, 1]);
    expect(far(fresh[0]!, t)).toBeGreaterThan(5); if (t.kind !== 'wild_cloudberry' && t.state.item !== 'edelweiss') expect(placeOf(map ? adventure.land : adventure.land, fresh[0]!)).toBe(placeOf(adventure.land, t));
  }
}, 60_000);

it('has the glowcaps in groups, and grows them slowly at home', () => {
  const w = start(), { adventure, ada } = w, want = Object.values(GLOWCAPS).reduce((sum, g) => sum + g.groups.reduce((a: number, b) => a + b, 0) + ('beside' in g ? g.beside : 0), 0);
  expect(w.caps()).toHaveLength(want);
  const at = adventure.land.nearestFree(map.spawn.x, map.spawn.z), planter = adventure.add('planter', Math.floor(at.x) + 0.5, Math.floor(at.z) + 0.5, { cover: 1 });
  const harvest = (level: number) => {
    setLearned(adventure, ada, 'farming', FROM.farming[level - 1]!); adventure.take(ada, adventure.bag(ada)); adventure.give(ada, { glowcap_seed: 1 }); adventure.moveTo(ada, planter.x + 0.9, planter.z);
    adventure.receive(ada, { t: 'useItem', item: 'glowcap_seed', x: planter.x, z: planter.z });
    w.wait(20 * 60_000); w.step(3); expect(Number(adventure.things.get(planter.id)!.state.stage)).toBeLessThan(3);
    w.wait(17 * 60_000); w.step(3); adventure.receive(ada, { t: 'use', id: planter.id }); return adventure.bag(ada).glowcap ?? 0;
  };
  const few = Array.from({ length: 20 }, () => harvest(1)).reduce((a, b) => a + b) / 20;
  expect(few).toBeGreaterThanOrEqual(2); expect(few).toBeLessThan(3);
}, 60_000);
