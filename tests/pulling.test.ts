// What grows is pulled out of the ground: only one person gets it, only once, and whoever lets go loses nothing.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import '../src/rules/features';
import { setPulling } from '../src/rules/features/pulling';
import { LANDS, WORLDS } from '../src/rules/lands';
import { PULL } from '../src/rules/pulling';
import { World } from '../src/rules/world';

function start(on = true) {
  const map = LANDS[WORLDS.gear](), skip = () => {}, world = new World(map), said: string[] = [];
  let now = 1e12;
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: skip, tell: m => { if (m.t === 'say') said.push(m.text); }, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, false, true, true);
  for (const thing of [...adventure.things.values()]) adventure.remove(thing);
  if (on) setPulling(adventure, true);
  const at = adventure.land.nearestFree(map.spawn.x, map.spawn.z);
  const join = (name: string, off = 0.5) => { const player = world.join(name, 0); adventure.joined(player); adventure.moveTo(player, at.x + off, at.z); adventure.take(player, adventure.bag(player)); return player; };
  return { adventure, said, at, join, wait(ms: number) { for (let t = 0; t < ms; t += 50) { now += 50; adventure.step(); } } };
}
const most = PULL.takes - 200;

it('gives a plant to whoever pulled it first, once, and tells the other', () => {
  const { adventure, said, at, join, wait } = start(), ann = join('Ann'), bo = join('Bo', -0.5), cap = adventure.add('pickup', at.x, at.z, { item: 'glowcap' });
  adventure.receive(ann, { t: 'use', id: cap.id });
  wait(300);
  adventure.receive(bo, { t: 'use', id: cap.id }); adventure.receive(ann, { t: 'use', id: cap.id });
  expect(said.at(-1)).toContain('Ann');
  wait(most - 300);
  expect(adventure.bag(ann).glowcap).toBeUndefined();
  wait(5000);
  expect([adventure.bag(ann).glowcap, adventure.bag(bo).glowcap]).toEqual([1, undefined]);
});

it('leaves the plant where it was for whoever stops, walks off or leaves', () => {
  const { adventure, at, join, wait } = start(), ann = join('Ann'), plant = adventure.add('wild_dewberry', at.x, at.z);
  const begin = () => { adventure.moveTo(ann, at.x + 0.5, at.z); adventure.receive(ann, { t: 'use', id: plant.id }); wait(most); };
  begin(); adventure.receive(ann, { t: 'ask', feature: 'pulling', ask: { stop: true } }); wait(3000);
  begin(); adventure.moveTo(ann, at.x + 0.9, at.z); wait(3000);
  begin(); adventure.left(ann); wait(3000);
  expect(adventure.things.has(plant.id)).toBe(true);
  expect(adventure.bag(ann)).toEqual({});
  begin(); wait(500);
  expect(adventure.things.has(plant.id)).toBe(false);
  expect(adventure.bag(ann).dewberry).toBeGreaterThan(0);
});

it('takes twigs at once, and everything where nothing is pulled', () => {
  const { adventure, at, join } = start(false), ann = join('Ann');
  adventure.receive(ann, { t: 'use', id: adventure.add('pickup', at.x, at.z, { item: 'branch' }).id });
  expect(adventure.bag(ann).branch).toBe(1);
  const cap = adventure.add('pickup', at.x, at.z, { item: 'glowcap' });
  adventure.receive(ann, { t: 'use', id: cap.id });
  expect(adventure.bag(ann).glowcap).toBeUndefined();
  setPulling(adventure, false);
  adventure.receive(ann, { t: 'use', id: adventure.add('pickup', at.x, at.z, { item: 'glowcap' }).id });
  expect(adventure.bag(ann).glowcap).toBe(1);
});
