// Storage chests: what goes in, what comes out, and nothing gets made or lost.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE, type Note } from '../src/rules/adventure';
import { slotsOf } from '../src/rules/features/bag';
import { piecesOf } from '../src/rules/features/first-room';
import { contents, stored } from '../src/rules/features/storage';
import { DEFENDED, RAID_AT, RAIDS } from '../src/rules/features/waves';
import { inUse, itemInfo, ITEM_IDS, slotsIn, stackOf, takesSpace, wearOf, type Items } from '../src/rules/items';
import type { WorldMap } from '../src/rules/map';
import { World } from '../src/rules/world';

const field: WorldMap = { size: 30, scenery: [], spawn: { x: 15, z: 15 }, tiles: Array(900).fill('grass') };
function room() {
  const keep = () => {}, world = new World(field), said: unknown[] = [];
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => 1e12, random: () => 0.5, cleared: keep, tell: m => said.push(m), keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, false);
  const ada = world.join('Ada', 0, { x: 15, z: 15, facing: 0 }), chest = adventure.add('storage_chest', 15.5, 16.5);
  const ask = (a: Record<string, unknown>) => adventure.receive(ada, { t: 'ask', feature: 'storage', ask: a as Record<string, Note> });
  return { adventure, world, said, ada, chest, ask };
}

