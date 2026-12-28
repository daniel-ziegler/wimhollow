// The kitchen on trial (rules/buffs.ts): nothing that goes in the pot is lost or made twice, buffs reach the fight, there is one of each kind, and everything is as before while it is off.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { KITCHEN } from '../src/rules/buffs';
import { STEP_MS } from '../src/rules/config';
import { COOK_MS } from '../src/rules/dishes';
import { buildOf } from '../src/rules/features/build';
import { healthOf, hurtPlayer, spawnFoe } from '../src/rules/features/combat';
import { kitchenOf, writeKitchen, writeSkill } from '../src/rules/features/cooking';
import { wearAtOnce } from '../src/rules/features/quick-gear';
import type { ItemId, Items } from '../src/rules/items';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import type { ClientMessage } from '../src/rules/protocol';
import { World } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN: WorldMap = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] }, { x: X, z: Z } = OPEN.spawn;
function kitchen(bag: Items, luck = 0) {
  let now = 1e12;
  const world = new World(OPEN), skip = () => {}, adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => luck, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, true, true);
  const ada = world.join('Ada', 0, { x: X, z: Z, facing: 0 });
  adventure.joined(ada); adventure.give(ada, bag);
  const fire = adventure.add('cooking_fire', X + 1, Z), run = (ms: number, each = skip) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; each(); world.step(STEP_MS); adventure.step(); } };
  const ask = (feature: 'cooking' | 'food', what: Record<string, unknown>) => adventure.receive(ada, { t: 'ask', feature, ask: what } as Extract<ClientMessage, { t: 'ask' }>);
  return { adventure, ada, run, ask, cook: (mix: ItemId[], spices: ItemId[] = []) => { ask('cooking', { fire: fire.id, mix, spices }); run(COOK_MS + 200); }, has: (item: ItemId) => adventure.bag(ada)[item] ?? 0 };
}
beforeEach(() => { KITCHEN.on = true; });
afterEach(() => { KITCHEN.on = false; });

it('takes spices only where the station has room, gives everything back from a mix that is none, and doubles with the Silver Pot', () => {
  const k = kitchen({ moonmorel: 8, moon_truffle: 1, glowcap: 1, dewberry: 1, bell_petal: 3 });
  k.cook(['moonmorel', 'moonmorel', 'moonmorel'], ['bell_petal']);
  expect([k.has('morel_skewers'), k.has('moonmorel'), k.has('bell_petal')]).toEqual([1, 5, 3]);
  writeKitchen(k.adventure, { station: 1, tools: 0 });
  k.cook(['moonmorel', 'glowcap', 'dewberry'], ['bell_petal']);
  expect([k.has('moonmorel'), k.has('glowcap'), k.has('dewberry'), k.has('bell_petal')]).toEqual([5, 1, 1, 3]);
  writeKitchen(k.adventure, { station: 1, tools: 2 });
  k.cook(['moonmorel', 'moon_truffle', 'moonmorel'], ['bell_petal', 'bell_petal']);
  expect([k.has('morel_skewers'), k.has('moon_truffle'), k.has('bell_petal')]).toEqual([3, 0, 2]);
  k.ask('cooking', { fire: 1e9, improve: 'station' });
  expect(kitchenOf(k.adventure).station).toBe(1);
});

it('brings each kind of buff to the fight, one of each, and lets go of them in time', () => {
  const k = kitchen({ morel_skewers: 1, three_berry_pie: 2, dewberry_compote: 1, stuffed_squash: 1, roasted_squash: 1, thorn_sword: 1, leather_boots: 1 }), { ada, adventure } = k;
  wearAtOnce(adventure, ada, 'thorn_sword'); wearAtOnce(adventure, ada, 'leather_boots'); k.run(200);
  const sword = () => buildOf(adventure, ada).slots.weapon!, before = { ...sword() }, most = healthOf(adventure, ada).most;
  k.ask('food', { eat: 'morel_skewers' });
  expect(sword().stronger).toBeCloseTo(before.stronger * 1.1);
  k.ask('food', { eat: 'three_berry_pie' });
  expect([sword().stronger, sword().quicker]).toEqual([before.stronger, expect.closeTo(before.quicker * 1.1)]);
  // The same again would be a waste, so it stays in the bag.
  k.ask('food', { eat: 'three_berry_pie' });
  expect(k.has('three_berry_pie')).toBe(1);
  k.ask('food', { eat: 'dewberry_compote' }); k.ask('food', { eat: 'roasted_squash' }); k.run(200);
  expect([ada.boots?.pace, healthOf(adventure, ada).most]).toEqual([1.1, most + 20]);
  k.ask('food', { eat: 'stuffed_squash' }); k.run(60_000);
  const { health } = healthOf(adventure, ada);
  hurtPlayer(adventure, ada, 20, 0, 0);
  k.run(100);
  expect([healthOf(adventure, ada).most, health - healthOf(adventure, ada).health]).toEqual([most, 18]);
  k.run(5 * 60_000);
  expect([sword().quicker, ada.boots?.pace, buildOf(adventure, ada).tough]).toEqual([before.quicker, undefined, undefined]);
});

it('heals in a fight with a broth, and a spice beyond your level can go wrong', () => {
  const k = kitchen({ glowcap: 6, edelweiss: 1, thorn_sword: 1 }, 0.99), { ada, adventure } = k;
  writeKitchen(adventure, { station: 1, tools: 0 }); writeSkill(adventure, ada, 0);
  k.cook(['glowcap', 'glowcap', 'glowcap'], ['edelweiss']);
  expect([k.has('glowcap_broth'), k.has('edelweiss')]).toEqual([1, 0]);
  const imp = spawnFoe(adventure, 'cub', X + 3, Z)!, after = () => { imp.hp = 1000; imp.target = ada.id; imp.state = 'hurt'; };
  k.ask('food', { eat: 'glowcap_broth' });
  k.run(30_000, after);
  (healthOf(adventure, ada) as { health: number }).health = 40;
  k.run(60_000, after);
  expect(healthOf(adventure, ada).health).toBe(60);
  // Half as long as usual: 2.5 minutes, of which 1.5 are over.
  k.run(65_000, after);
  const { health } = healthOf(adventure, ada);
  k.run(30_000, after);
  expect(healthOf(adventure, ada).health).toBe(health);
});

it('leaves food as it was while it is off', () => {
  KITCHEN.on = false;
  const k = kitchen({ moonmorel: 6, moon_truffle: 3, bell_petal: 1, thorn_sword: 1 });
  wearAtOnce(k.adventure, k.ada, 'thorn_sword');
  k.cook(['moon_truffle', 'moon_truffle', 'moon_truffle']); k.cook(['moonmorel', 'moonmorel', 'moonmorel'], ['bell_petal']);
  expect([k.has('morel_skewers'), k.has('moon_truffle'), k.has('bell_petal')]).toEqual([1, 3, 1]);
  const was = buildOf(k.adventure, k.ada).slots.weapon!.stronger;
  k.ask('food', { eat: 'morel_skewers' });
  expect(buildOf(k.adventure, k.ada).slots.weapon!.stronger).toBe(was);
});
