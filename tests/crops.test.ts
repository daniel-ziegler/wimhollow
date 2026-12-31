// The farm's crops: each grows and gives what it says, all of them grow somewhere in the wild, and mushrooms from the Hollow give spores.
import { eat } from '../src/rules/features/food';
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { CROP_IDS, cropInfo, CROPS, lovesShade, OPEN_NIGHT, PLANTER_SEEDS, RIPE, WILD, WILD_CROPS, WILD_KINDS, type WildKind } from '../src/rules/crops';
import { ROUND_MS } from '../src/rules/daytime';
import { BOUNTY } from '../src/rules/food';
import { sow, takeBack } from '../src/rules/features/farming';
import { keepPicked, setLearned } from '../src/rules/features/skills';
import { noteOf, wildCrops } from '../src/rules/features/wild-crops';
import { ITEMS, type ItemId, type Items } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { AT_HOME } from '../src/rules/planters';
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
      const { adventure, join, wait } = start(), ada = join(), { seed, fruit, again, gives, only } = cropInfo(id), grows = cropInfo(id).grows / (only ? 1 + AT_HOME : 1), planter = adventure.add('planter', X + 1, Z, { cover: lovesShade(id) ? 1 : 0, home: only ?? '' });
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

  it('are planted again by the Ghost gardener only with a seed out of the bag', () => {
    const id = CROP_IDS.find(one => one !== 'gem' && !cropInfo(one).again && !lovesShade(one) && !cropInfo(one).only)!, { seed, grows } = cropInfo(id);
    // Some crops give a seed back, so the same harvest without the ghost says how many there should be.
    const harvest = (ghost: boolean) => {
      const { adventure, join, wait } = start(), ada = join(), planter = adventure.add('planter', X + 1, Z, {})!;
      setLearned(adventure, ada, 'farming', 60); if (ghost) keepPicked(adventure, ada, ['ghost_gardener']);
      adventure.give(ada, { [seed]: 2 }); sow(adventure, ada, planter, seed);
      for (let i = 0; i < 4; i++) wait(grows);
      adventure.receive(ada, { t: 'use', id: planter.id });
      return { seeds: adventure.bag(ada)[seed] ?? 0, crop: adventure.things.get(planter.id)!.state.crop };
    }, plain = harvest(false);
    expect(plain.crop).toBe('');
    expect(harvest(true)).toEqual({ seeds: plain.seeds - 1, crop: id });
  });

  it('from spores grow only at night without a cover, and keep how far they are when it goes on or off', () => {
    const NIGHT = ROUND_MS / 3, { adventure, join, wait } = start(), ada = join(), { grows } = CROPS.glowcap, planter = adventure.add('planter', X + 1, Z), of = () => adventure.things.get(planter.id)!.state;
    // From the end of a night, so that the next one ends a whole round later.
    wait(ROUND_MS - 1e12 % ROUND_MS);
    adventure.give(ada, { glowcap_seed: 1, dewberry_seed: 1, shade_cover: 1 });
    expect(sow(adventure, ada, planter, 'glowcap_seed')).toBe(true);
    const third = grows / RIPE;
    // Nothing by day, and in the night so much faster: a minute of night in the open is as good as two under a cover.
    wait(ROUND_MS - NIGHT); expect(of().stage).toBe(0);
    wait(third / OPEN_NIGHT - 60_000); expect(of().stage).toBe(0);
    adventure.receive(ada, { t: 'useItem', item: 'shade_cover', x: X + 1, z: Z });
    expect([of().cover, adventure.bag(ada).shade_cover ?? 0]).toEqual([1, 0]);
    wait(60_000 * OPEN_NIGHT - 1000); expect(of().stage).toBe(0);
    wait(2000); expect(of().stage).toBe(1);
    takeBack(adventure, ada, adventure.things.get(planter.id)!);
    expect([of().cover, of().crop, adventure.bag(ada).shade_cover]).toEqual([0, 'glowcap', 1]);
    wait(ROUND_MS * grows / NIGHT); expect(of().stage).toBe(RIPE);
  });

  it('that grow wild give three times as much under a harvest moon, ten times and no more, and garden plants never do', () => {
    const { adventure, join, wait } = start(), ada = join(), kind = Object.keys(WILD_CROPS)[0] as keyof typeof WILD_CROPS, fruit = CROPS[WILD_CROPS[kind]!].fruit;
    adventure.give(ada, { shining_harvest_moon_crepes: 1 });
    eat(adventure, ada, 'shining_harvest_moon_crepes'); wait(50);
    const gets = (id: number) => { const before = adventure.bag(ada)[fruit] ?? 0; adventure.receive(ada, { t: 'use', id }); wait(50); return (adventure.bag(ada)[fruit] ?? 0) - before; };
    adventure.receive(ada, { t: 'use', id: adventure.add('planter', X - 1, Z, { crop: 'dewberry', stage: RIPE }).id }); wait(50);
    expect(Array.from({ length: 11 }, () => { const plant = adventure.add(kind, X + 1, Z, {}), many = gets(plant.id); adventure.remove(plant); return many; })).toEqual([...Array<number>(10).fill(WILD.fruit * BOUNTY), WILD.fruit]);
  });

  it('get frames, arches and trinkets on their planters, all of which come back and are never doubled', () => {
    const { adventure, join } = start(), ada = join(), put = (item: ItemId) => adventure.receive(ada, { t: 'useItem', item, x: X + 1.5, z: Z + 0.5 }), first = adventure.add('planter', X + 1.5, Z + 0.5, { turn: 0 });
    adventure.change(first, { bed: first.id });
    ([[0, 1], [1, 1], [1, 0]] as const).forEach(([dx, dz], i) => adventure.add('planter', X + 1.5 + dx, Z + 0.5 + dz, { turn: i + 1, bed: first.id }));
    const all = { forest_frame: 2, hollow_frame: 3, hollow_arch: 2, sun_catcher: 1, butterfly: 1, tortoise: 1, dewberry_seed: 1, heirloom_seed: 1 } satisfies Items;
    adventure.give(ada, all);
    const had = { ...adventure.bag(ada) };
    // No trinket and no arch without its frame. Another frame takes the place of the first, and a third trinket that of the first.
    for (const item of ['sun_catcher', 'hollow_arch', 'heirloom_seed'] as const) put(item);
    expect(adventure.bag(ada)).toEqual(had);
    for (const item of ['forest_frame', 'hollow_frame', 'hollow_frame', 'hollow_arch', 'sun_catcher', 'butterfly', 'butterfly', 'tortoise', 'dewberry_seed', 'heirloom_seed', 'heirloom_seed'] as const) put(item);
    const { state } = adventure.things.get(first.id)!;
    expect([state.home, state.arch, state.left, state.right, state.crop, state.golden]).toEqual(['hollow', 1, 'butterfly', 'tortoise', 'dewberry', 1]);
    expect(adventure.thingsOf('planter').every(t => t.state.home === 'hollow' && t.state.right === 'tortoise')).toBe(true);
    expect([adventure.bag(ada).forest_frame, adventure.bag(ada).hollow_frame, adventure.bag(ada).sun_catcher]).toEqual([2, 1, 1]);
    takeBack(adventure, ada, adventure.things.get(first.id)!); takeBack(adventure, ada, adventure.things.get(first.id)!);
    expect(adventure.thingsOf('planter')).toEqual([]);
    const now = adventure.bag(ada);
    for (const item of Object.keys(all) as (keyof typeof all)[]) expect([item, now[item]]).toEqual([item, had[item]]);
  });

  it('in long planters come back whole, and trinkets swapped at a corner are never lost or doubled', () => {
    for (const [item, squares, frames] of [['planter_row', 3, 2], ['long_planter', 6, 3]] as const) for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
      const { adventure, join } = start(), ada = join(), all = { [item]: 1, forest_frame: frames, forest_arch: frames, sun_catcher: 1, butterfly: 1, tortoise: 1 } satisfies Items;
      adventure.give(ada, all);
      // Away from where everyone arrives.
      Object.assign(ada, { x: Math.floor(X) + 10.5, z: Math.floor(Z) + 0.5 });
      const x = ada.x + dx, z = ada.z + dz;
      const put = (what: ItemId) => adventure.receive(ada, { t: 'useItem', item: what, x, z }), stand = () => [...adventure.thingsOf('planter')];
      put(item);
      expect(new Set(stand().map(t => `${t.x},${t.z}`)).size).toBe(squares);
      put('forest_frame'); put('forest_arch'); put('sun_catcher');
      const id = stand().find(t => t.x === x && t.z === z)!.id, hang = (side: string, trinket?: string) => adventure.receive(ada, { t: 'ask', feature: 'farming', ask: { hang: id, side, ...(trinket && { trinket }) } } as never);
      // Swapped, asked for twice, not in the bag, no trinket, and taken off, which leaves only the right one. Another by hand goes to the empty corner.
      hang('left', 'tortoise'); hang('right', 'tortoise'); hang('right', 'butterfly'); hang('right', 'moonlight'); hang('right', 'stone'); hang('middle', 'sun_catcher'); hang('left'); hang('left'); put('sun_catcher');
      expect(stand().map(t => [t.state.home, t.state.arch, t.state.left, t.state.right])).toEqual(Array(squares).fill(['forest', 1, 'sun_catcher', 'butterfly']));
      takeBack(adventure, ada, adventure.things.get(id)!);
      expect(stand()).toEqual([]);
      expect(Object.fromEntries(Object.keys(all).map(i => [i, adventure.bag(ada)[i as ItemId]]))).toEqual(all);
    }
  });

  it('that need the sun stay in the bag at a covered planter, and no cover goes over them', () => {
    const { adventure, join } = start(), ada = join(), covered = adventure.add('planter', X + 1, Z, { cover: 1 }), sunny = adventure.add('planter', X - 1, Z);
    adventure.give(ada, { dewberry_seed: 2, shade_cover: 1 });
    expect(sow(adventure, ada, covered, 'dewberry_seed')).toBe(false);
    expect(sow(adventure, ada, sunny, 'dewberry_seed')).toBe(true);
    adventure.receive(ada, { t: 'useItem', item: 'shade_cover', x: X - 1, z: Z });
    expect([adventure.things.get(sunny.id)!.state.cover, adventure.bag(ada).shade_cover, adventure.bag(ada).dewberry_seed]).toEqual([0, 1, 1]);
  });

  it.each(['gear', 'wide'] as const)('all grow wild in the world %s, apart from each other, and a first find gives a seed', world => {
    const { adventure, join } = start(LANDS[WORLDS[world]]()), plants = WILD_KINDS.map(kind => adventure.thingsOf(kind)), all = plants.flat();
    const GONE: readonly WildKind[] = ['wild_moonmorel', 'wild_lantern_gourd', 'wild_button_squash', 'wild_moon_truffle']; // Only old saves have these on a wide land.
    expect(WILD_KINDS.filter((kind, i) => plants[i]!.length < 3 && !(world === 'wide' && GONE.includes(kind)))).toEqual([]);
    expect(all.filter(a => all.some(b => b !== a && Math.hypot(a.x - b.x, a.z - b.z) < 1.1))).toEqual([]);
    const ada = join();
    const known = new Set<string>(); // Two wild kinds can bring the same fruit, since some of their plants left the game. Its seed comes with the first.
    for (const [i, kind] of WILD_KINDS.entries()) {
      if (!plants[i]!.length) continue;
      const { x, z, id } = plants[i]![0]!, { seed, fruit } = CROPS[WILD_CROPS[kind]];
      adventure.moveTo(ada, x + 0.6, z); adventure.receive(ada, { t: 'use', id });
      const seeds = adventure.bag(ada)[seed] ?? 0;
      expect([kind, seeds > 0 || known.has(fruit), adventure.bag(ada)[fruit]]).toEqual([kind, true, 2]);
      adventure.take(ada, { [seed]: seeds, [fruit]: 2 }); known.add(fruit);
    }
  }, 90_000); // Laying out the wide world takes a while on a busy machine.

  it('that are new to a world people already play in come one kind after another, and only once', () => {
    const { adventure, wait } = start(LANDS[WORLDS.gear]()), late = ['wild_elderberry', 'wild_heartbeet'] as const, there = () => late.map(kind => adventure.thingsOf(kind).length);
    const before = there();
    for (const kind of late) { for (const { id } of [...adventure.thingsOf(kind)]) adventure.remove(adventure.things.get(id)!); adventure.remember(noteOf(kind), false); }
    wildCrops.open!(adventure);
    expect(there()).toEqual([0, 0]);
    // Looking for their places is spread over many steps.
    for (let i = 0; i < 400 && !there()[0]; i++) wait(50);
    expect(there()).toEqual([before[0], 0]);
    for (let i = 0; i < 400; i++) wait(50);
    expect(there()).toEqual(before);
  });

  it('get their spores from the glowcaps that lie in the Hollow', () => {
    const { adventure, join } = start(), ada = join();
    const lying = adventure.add('pickup', X + 0.5, Z, { item: 'glowcap' });
    adventure.receive(ada, { t: 'use', id: lying.id });
    expect([adventure.bag(ada).glowcap, adventure.bag(ada).glowcap_seed]).toEqual([1, 1]);
  });
});
