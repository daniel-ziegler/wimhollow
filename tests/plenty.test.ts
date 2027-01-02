// How gathering and farming share the plants (rules/plenty.ts): nothing that people pick may be lost to a world for good, and no plant comes back where it was picked.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { CROPS, type CropId } from '../src/rules/crops';
import '../src/rules/features';
import { notePulling } from '../src/rules/pulling';
import { placeOf } from '../src/rules/features/area-mix';
import { cook } from '../src/rules/features/cook';
import { beginWith } from '../src/rules/features/skills';
import { gathering } from '../src/rules/features/gathering';
import { wildCrops } from '../src/rules/features/wild-crops';
import { LANDS, WORLDS } from '../src/rules/lands';
import { far } from '../src/rules/numbers';
import { GLOWCAPS } from '../src/rules/plenty';
import type { Thing } from '../src/rules/things';
import { World } from '../src/rules/world';

const map = LANDS[WORLDS.divided](), HOUR = 3600_000;
function start() {
  let now = 1e12, seed = 1;
  const skip = () => {}, world = new World(map), random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, false, true, false);
  notePulling(adventure, false); // Plants come out at once here. tests/pulling.test.ts is about pulling them.
  adventure.remember('cook:any', true); adventure.remember('guide:step', 'done');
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
    beginWith(adventure, ada, 'gathering', 0); // Higher levels bring more.
    adventure.take(ada, adventure.bag(ada)); adventure.moveTo(ada, t.x + 0.5, t.z); adventure.receive(ada, { t: 'use', id: t.id });
    const { seed, fruit } = CROPS[crops[i]!], bag = adventure.bag(ada);
    expect(bag[seed]).toBeGreaterThanOrEqual(1); expect(bag[fruit] ?? 0).toBe([0, 3, 3, 3, 1][i]);
  }
  adventure.moveTo(ada, map.spawn.x, map.spawn.z);
  w.step(60);
  for (const { is, before } of kinds) expect([...adventure.things.values()].filter(is)).toHaveLength(before.length - 1);
  w.wait(36 * HOUR); w.step(240);
  for (const { t, is, before } of kinds) {
    const fresh = [...adventure.things.values()].filter(o => is(o) && !before.includes(o.id));
    expect([t.state.item ?? t.kind, fresh.length]).toEqual([t.state.item ?? t.kind, 1]);
    expect(far(fresh[0]!, t)).toBeGreaterThan(5); if (t.kind !== 'wild_cloudberry' && t.state.item !== 'edelweiss') expect(placeOf(map ? adventure.land : adventure.land, fresh[0]!)).toBe(placeOf(adventure.land, t));
  }
}, 60_000);

it('gives a world from before its glowcaps in groups and what was picked for good, once, and takes nothing from anybody', () => {
  const w = start(), { adventure, ada } = w, want = Object.values(GLOWCAPS).reduce((sum, g) => sum + g.groups.reduce((a: number, b) => a + b, 0) + ('beside' in g ? g.beside : 0), 0);
  expect(w.caps()).toHaveLength(want);
  const count = (is: (t: Thing) => boolean) => [...adventure.things.values()].filter(is).length, flower = (t: Thing) => t.state.item === 'edelweiss', flowers = count(flower), beets = count(t => t.kind === 'wild_heartbeet');
  // How it was: glowcaps here and there, and nearly all else picked.
  for (const t of w.caps().slice(3)) adventure.remove(t);
  for (const t of [...adventure.things.values()]) if (flower(t) || t.kind === 'wild_heartbeet') adventure.remove(t);
  adventure.remember('sprouts:glowcaps', null); adventure.remember('farming:wild:patches', 3);
  const planter = adventure.add('planter', Math.floor(ada.x) + 2.5, Math.floor(ada.z) + 0.5, { cover: 1, crop: 'glowcap', stage: 2, until: 2e12 });
  adventure.give(ada, { glowcap: 7, glowcap_seed: 2 });
  const bag = { ...adventure.bag(ada) }, again = () => { gathering.open!(adventure); wildCrops.open!(adventure); w.step(900); };
  again();
  expect([w.caps().length, count(flower), count(t => t.kind === 'wild_heartbeet')]).toEqual([want, flowers, beets]);
  expect(adventure.bag(ada)).toEqual(bag); expect(adventure.things.get(planter.id)!.state).toMatchObject({ crop: 'glowcap', stage: 2 });
  // What is picked from now on isn't laid anew by the next start.
  adventure.remove(w.caps()[0]!); again();
  expect(w.caps()).toHaveLength(want - 1);
  // The cook gives everyone the two seeds that no wild plant close by has, also whoever knew it before.
  adventure.remember(`cook:${adventure.key(ada)}`, 'done'); cook.joined!(adventure, ada); cook.joined!(adventure, ada);
  expect(adventure.bag(ada)).toMatchObject({ heartbeet_seed: 1, bilberry_seed: 1 });
}, 90_000);
