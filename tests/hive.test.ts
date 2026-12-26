// The Grumblehive: when it throws, when it doesn't, and that people beat it up close.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { PLAYER_RADIUS, STEP_MS } from '../src/rules/config';
import { spawnFoe } from '../src/rules/features/combat';
import type { HoneyNews } from '../src/rules/features/honey';
import { World } from '../src/rules/world';

const SIZE = 60, MID = SIZE / 2;
function meadow() {
  let now = 1e12, roll = 5;
  const keep = () => {}, flings: [number, number][] = [];
  const world = new World({ size: SIZE, scenery: [], spawn: { x: 3, z: 3 }, tiles: Array(SIZE * SIZE).fill('grass') });
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => (roll = (roll * 16807) % 2147483647) / 2147483647, cleared: keep,
    tell: message => { if (message.t === 'news' && message.feature === 'honey') { const n = message.news as unknown as HoneyNews; if (n.t === 'fling') flings.push(n.to); } },
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false);
  const join = (x: number, z: number) => { const p = world.join('Ada', 0, { x, z, facing: 0 }); adventure.joined(p); return p; };
  const run = (seconds: number, each?: () => void) => { for (let t = 0; t < seconds * 1000; t += STEP_MS) { now += STEP_MS; world.step(STEP_MS); adventure.step(); each?.(); } };
  const hive = (goal: boolean) => spawnFoe(adventure, 'hive', MID, MID, goal ? { goal: { x: MID, z: MID }, reach: 0 } : null)!;
  return { adventure, flings, join, run, hive, punch: (p: ReturnType<typeof join>, dir: number) => adventure.receive(p, { t: 'ask', feature: 'combat', ask: { punch: dir, seen: now } }) };
}

describe('a crowded one', () => {
  const crowd = (m: ReturnType<typeof meadow>, hive: ReturnType<ReturnType<typeof meadow>['hive']>, most = 5) => { let t = 0; while (hive.state !== 'swell' && t < most) { m.run(STEP_MS / 1000); t += STEP_MS / 1000; } return t; };

  it('gets out of a corner of walls, and does not end up in one', () => {
    const m = meadow(); m.join(MID + 1, MID + 1); const hive = m.hive(true);
    for (const i of [-0.5, 0.5, 1.5]) { m.adventure.add('wall', MID + i, MID - 1, { turn: 0 }); m.adventure.add('wall', MID - 1, MID + i, { turn: 1 }); }
    crowd(m, hive); m.run(4);
    expect(m.adventure.land.isFree(hive.x, hive.z, PLAYER_RADIUS)).toBe(true);
    expect(Math.hypot(hive.x - MID, hive.z - MID)).toBeGreaterThan(2.5);
    expect(m.flings.length).toBeGreaterThan(0);
  });
});
