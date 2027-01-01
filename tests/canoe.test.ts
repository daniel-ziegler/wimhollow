// The canoe: nobody gets stuck on the river or loses the canoe, and nothing wild lives where it lands.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { FEATURES } from '../src/rules/features';
import { besideRiver } from '../src/rules/features/canoe';
import { slotsOf } from '../src/rules/features/bag';
import { densOf } from '../src/rules/features/combat';
import { DENS } from '../src/rules/features/dens';
import { ITEM_IDS, listItems, spacesIn, spacesUsed, stackOf, takesSpace, wearOf } from '../src/rules/items';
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
it('brings someone to free ground on the beach, where the canoe stays', () => {
  const { world, adventure, ada, canoe, use, run } = beside();
  expect(canoe()).toBeDefined(); expect(adventure.bag(ada).canoe ?? 0).toBe(0);
  use(); run(40_000);
  expect(ada.x).toBeLessThan(20); expect(world.land.isFree(ada.x, ada.z)).toBe(true);
  expect(adventure.thingsOf('canoe')).toHaveLength(1);
  const { id } = canoe()!;
  use(); adventure.receive(ada, { t: 'ask', feature: 'placing', ask: { remove: id } });
  expect(canoe()?.id).toBe(id); expect(adventure.bag(ada).canoe ?? 0).toBe(0);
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
  // Nobody can take one away, so the oldest makes room for the next.
  const last = others.at(-1)!, oldest = lie.reduce((a, b) => (a.id < b.id ? a : b));
  expect([ada, ...others].map(p => adventure.bag(p).canoe ?? 0)).toEqual(Array(BERTHS + 1).fill(0));
  adventure.give(last, { canoe: 1 }); rides(last); run(40_000);
  const now = adventure.thingsOf('canoe');
  expect(now).toHaveLength(BERTHS); expect(now.some(t => t.id === oldest.id)).toBe(false);
  expect(now.some(t => Math.hypot(t.x - oldest.x, t.z - oldest.z) < 0.1)).toBe(true);
});
it('goes along with someone who leaves in the middle of a ride, where nobody could reach it, and they are still sent to the river', () => {
  const { adventure, ada, canoe, use, run } = beside(), rode = () => adventure.recall('canoe:rode:ada');
  const { x, z } = ada, back = () => { expect([Math.round(ada.x), Math.round(ada.z)]).toEqual([Math.round(x), Math.round(z)]); expect(canoe()).toBeUndefined(); expect(adventure.bag(ada).canoe).toBe(1); expect(rode()).toBeUndefined(); };
  use(); run(6000); adventure.left(ada); back(); adventure.joined(ada);
  // The same after the world stopped without a goodbye, which a canoe remembers by itself.
  adventure.receive(ada, { t: 'useItem', item: 'canoe', x: ada.x, z: ada.z }); use(); const { state } = canoe()!; run(6000); adventure.left(ada); adventure.take(ada, { canoe: 1 });
  adventure.moveTo(ada, map.spawn.x, map.spawn.z); adventure.add('canoe', x, z, state); FEATURES.canoe.open!(adventure); adventure.joined(ada); back();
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
  // It always has room, so it never falls into the river.
  expect([all(), adventure.bag(ada).canoe]).toEqual([1, 1]);
});
it('always comes into a full bar, with one extra space in a full bag that is gone once the canoe lies on the river', () => {
  const { adventure, ada, canoe } = beside(), step = () => FEATURES.bag.step!(adventure), bar = () => slotsOf(adventure, ada).bar;
  const over = () => spacesUsed(adventure.bag(ada), bar()) - spacesIn(adventure.bag(ada)), stacks = () => listItems(adventure.bag(ada)).filter(([id]) => takesSpace(id) && id !== 'canoe').length;
  const kinds = ITEM_IDS.filter(id => takesSpace(id) && !wearOf(id) && id !== 'canoe');
  for (const id of kinds.slice(0, 23)) { adventure.give(ada, { [id]: stackOf(id) }); step(); }
  const full = { ...adventure.bag(ada) }, put = () => adventure.receive(ada, { t: 'useItem', item: 'canoe', x: canoe()?.x ?? ada.x, z: canoe()?.z ?? ada.z });
  expect([stacks(), over(), bar().includes(null)]).toEqual([23, 0, false]);
  // Taken off the river, with the last slot in hand: that one stays.
  const last = bar()[4]!;
  adventure.receive(ada, { t: 'ask', feature: 'bag', ask: { hand: last, at: 4 } });
  adventure.receive(ada, { t: 'ask', feature: 'placing', ask: { remove: canoe()!.id } }); step();
  expect(bar()[3]).toBe('canoe'); expect(bar()[4]).toBe(last);
  expect(adventure.bag(ada)).toEqual({ ...full, canoe: 1 }); expect(over()).toBe(1);
  // It is still so when they come back, and nothing more fits.
  adventure.left(ada); adventure.joined(ada);
  expect(over()).toBe(1);
  adventure.give(ada, { [kinds[23]!]: 1 }); step();
  expect(stacks()).toBe(23);
  // There is no slot below for it, so it stays in the bar, and still nothing more fits.
  adventure.receive(ada, { t: 'ask', feature: 'bag', ask: { slot: 3, item: null } }); step();
  expect(over()).toBe(1); expect(bar()[3]).toBe('canoe'); expect(bar()).not.toContain(null);
  adventure.give(ada, { [kinds[23]!]: 1 }); step();
  expect(stacks()).toBe(23);
  // Back into the bar, onto the river, and all is as before.
  adventure.take(ada, { canoe: 1 }); step(); adventure.give(ada, { canoe: 1 }); step();
  expect(over()).toBe(1);
  put(); step();
  expect(canoe()).toBeDefined(); expect(adventure.bag(ada)).toEqual(full); expect(over()).toBe(0); expect(bar()).not.toContain(null);
});
it('nothing wild lives by a beach', () => {
  const { adventure } = beside(), homes = densOf(adventure).all;
  expect(homes.length).toBeGreaterThan(20);
  for (const h of homes) for (const b of map.wild!.coast!.beaches) expect(Math.hypot(h.x - b.x, h.z - b.z)).toBeGreaterThanOrEqual(DENS.beach);
});
