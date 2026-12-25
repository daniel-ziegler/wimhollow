// The Grumblehive: when it throws, when it doesn't, and that people beat it up close.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { spawnFoe } from '../src/rules/features/combat';
import { HONEY, type HoneyNews } from '../src/rules/features/honey';
import { HIVE } from '../src/rules/features/kinds/hive';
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

it('throws over a wall in a raid, about every three and a half seconds', () => {
  const m = meadow(); m.join(MID, MID + 5); m.adventure.add('wall', MID + 0.5, MID + 3, { turn: 0 }); m.hive(true);
  m.run(12);
  expect(m.flings.length).toBeGreaterThanOrEqual(3); expect(m.flings.length).toBeLessThanOrEqual(4);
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

it('cannot throw at someone close, only backs away slowly, and falls to six punches', () => {
  const m = meadow(), ada = m.join(MID, MID + 1.2), hive = m.hive(true);
  m.run(5, () => { ada.x = hive.x; ada.z = hive.z + HONEY.nearest - 0.6; });
  expect(m.flings).toEqual([]);
  expect(MID - hive.z).toBeGreaterThan(1);
  let beat = 0;
  m.run(5, () => { ada.x = hive.x; ada.z = hive.z + 0.9; if (beat++ % 8 === 0) m.punch(ada, Math.PI); });
  expect(hive.hp).toBe(0); expect(m.flings).toEqual([]);
});
