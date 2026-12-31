// The Healer imp must never stand around while a friend beside it is low (kinds/new-mender.ts). It did, for seconds, and players took it for broken.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { heal, spawnFoe, zap } from '../src/rules/features/combat';
import { grudgesOf } from '../src/rules/features/grudges';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { World } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [], empty: true }, HEALS = new Set(['swell', 'toot', 'tumble', 'plug']);
function start() {
  let now = 1e12; const skip = () => {}, world = new World(OPEN as WorldMap), { spawn } = OPEN;
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, true, true);
  const ada = world.join('Ada', 0, { ...spawn, facing: 0 }); adventure.joined(ada);
  const [healer, friend] = (['mender', 'oompaw'] as const).map((kind, i) => { const foe = spawnFoe(adventure, kind, spawn.x + 5, spawn.z + i * 2, null)!; foe.hitBy.add(adventure.key(ada)); grudgesOf(adventure).add(ada, foe.id, 1); return foe; }) as [NonNullable<ReturnType<typeof spawnFoe>>, NonNullable<ReturnType<typeof spawnFoe>>];
  /** How long the healer went without healing at a stretch, at most, while its friend was low all the time. */
  const waits = (ms: number, each: (at: number) => void = skip) => {
    let longest = 0, idle = 0;
    for (let t = 0; t < ms; t += STEP_MS) { friend.hp = 5; each(t); now += STEP_MS; heal(adventure, ada, 999); world.step(STEP_MS); adventure.step(); idle = HEALS.has(healer.state) ? 0 : idle + STEP_MS; longest = Math.max(longest, idle); }
    return longest;
  };
  waits(2000);
  return { adventure, ada, healer, friend, waits };
}

it('goes on healing a friend who stays low, however much it already gave', () => { const { adventure, ada, waits } = start(), { x, z } = OPEN.spawn; expect(waits(30_000, () => adventure.moveTo(ada, x, z))).toBeLessThanOrEqual(600); });
it('heals although somebody stands right beside it', () => { const { adventure, ada, healer, waits } = start(); expect(waits(12_000, () => adventure.moveTo(ada, healer.x + 1, healer.z))).toBeLessThanOrEqual(600); });
it('is stopped by a hit, and soon begins again', () => {
  const { adventure, ada, healer, waits } = start(), longest = waits(12_000, t => { if (t % 3000 === 0) zap(adventure, ada, healer, 0, { damage: 0.5, stagger: 1, push: 0 }); });
  expect(longest).toBeGreaterThan(400); expect(longest).toBeLessThanOrEqual(1200);
});
