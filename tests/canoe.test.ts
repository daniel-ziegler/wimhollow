// The canoe: nobody gets stuck on the river or loses the canoe, and nothing wild lives where it lands.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { FEATURES } from '../src/rules/features';
import { besideRiver } from '../src/rules/features/canoe';
import { densOf } from '../src/rules/features/combat';
import { DENS } from '../src/rules/features/dens';
import { LANDS, WORLDS } from '../src/rules/lands';
import { BERTHS, laneAt, laneOf } from '../src/rules/ride';
import { World } from '../src/rules/world';

const map = LANDS[WORLDS.wide]();
function beside() {
  let now = 1e12, n = 7;
  const keep = () => {}, world = new World(map), adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep, tell: keep,
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false, true);
  const ada = world.join('Ada', 0, { ...besideRiver(map), facing: 0 }); adventure.joined(ada); adventure.give(ada, { canoe: 1 });
  const canoe = () => adventure.thingsOf('canoe')[0], use = () => adventure.receive(ada, { t: 'use', id: canoe()!.id });
  const run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; FEATURES.canoe.step!(adventure); } };
  adventure.receive(ada, { t: 'useItem', item: 'canoe', x: ada.x, z: ada.z });
  return { world, adventure, ada, canoe, use, run };
}

it('nothing is in the way of a canoe', () => {
  const river = map.wild!.river!, lane = laneOf(river)!, rocks = map.scenery.filter(s => s.kind === 'rock' && s.radius > 0);
  for (let at = river.ride!.from; at < lane.end - 14; at += 0.5) {
    const { x, z } = laneAt(lane, at);
    expect(map.wild!.shore(x, z), `${x} ${z}`).toBeLessThan(-0.6);
    for (const s of rocks) if (Math.abs(s.x - x) < 5) expect(Math.hypot(s.x - x, s.z - z) - s.radius, `${x} ${z}`).toBeGreaterThan(0.6);
  }
});
it('brings someone to free ground on the beach, with the canoe to take along', () => {
  const { world, adventure, ada, canoe, use, run } = beside();
  expect(canoe()).toBeDefined(); expect(adventure.bag(ada).canoe ?? 0).toBe(0);
  use(); run(40_000);
  expect(ada.x).toBeLessThan(20); expect(world.land.isFree(ada.x, ada.z)).toBe(true);
  expect(adventure.thingsOf('canoe')).toHaveLength(1);
  use(); expect(canoe()).toBeUndefined(); expect(adventure.bag(ada).canoe).toBe(1);
});
it('gives everyone a place of their own on the beach, also beside canoes that lie there and with more people than places', () => {
  const { world, adventure, ada, use, run } = beside(), river = besideRiver(map);
  use();
  const others = Array.from({ length: BERTHS }, (_, n) => { const p = world.join(`P${n}`, 0, { ...river, facing: 0 }); adventure.joined(p); adventure.give(p, { canoe: 1 }); return p; });
  const rides = (p: typeof ada) => { adventure.moveTo(p, river.x, river.z); adventure.receive(p, { t: 'useItem', item: 'canoe', x: river.x, z: river.z }); adventure.receive(p, { t: 'use', id: adventure.thingsOf('canoe').find(t => t.state.afloat && !t.state.ridden)!.id }); };
  for (const p of others) rides(p);
  run(60_000);
  const lie = adventure.thingsOf('canoe');
  expect(lie).toHaveLength(BERTHS);
  for (const a of lie) for (const b of lie) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.2);
  for (const p of [ada, ...others]) expect(world.land.isFree(p.x, p.z), `${p.x} ${p.z}`).toBe(true);
  // Nobody loses theirs, and a place that is free again is taken again.
  const last = others.at(-1)!, spot = lie[2]!;
  expect(adventure.bag(last).canoe).toBe(1);
  adventure.receive(others[1]!, { t: 'use', id: spot.id }); expect(adventure.bag(others[1]!).canoe).toBe(1);
  rides(last); run(40_000);
  expect(adventure.thingsOf('canoe').some(t => Math.hypot(t.x - spot.x, t.z - spot.z) < 0.1)).toBe(true);
});
it('goes along with someone who leaves in the middle of a ride, where nobody could reach it, and they are still sent to the river', () => {
  const { adventure, ada, canoe, use, run } = beside(), rode = () => adventure.recall('canoe:rode:ada');
  use(); run(6000); adventure.left(ada);
  expect(canoe()).toBeUndefined(); expect(adventure.bag(ada).canoe).toBe(1); expect(rode()).toBeUndefined();
  adventure.joined(ada); adventure.moveTo(ada, besideRiver(map).x, besideRiver(map).z);
  adventure.receive(ada, { t: 'useItem', item: 'canoe', x: ada.x, z: ada.z }); use(); run(40_000);
  expect(rode()).toBe(true);
});
it('is there once, however often someone leaves and comes back, also with a full bag or when the world stops in the middle of a ride', () => {
  const { adventure, ada, use, run } = beside(), all = () => (adventure.bag(ada).canoe ?? 0) + adventure.thingsOf('canoe').length + adventure.thingsOf('loot').filter(t => t.state.item === 'canoe').length;
  use(); run(3000); adventure.left(ada); adventure.left(ada); adventure.joined(ada); adventure.left(ada);
  expect(all()).toBe(1);
  // Every space is taken by the time they ride.
  adventure.joined(ada); adventure.moveTo(ada, besideRiver(map).x, besideRiver(map).z);
  adventure.receive(ada, { t: 'useItem', item: 'canoe', x: ada.x, z: ada.z });
  for (let i = 0; i < 30; i++) { adventure.give(ada, { stone: 500 }); FEATURES.bag.step!(adventure); }
  for (const pile of adventure.thingsOf('loot')) adventure.remove(pile);
  use(); run(6000); FEATURES.canoe.open!(adventure);
  expect(all()).toBe(1);
  adventure.left(ada);
  // It takes no space in the bag, so it never falls into the river.
  expect([all(), adventure.bag(ada).canoe]).toEqual([1, 1]);
});
it('nothing wild lives by a beach', () => {
  const { adventure } = beside(), homes = densOf(adventure).all;
  expect(homes.length).toBeGreaterThan(20);
  for (const h of homes) for (const b of map.wild!.coast!.beaches) expect(Math.hypot(h.x - b.x, h.z - b.z)).toBeGreaterThanOrEqual(DENS.beach);
});
