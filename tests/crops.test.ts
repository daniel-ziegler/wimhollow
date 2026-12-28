// The farm's crops: each grows and gives what it says, all of them grow somewhere in the wild, and mushrooms from the Hollow give spores.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { CROP_IDS, cropInfo, CROPS, PLANTER_SEEDS, RIPE, WILD_CROPS, WILD_KINDS } from '../src/rules/crops';
import { sow } from '../src/rules/features/farming';
import { wildCrops } from '../src/rules/features/wild-crops';
import { ITEMS } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { World } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN: WorldMap = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] }, { x: X, z: Z } = OPEN.spawn;

function start(map = OPEN) {
  let now = 1e12, roll = 7;
  const world = new World(map), skip = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => (roll = (roll * 16807) % 2147483647) / 2147483647, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, true, true);
  return { adventure, join() { const ada = world.join('Ada', 0, { x: X, z: Z, facing: 0 }); adventure.joined(ada); return ada; }, wait(ms: number) { now += ms; adventure.step(); } };
}

describe('crops', () => {
  it('have an item for their seed and their fruit, and each seed grows one crop', () => {
    for (const id of CROP_IDS) { expect(ITEMS[CROPS[id].seed]).toBeDefined(); expect(ITEMS[CROPS[id].fruit]).toBeDefined(); }
    expect(new Set(PLANTER_SEEDS).size).toBe(CROP_IDS.length - 1);
  });

  it('are ripe on time and give what they say, and some stay for the next harvest', () => {
    for (const id of CROP_IDS) {
      const { adventure, join, wait } = start(), ada = join(), { seed, fruit, grows, again, gives } = cropInfo(id), planter = adventure.add('planter', X + 1, Z);
      adventure.give(ada, { [seed]: 1 });
      expect(sow(adventure, ada, planter, seed)).toBe(true);
      const stage = () => Number(adventure.things.get(planter.id)!.state.stage);
      wait(grows * 0.98); expect([id, stage() < RIPE]).toEqual([id, true]);
      wait(grows * 0.04); expect([id, stage()]).toEqual([id, RIPE]);
      adventure.receive(ada, { t: 'use', id: planter.id });
      const got = adventure.bag(ada)[fruit] ?? 0;
      expect([id, got >= gives[0] && got <= gives[1]]).toEqual([id, true]);
      expect([id, adventure.things.get(planter.id)!.state.crop]).toEqual([id, again ? id : '']);
    }
  });

  it.each(['gear', 'wide'] as const)('all grow wild in the world %s, apart from each other, and a first find gives a seed', world => {
    const { adventure, join } = start(LANDS[WORLDS[world]]()), plants = WILD_KINDS.map(kind => adventure.thingsOf(kind)), all = plants.flat();
    expect(WILD_KINDS.filter((_, i) => plants[i]!.length < 3)).toEqual([]);
    expect(all.filter(a => all.some(b => b !== a && Math.hypot(a.x - b.x, a.z - b.z) < 1.1))).toEqual([]);
    const ada = join();
    for (const [i, kind] of WILD_KINDS.entries()) {
      const { x, z, id } = plants[i]![0]!, { seed, fruit } = CROPS[WILD_CROPS[kind]];
      adventure.moveTo(ada, x + 0.6, z); adventure.receive(ada, { t: 'use', id });
      expect([kind, adventure.bag(ada)[seed], adventure.bag(ada)[fruit]]).toEqual([kind, 1, 2]);
      adventure.take(ada, { [seed]: 1, [fruit]: 2 });
    }
  }, 90_000); // Laying out the wide world takes a while on a busy machine.

  it('that are new to a world people already play in come one kind after another, and only once', () => {
    const { adventure, wait } = start(LANDS[WORLDS.gear]()), late = ['wild_elderberry', 'wild_dusk_gourd'] as const, there = () => late.map(kind => adventure.thingsOf(kind).length);
    const before = there();
    for (const kind of late) { for (const { id } of [...adventure.thingsOf(kind)]) adventure.remove(adventure.things.get(id)!); adventure.remember(`farming:wild:${WILD_CROPS[kind]}`, false); }
    wildCrops.open!(adventure);
    expect(there()).toEqual([0, 0]);
    // Looking for their places is spread over many steps.
    for (let i = 0; i < 400 && !there()[0]; i++) wait(50);
    expect(there()).toEqual([before[0], 0]);
    for (let i = 0; i < 400; i++) wait(50);
    expect(there()).toEqual(before);
  });

  it('get their spores from the glowcaps and rose truffles that lie in the Hollow', () => {
    const { adventure, join } = start(), ada = join();
    for (const item of ['glowcap', 'rose_truffle'] as const) {
      const lying = adventure.add('pickup', X + 0.5, Z, { item });
      adventure.receive(ada, { t: 'use', id: lying.id });
      expect([adventure.bag(ada)[item], adventure.bag(ada)[`${item}_seed`]]).toEqual([1, 1]);
    }
  });
});
