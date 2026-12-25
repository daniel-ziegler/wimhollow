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
