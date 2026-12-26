// The Grumblehive: when it throws, when it doesn't, and that people beat it up close.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { PLAYER_RADIUS, STEP_MS, STICKY, WALK_SPEED } from '../src/rules/config';
import { spawnFoe } from '../src/rules/features/combat';
import { HONEY, type HoneyNews } from '../src/rules/features/honey';
import { CROWDED, HIVE } from '../src/rules/features/kinds/hive';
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

it('throws over a wall in a raid, about every three seconds', () => {
  const m = meadow(); m.join(MID, MID + 5); m.adventure.add('wall', MID + 0.5, MID + 3, { turn: 0 }); m.hive(true);
  m.run(12);
  expect(m.flings.length).toBeGreaterThanOrEqual(4); expect(m.flings.length).toBeLessThanOrEqual(5);
  expect(m.flings[0]).toEqual([MID, MID + 5]);
});

it('leaves people alone in the forest until one hits it, and then throws once they step back', () => {
  const m = meadow(), ada = m.join(MID, MID + 5), hive = m.hive(false);
  m.run(8); expect(m.flings).toEqual([]);
  ada.x = hive.x; ada.z = hive.z + 0.9; m.punch(ada, Math.PI); m.run(0.1);
  expect(hive.hp).toBeLessThan(HIVE.hp);
  ada.z = hive.z + 5; m.run(3);
  expect(m.flings.length).toBeGreaterThan(0);
});

it('cannot throw at someone close, only backs away slowly at first', () => {
  const m = meadow(), ada = m.join(MID, MID + 1.2), hive = m.hive(true);
  m.run(1.7, () => { ada.x = hive.x; ada.z = hive.z + HONEY.nearest - 0.6; });
  expect(m.flings).toEqual([]);
  expect(MID - hive.z).toBeGreaterThan(0.5);
});

describe('a crowded one', () => {
  const crowd = (m: ReturnType<typeof meadow>, hive: ReturnType<ReturnType<typeof meadow>['hive']>, most = 5) => { let t = 0; while (hive.state !== 'swell' && t < most) { m.run(STEP_MS / 1000); t += STEP_MS / 1000; } return t; };

  it('swells after a moment, drops deep honey under itself, scoots off and throws again', () => {
    const m = meadow(), ada = m.join(MID, MID + 1.2), hive = m.hive(true);
    m.run(HIVE.sprout / 1000);
    expect(crowd(m, hive)).toBeCloseTo(CROWDED.bears / 1000, 0);
    expect(m.adventure.land.puddles.size).toBe(0);
    m.run(CROWDED.swells / 1000 + 0.05);
    const [puddle] = m.adventure.land.puddles.values();
    expect(puddle).toMatchObject({ radius: HONEY.deep.radius, deep: true });
    const here = { ...ada }; m.adventure.land.stride(here, { dx: 0, dz: 1 });
    expect(here.z - ada.z).toBeLessThan(WALK_SPEED * STEP_MS / 1000 * STICKY);
    m.run(2);
    expect(Math.hypot(hive.x - ada.x, hive.z - ada.z)).toBeGreaterThan(HONEY.nearest + 1);
    expect(m.flings.length).toBeGreaterThan(0);
  });

  it('does it while someone punches it, but only once in a while, so that fists beat it', () => {
    const m = meadow(), ada = m.join(MID, MID + 0.9), hive = m.hive(true);
    let beat = 0, swells = 0, was = '';
    m.run(16, () => {
      if (hive.state === 'swell' && was !== 'swell') swells++;
      was = hive.state;
      if (hive.hp > 0) { ada.x = hive.x; ada.z = hive.z + 0.9; if (beat++ % 8 === 0) m.punch(ada, Math.PI); }
    });
    expect(swells).toBeLessThanOrEqual(3); expect(hive.hp).toBe(0);
  });

  it('drops nothing when it is beaten while it swells', () => {
    const m = meadow(); const ada = m.join(MID, MID + 0.9), hive = m.hive(true);
    m.run(HIVE.sprout / 1000); crowd(m, hive);
    hive.hp = 1; ada.x = hive.x; ada.z = hive.z + 0.9; m.punch(ada, Math.PI); m.run(1.5);
    expect(hive.hp).toBe(0); expect(m.adventure.land.puddles.size).toBe(0);
  });

  it('loses patience twice as fast with two people', () => {
    const m = meadow(); m.join(MID, MID + 1.2); m.join(MID + 1.2, MID); const hive = m.hive(true);
    m.run(HIVE.sprout / 1000);
    expect(crowd(m, hive)).toBeLessThan(CROWDED.bears / 1000 * 0.6);
  });

  it('gets out of a corner of walls, and does not end up in one', () => {
    const m = meadow(); m.join(MID + 1, MID + 1); const hive = m.hive(true);
    for (const i of [-0.5, 0.5, 1.5]) { m.adventure.add('wall', MID + i, MID - 1, { turn: 0 }); m.adventure.add('wall', MID - 1, MID + i, { turn: 1 }); }
    crowd(m, hive); m.run(4);
    expect(m.adventure.land.isFree(hive.x, hive.z, PLAYER_RADIUS)).toBe(true);
    expect(Math.hypot(hive.x - MID, hive.z - MID)).toBeGreaterThan(2.5);
    expect(m.flings.length).toBeGreaterThan(0);
  });
});