describe('storage chests', () => {
  it('moves items both ways, and never more than there are', () => {
    const { adventure, ada, chest, ask } = room();
    adventure.give(ada, { branch: 5, stone: 1 });
    ask({ chest: chest.id, put: 'branch', count: 3 }); ask({ chest: chest.id, put: 'stone', count: 99 });
    expect(contents(chest)).toEqual({ branch: 3, stone: 1 }); expect(adventure.bag(ada)).toEqual({ branch: 2 });
    ask({ chest: chest.id, take: 'branch', count: 99 }); ask({ chest: chest.id, take: 'glow_gem', count: 1 });
    expect(contents(chest)).toEqual({ stone: 1 }); expect(adventure.bag(ada)).toEqual({ branch: 5 });
  });
  it('ignores nonsense and people who are too far away', () => {
    const { adventure, ada, chest, ask } = room(), other = adventure.add('chest', 14, 15);
    adventure.give(ada, { branch: 5 });
    for (const count of [-1, 0, 0.5, NaN, Infinity, '2', null]) ask({ chest: chest.id, put: 'branch', count });
    ask({ chest: other.id, put: 'branch', count: 1 }); ask({ chest: chest.id, put: 'open', count: 1 }); ask({ chest: 'x', put: 'branch', count: 1 });
    ada.x = 25; ask({ chest: chest.id, put: 'branch', count: 1 });
    expect(contents(chest)).toEqual({}); expect(adventure.bag(ada)).toEqual({ branch: 5 });
  });
  it('is open only while somebody is at it, and that is never saved', () => {
    const { adventure, world, said, ada, chest, ask } = room(), ben = world.join('Ben', 0, { x: 16, z: 15.5, facing: 0 });
    const use = (who: typeof ada) => adventure.receive(who, { t: 'use', id: chest.id }), isUp = () => (adventure.welcome(ben).things.find(t => t.id === chest.id)!.state.up === true);
    adventure.give(ada, { branch: 5 });
    use(ada); expect(isUp()).toBe(true);
    ask({ chest: chest.id, put: 'branch', count: 3 }); expect(said.findLast(m => (m as Note & { t: string }).t === 'thing')).toMatchObject({ thing: { state: { branch: 3, up: true } } }); expect(isUp()).toBe(true);
    use(ben); ask({ chest: chest.id, shut: true }); expect(isUp()).toBe(true);
    world.leave(ben.id); adventure.left(ben); expect(isUp()).toBe(false);
    use(ada); ada.x = 25; adventure.step(); expect(isUp()).toBe(false);
    // The way it was set down is saved too, `up` isn't.
    expect(chest.state).toEqual({ turn: 0, branch: 3 });
  });
  it('makes and loses nothing when two people move the same things, whole kinds or everything', () => {
    const { adventure, world, ada, chest, ask } = room(), ben = world.join('Ben', 0, { x: 16, z: 15.5, facing: 0 });
    const bens = (a: Record<string, unknown>) => adventure.receive(ben, { t: 'ask', feature: 'storage', ask: { chest: chest.id, ...a } as Record<string, Note> });
    const all = () => ['branch', 'stone', 'reed'].map(item => [adventure.bag(ada), adventure.bag(ben), contents(chest)].reduce((sum, items) => sum + ((items as Record<string, number>)[item] ?? 0), 0));
    adventure.give(ada, { branch: 50, reed: 3 }); adventure.give(ben, { branch: 7, stone: 260 }); adventure.step();
    ask({ chest: chest.id, put: 'branch', count: 20, from: 0 }); bens({ put: 'stone', count: 250 }); adventure.step();
    for (const a of [{ take: 'branch', count: 20 }, { take: 'stone', count: 30, bag: true }, { match: true }, { all: true }, { put: 'branch', count: 9, from: 3 }]) { ask({ chest: chest.id, ...a }); bens(a); expect(all()).toEqual([57, 260, 3]); adventure.step(); expect(all()).toEqual([57, 260, 3]); }
  });
  it('leaves what somebody takes into the bag there, and still fills the bar when only that has room', () => {
    const { adventure, ada, chest, ask } = room(), bar = () => (adventure.recall(`bag:${adventure.key(ada)}`) as { bar: (string | null)[] }).bar.filter(Boolean);
    adventure.give(ada, { reed: 1 }); adventure.step(); adventure.change(chest, { branch: 20, stone: stackOf('stone') * 19 });
    ask({ chest: chest.id, take: 'branch', count: 20, bag: true }); adventure.step();
    expect(adventure.bag(ada).branch).toBe(20); expect(bar()).toEqual(['reed']);
    ask({ chest: chest.id, take: 'stone', count: stackOf('stone') * 19, bag: true }); adventure.step();
    expect(adventure.bag(ada).stone).toBe(stackOf('stone') * 19); expect(contents(chest).stone).toBeUndefined(); expect(bar().length).toBe(3);
  });
  it('keeps what everyone has their own of, which people would get anew', () => {
    const { adventure, ada, chest, ask } = room();
    adventure.give(ada, { chest_key: 1 }); adventure.change(chest, { chest_key: 1 });
    ask({ chest: chest.id, put: 'chest_key', count: 1 }); ask({ chest: chest.id, match: true });
    expect(contents(chest)).toEqual({ chest_key: 1 }); expect(adventure.bag(ada)).toEqual({ chest_key: 1 });
    // It takes no slot of the bar, not even in a bar saved when it did.
    adventure.remember(`bag:${adventure.key(ada)}`, { bar: ['chest_key', 'branch'], part: [] });
    expect(slotsOf(adventure, ada).bar.slice(0, 2)).toEqual([null, 'branch']);
  });
  it('takes no patches, but gives back those that were put in before', () => {
    const { adventure, ada, chest, ask } = room();
    adventure.give(ada, { ladybird: 2 }); adventure.change(chest, { firefly: 1, ladybird: 1 });
    ask({ chest: chest.id, put: 'ladybird', count: 1 }); ask({ chest: chest.id, match: true });
    expect(contents(chest)).toEqual({ firefly: 1, ladybird: 1 }); expect(adventure.bag(ada)).toEqual({ ladybird: 2 });
    ask({ chest: chest.id, take: 'firefly', count: 1 }); ask({ chest: chest.id, take: 'ladybird', count: 1 });
    expect(contents(chest)).toEqual({}); expect(adventure.bag(ada)).toEqual({ ladybird: 3, firefly: 1 });
    adventure.remember(`bag:${adventure.key(ada)}`, { bar: ['ladybird', 'branch'], part: [] });
    expect(slotsOf(adventure, ada).bar.slice(0, 2)).toEqual([null, 'branch']);
  });
  it('is put down from the bag, and packed up only while it is empty', () => {
    const { adventure, ada } = room(), chests = () => adventure.thingsOf('storage_chest');
    const pack = (id: number) => adventure.receive(ada, { t: 'ask', feature: 'placing', ask: { remove: id } });
    adventure.give(ada, { storage_chest: 1 });
    // Not on open ground, only in a room.
    adventure.receive(ada, { t: 'useItem', item: 'storage_chest', x: 13.4, z: 15.4 });
    expect(chests()).toHaveLength(1);
    for (const { kind, x, z, turn } of piecesOf({ x: 12, z: 14 })) adventure.add(kind, x, z, { turn });
    adventure.moveTo(ada, 13.5, 16.4);
    for (let i = 0; i < 2; i++) adventure.receive(ada, { t: 'useItem', item: 'storage_chest', x: 13.4, z: 15.4 });
    expect(chests()).toHaveLength(2); expect(adventure.bag(ada)).toEqual({});
    const mine = chests()[1]!;
    adventure.change(mine, { branch: 1 }); pack(mine.id);
    expect(chests()).toHaveLength(2);
    adventure.change(mine, { branch: 0 }); pack(mine.id); pack(mine.id);
    expect(chests()).toHaveLength(1); expect(adventure.bag(ada)).toEqual({ storage_chest: 1 });
  });
  it('has Wim warn each person once, while raiders can still come', () => {
    RAIDS.on = true;
    const { adventure, said, ada, chest, ask } = room(), warnings = () => said.filter(m => JSON.stringify(m).includes('"says":"chest"')).length;
    adventure.give(ada, { branch: 9 });
    ask({ chest: chest.id, put: 'branch', count: 1 });
    expect(warnings()).toBe(0); // Wim doesn't live where there is no ruin.
    adventure.add('ruin', 13, 13, {}); adventure.remember(DEFENDED, true); ask({ chest: chest.id, put: 'branch', count: 1 });
    expect(warnings()).toBe(0);
    adventure.remember(DEFENDED, null);
    for (let i = 0; i < 3; i++) ask({ chest: chest.id, put: 'branch', count: 1 });
    expect(warnings()).toBe(1); expect(stored(chest)).toBe(RAID_AT);
  });
});

