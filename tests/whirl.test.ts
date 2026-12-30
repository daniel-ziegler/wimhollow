// The Whirligill: how it spins, bounces, gets knocked into others, and where it lives.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { spawnFoe, zap } from '../src/rules/features/combat';
import { TOPS } from '../src/rules/features/kinds/lighter';
import type { Scenery, WorldMap } from '../src/rules/map';
import { World } from '../src/rules/world';

const SIZE = 60, MID = SIZE / 2;
function field(scenery: Scenery[] = [], map: WorldMap = { size: SIZE, scenery, spawn: { x: 3, z: 3 }, tiles: Array(SIZE * SIZE).fill('grass') }) {
  let now = 1e12, roll = 5;
  const keep = () => {}, news: Record<string, unknown>[] = [], places: { x: number; z: number }[] = [];
  const world = new World(map);
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => (roll = (roll * 16807) % 2147483647) / 2147483647, cleared: keep,
    tell: message => { if (message.t === 'news' && message.feature === 'combat') { const n = message.news as Record<string, unknown>; news.push(n); if (Array.isArray(n.imps)) for (const i of n.imps as number[][]) if (i[4] === 0) places.push({ x: i[1]!, z: i[2]! }); } },
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false);
  const join = (x: number, z: number) => { const p = world.join('Ada', 0, { x, z, facing: 0 }); adventure.joined(p); return p; };
  const run = (seconds: number, each?: () => void) => { for (let t = 0; t < seconds * 1000; t += STEP_MS) { now += STEP_MS; each?.(); world.step(STEP_MS); adventure.step(); } };
  return { now: () => now, adventure, news, places, join, run, top: (x: number, z: number) => spawnFoe(adventure, 'whirl', x, z)!, punch: (p: ReturnType<typeof join>, dir: number) => adventure.receive(p, { t: 'ask', feature: 'combat', ask: { punch: dir, seen: now } }) };
}

it('bounces off a tree and never goes through it', () => {
  const tree: Scenery = { id: 1, kind: 'oak', x: MID, z: MID + 5, radius: 0.45, size: 1 }, f = field([tree]), ada = f.join(MID, MID + 3.4), top = f.top(MID, MID);
  let nearest = 9, bounced = 0;
  f.run(6, () => { if (top.state === 'rush') ada.z = MID + 7; nearest = Math.min(nearest, Math.hypot(top.x - tree.x, top.z - tree.z)); bounced = Math.max(bounced, top.memory.bounces ?? 0); });
  expect(bounced).toBeGreaterThan(0); expect(nearest).toBeGreaterThan(0.4);
});


it('is thrown just as far by every hit, whatever it is doing, and only flinches at the first hits of a beam', () => {
  const far = (state: 'chase' | 'wind' | 'rush' | 'tired', push: number, soft = false) => {
    const f = field(), ada = f.join(MID, MID), top = f.top(MID, MID + 2);
    f.run(0.7); top.hp = 500; top.target = ada.id;
    Object.assign(top, { x: MID, z: MID + 2, vx: 0, vz: 0, state, since: f.now(), dir: Math.PI }); top.trail.length = 0; top.trail.push({ at: f.now(), x: MID, z: MID + 2 });
    Object.assign(top.memory, { way: Math.PI, sway: 0, even: 0, back: 0, hit: 0, clock: f.now(), bounces: 0 });
    zap(f.adventure, ada, top, 0, { damage: 1, stagger: 0, push, soft });
    let most = 0;
    f.run(push > 2.9 ? 0.5 : 0.35, () => { most = Math.max(most, top.z - MID - 2); });
    return most;
  };
  for (const state of ['chase', 'wind', 'rush', 'tired'] as const) {
    expect(far(state, 1), state).toBeCloseTo(TOPS.back, 1);
    expect(far(state, 5), state).toBeCloseTo(TOPS.flies, 1);
    expect(far(state, 0, true), state).toBeLessThan(0.3);
  }
});

it('knocked into others, it harms nobody and stuns them and itself for a moment', () => {
  const f = field(), ada = f.join(MID, MID), top = f.top(MID, MID + 1.5), imps = [2.6, 3.9].map(d => spawnFoe(f.adventure, 'imp', MID, MID + d)!);
  f.run(0.7);
  for (const [i, imp] of [top, ...imps].entries()) Object.assign(imp, { x: MID, z: MID + [1.5, 2.6, 3.9][i]!, vx: 0, vz: 0 });
  const health = imps.map(i => i.hp), stunned = new Set<number>(); top.hp = 500; top.target = ada.id;
  zap(f.adventure, ada, top, 0, { damage: 1, stagger: 0, push: 5 });
  f.run(1.2, () => { for (const imp of [top, ...imps]) if (imp.state === 'stunned') stunned.add(imp.id); });
  expect([...stunned].sort()).toEqual([top, ...imps].map(i => i.id).sort());
  expect(imps.map(i => i.hp)).toEqual(health);
  expect([top, ...imps].some(i => i.state === 'stunned')).toBe(false);
});
