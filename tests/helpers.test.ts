import { describe, expect, it } from 'vitest';
import { Helpers } from '../src/client/helpers';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { toadOf, wakeToad } from '../src/rules/features/toad';
import { LANDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { World } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };

/** You leave, so only the helpers fight. Returns how long they took in seconds, or null. */
function helpersFight(count: number, seed = 1, most = 240) {
  let roll = seed * 7919 + 13, now = 1e12, helpers: Helpers | null = null;
  const random = () => (roll = (roll * 16807) % 2147483647) / 2147483647, skip = () => {}, told: ServerMessage[] = [], { spawn } = OPEN;
  const world = new World(OPEN);
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, tell: m => helpers?.hear(m) }, true);
  const you = world.join('You', 0, { x: spawn.x, z: spawn.z + 6, facing: 0 });
  adventure.give(you, { thorn_sword: 1 });
  helpers = new Helpers(world, adventure, you, m => told.push(m));
  helpers.set(count);
  world.leave(you.id);
  wakeToad(adventure, spawn, true);
  for (let i = 0; i < most * 20; i++) {
    now += STEP_MS; helpers.step(); world.step(STEP_MS); adventure.step();
    if (toadOf(adventure)?.act === 'beaten') return { seconds: i / 20, crowd: toadOf(adventure)!.crowd, told, helpers };
  }
  return null;
}

describe('helpers', () => {
  it('fight the Wartlock with your weapon and beat it, and it is made for all of them', () => {
    const fight = helpersFight(2)!;
    expect(fight.crowd).toBe(2);
    expect(fight.told.filter(m => m.t === 'joined')).toHaveLength(2);
    fight.helpers.set(0);
    expect(fight.told.filter(m => m.t === 'left')).toHaveLength(2);
  });
});