describe('crafting from chests by the workbench', () => {
  it('takes from the inventory first and the rest from chests it can reach, exactly what it costs, or nothing', () => {
    const { adventure, ada, chest } = room(), make = (count: number) => adventure.receive(ada, { t: 'ask', feature: 'crafting', ask: { make: 'thorn_sword', count } });
    adventure.add('workbench', 14, 15); const far = adventure.add('storage_chest', 25, 25); adventure.learn('thorn_sword');
    adventure.give(ada, { glow_gem: 2, branch: 2 });
    adventure.change(chest, { glow_gem: 4, thistle_tuft: 5 }); adventure.change(far, { branch: 50 });
    make(1);
    expect(adventure.bag(ada)).toEqual({ thorn_sword: 1 }); expect(contents(chest)).toEqual({ glow_gem: 3, thistle_tuft: 4 }); expect(contents(far)).toEqual({ branch: 50 });
    make(1); expect(adventure.bag(ada)).toEqual({ thorn_sword: 1 }); expect(contents(chest)).toEqual({ glow_gem: 3, thistle_tuft: 4 });
  });
});

describe('dropping things out of the bar', () => {
  function two() {
    const r = room(), ben = r.world.join('Ben', 0, { x: 18, z: 15, facing: 0 });
    const drag = (drop: unknown, x: unknown, z: unknown, who = r.ada) => r.adventure.receive(who, { t: 'ask', feature: 'bag', ask: { drop, x, z } as Record<string, Note> });
    const take = (who = ben) => { for (const pile of r.adventure.thingsOf('loot')) r.adventure.receive(who, { t: 'use', id: pile.id }); };
    const bar = (who = r.ada) => (r.adventure.recall(`bag:${r.adventure.key(who)}`) as { bar: (string | null)[] } | undefined)?.bar.filter(Boolean);
    return { ...r, ben, drag, take, bar, piles: () => r.adventure.thingsOf('loot') };
  }

  it('gives back what fell from a full inventory once there is room, all of it, to nobody else', () => {
    const { adventure, ada, ben, piles } = two();
    adventure.joined(ada); adventure.joined(ben);
    adventure.give(ada, { stone: 5000 }); adventure.step();
    const there = () => piles().reduce((sum, p) => sum + Number(p.state.count), 0), has = adventure.bag(ada).stone!;
    expect(there()).toBe(5000 - has); expect(there()).toBeGreaterThan(0);
    // It lies within reach of both, and only waits for the one it fell from.
    ben.x = piles()[0]!.x; ben.z = piles()[0]!.z; for (let i = 0; i < 5; i++) adventure.step();
    expect(adventure.bag(ben).stone).toBeUndefined(); expect(adventure.bag(ada).stone).toBe(has);
    adventure.take(ada, { stone: 30 }); for (let i = 0; i < 5; i++) adventure.step();
    expect(adventure.bag(ada).stone).toBe(has); expect(there()).toBe(5000 - has - 30);
  });
  it('never takes more kinds from the ground than there are slots', () => {
    const { adventure, ada, piles } = two();
    adventure.joined(ada);
    const all: Items = Object.fromEntries(ITEM_IDS.filter(id => takesSpace(id) && id !== 'canoe' && !wearOf(id) && !itemInfo(id).own && !id.includes('_backpack')).slice(0, 60).map(id => [id, 1]));
    adventure.give(ada, all); for (let i = 0; i < 80; i++) adventure.step();
    const bag = adventure.bag(ada), { bar } = slotsOf(adventure, ada);
    expect(inUse(bag, bar)).toBeLessThanOrEqual(slotsIn(bag, bar)); expect(piles().length).toBeGreaterThan(0);
  });

  it('puts all of it in one pile, which waits until someone takes it, once', () => {
    const { adventure, ada, ben, drag, take, bar, piles } = two();
    adventure.joined(ada); adventure.joined(ben);
    adventure.give(ada, { branch: 5, stone: 2 }); adventure.step();
    expect(bar()).toEqual(['branch', 'stone']);
    drag('branch', 17, 15); adventure.step();
    expect(adventure.bag(ada)).toEqual({ stone: 2 }); expect(bar()).toEqual(['stone']);
    expect(piles().map(p => p.state)).toEqual([{ item: 'branch', count: 5, placed: true }]); expect(piles()[0]!.x).toBeCloseTo(17, 0);
    // Standing right on it takes nothing by itself.
    ada.x = 17; adventure.step(); adventure.step();
    expect(piles()).toHaveLength(1);
    const { id } = piles()[0]!;
    for (const who of [ben, ada, ben]) adventure.receive(who, { t: 'use', id });
    expect(adventure.bag(ben)).toEqual({ branch: 5 }); expect(adventure.bag(ada)).toEqual({ stone: 2 }); expect(piles()).toEqual([]);
    // Things that grow back in the forest don't when they were dropped.
    drag('branch', 17, 15, ben); take(ada); adventure.step();
    expect(adventure.bag(ada)).toEqual({ stone: 2, branch: 5 }); expect(adventure.thingsOf('pickup')).toEqual([]);
  });
  it('lands close by, never behind a wall, and beside what lies there already', () => {
    const { adventure, ada, drag, piles } = two();
    adventure.give(ada, { branch: 1, stone: 1, spark: 1 });
    adventure.add('wall', 14, 15.5, { turn: 1 });
    drag('branch', 2, 15.5); drag('stone', 15, 2); drag('spark', 15, 2);
    const [branch, stone, spark] = piles();
    expect(branch!.x).toBeGreaterThan(14); expect(stone!.z).toBeCloseTo(13.1); expect(spark!.z).toBeGreaterThan(stone!.z + 0.5);
  });
  it('ignores nonsense, what you don’t have, and the key that everyone has', () => {
    const { adventure, ada, drag, piles } = two();
    adventure.give(ada, { branch: 2, chest_key: 1 });
    for (const [item, x] of [['branch', NaN], ['branch', '1'], ['branch', null], ['nothing', 16], ['stone', 16], ['chest_key', 16]] as const) drag(item, x, 15);
    expect(piles()).toEqual([]); expect(adventure.bag(ada)).toEqual({ branch: 2, chest_key: 1 });
  });
});
