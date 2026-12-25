// Storage chests: what goes in, what comes out, and nothing gets made or lost.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE, type Note } from '../src/rules/adventure';
import { contents, drop } from '../src/rules/features/storage';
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
  it('opens for whoever uses it', () => {
    const { adventure, said, ada, chest } = room();
    adventure.receive(ada, { t: 'use', id: chest.id });
    expect(said).toContainEqual({ t: 'news', feature: 'storage', news: { open: chest.id } });
  });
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
  it('gives dropped things to the first person who walks there', () => {
    const { adventure, ada } = room();
    drop(adventure, 20, 15, 'glow_gem', 4); adventure.step();
    expect(adventure.bag(ada)).toEqual({});
    ada.x = 19.5; adventure.step(); adventure.step();
    expect(adventure.bag(ada)).toEqual({ glow_gem: 4 }); expect(adventure.thingsOf('loot')).toEqual([]);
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
    expect(branch!.x).toBeGreaterThan(14); expect(stone!.z).toBeCloseTo(12.6); expect(spark!.z).toBeGreaterThan(stone!.z + 0.5);
  });
  it('ignores nonsense, what you don’t have, and the key that everyone has', () => {
    const { adventure, ada, drag, piles } = two();
    adventure.give(ada, { branch: 2, chest_key: 1 });
    for (const [item, x] of [['branch', NaN], ['branch', '1'], ['branch', null], ['nothing', 16], ['stone', 16], ['chest_key', 16]] as const) drag(item, x, 15);
    expect(piles()).toEqual([]); expect(adventure.bag(ada)).toEqual({ branch: 2, chest_key: 1 });
  });
});
