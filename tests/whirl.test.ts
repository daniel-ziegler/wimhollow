// The Whirligill: how it spins, bounces, gets knocked into others, and where it lives.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { HERO, hollowTiles, spawnFoe } from '../src/rules/features/combat';
import { WHIRL, WHIRLIGILL } from '../src/rules/features/kinds/whirl';
import { placesIn } from '../src/rules/hollow';
import { LANDS } from '../src/rules/lands';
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
const bites = (news: Record<string, unknown>[]) => news.filter(n => 'bit' in n).length;

it('sees you, winds up, and spins into you where you stand', () => {
  const f = field(); f.join(MID, MID + 4); f.top(MID, MID);
  f.run(4);
  expect(bites(f.news)).toBeGreaterThan(0);
  expect(f.news.find(n => 'bit' in n)!.health).toBe(HERO.health - WHIRLIGILL.damage);
});

it('comes after someone in gentle turns, never in a jerk, and is dizzy in the end', () => {
  const f = field(), ada = f.join(MID, MID + 4), top = f.top(MID, MID), seen = new Set<string>();
  let sharpest = 0, last: number | null = null, met = 0;
  f.run(7, () => {
    seen.add(top.state);
    // Touching someone throws it back, which is no turn of its own.
    if (top.state === 'rush' && bites(f.news) === met) { if (last !== null) sharpest = Math.max(sharpest, Math.abs(top.dir - last)); last = top.dir; ada.x = Math.min(ada.x + 0.1, MID + 4); } else last = null;
    met = bites(f.news);
  });
  expect(sharpest).toBeGreaterThan(0.01); expect(sharpest).toBeLessThan(0.3);
  expect(seen).toContain('tired');
});

it('bounces off a tree and never goes through it', () => {
  const tree: Scenery = { id: 1, kind: 'oak', x: MID, z: MID + 5, radius: 0.45, size: 1 }, f = field([tree]), ada = f.join(MID, MID + 3.4), top = f.top(MID, MID);
  let nearest = 9, bounced = 0;
  f.run(6, () => { if (top.state === 'rush') ada.z = MID + 7; nearest = Math.min(nearest, Math.hypot(top.x - tree.x, top.z - tree.z)); bounced = Math.max(bounced, top.memory.bounces ?? 0); });
  expect(bounced).toBeGreaterThan(0); expect(nearest).toBeGreaterThan(0.4);
});

it('goes on spinning when it is hit too early or wildly', () => {
  const f = field(), ada = f.join(MID, MID), top = f.top(MID, MID + 5), states = new Set<string>();
  let beat = 0;
  f.run(6, () => { states.add(top.state); if (top.state === 'rush' && beat++ % 7 === 0) f.punch(ada, Math.atan2(top.x - ada.x, top.z - ada.z)); });
  expect(states).toContain('rush'); expect(states).not.toContain('slash');
  expect(top.hp).toBeLessThan(WHIRLIGILL.hp); expect(bites(f.news)).toBeGreaterThan(0);
});

it('flies off when it is hit at the last moment, and hurts the enemy it meets', () => {
  const f = field(), ada = f.join(MID, MID), top = f.top(MID, MID + 5), imp = spawnFoe(f.adventure, 'imp', MID, MID + 5.5)!;
  let hit = false;
  f.run(5, () => {
    imp.x = MID; imp.z = Math.max(imp.z, MID + 4.5);
    if (hit || top.state !== 'rush' || top.memory.gap! > WHIRL.touch + 0.4) return;
    hit = true; f.punch(ada, Math.atan2(top.x - ada.x, top.z - ada.z)); expect(top.state).toBe('slash');
    top.dir = Math.atan2(imp.x - top.x, imp.z - top.z);
  });
  expect(hit).toBe(true);
  expect(imp.hp).toBeLessThanOrEqual(27 - WHIRL.fly.damage);
});

it('is thrown back by a hit and comes right at you again, so that it cannot be beaten in a corner', () => {
  const f = field(), ada = f.join(MID, MID + 0.9), top = f.top(MID, MID), states: string[] = [];
  f.run(0.7); f.punch(ada, Math.PI);
  f.run(2.5, () => { states.push(top.state); });
  expect(top.hp).toBe(WHIRLIGILL.hp - 2); expect(states).toEqual(expect.arrayContaining(['hurt', 'wind', 'rush'])); expect(bites(f.news)).toBeGreaterThan(0);
});

it('takes a few hits while it is dizzy', () => {
  const f = field(), ada = f.join(MID, MID + 0.9), top = f.top(MID, MID);
  f.run(0.7); top.state = 'tired'; top.since = f.now();
  f.run(0.4, () => {}); f.punch(ada, Math.PI); expect(top.state).toBe('tired');
  f.run(0.4); f.punch(ada, Math.PI); expect(top.state).toBe('tired');
  f.run(0.4); f.punch(ada, Math.PI); expect(top.state).toBe('hurt');
});

it('lives only in the Mushroom Hollow, away from the boss and the chest', () => {
  for (const name of ['forest-3', 'forest-4', 'forest-5', 'forest-6'] as const) {
    const map = LANDS[name](), at = map.wild!.hollowAt!, f = field([], map), { boss, chest } = placesIn(at), tops: { x: number; z: number }[] = [];
    const ada = f.join(at.x, at.z), tiles = hollowTiles(map);
    let step = 0;
    // Nobody sees all of a wide Hollow from its middle, so Ada goes round.
    f.run(20, () => { if (step++ % 20 === 0) Object.assign(ada, tiles[step * 997 % tiles.length]!); });
    for (const n of f.news) if (Array.isArray(n.imps)) for (const i of n.imps as number[][]) if (i[8] === 4 && i[4] === 0) tops.push({ x: i[1]!, z: i[2]! });
    expect(tops.length).toBeGreaterThan(0);
    for (const t of tops) { expect(map.wild!.hollow!(t.x, t.z)).toBeGreaterThan(0.4); expect(Math.hypot(t.x - boss.x, t.z - boss.z)).toBeGreaterThan(boss.radius + 2.9); expect(Math.hypot(t.x - chest.x, t.z - chest.z)).toBeGreaterThan(3.9); }
  }
  const f = field(); f.join(MID, MID); f.run(10);
  expect(f.news.some(n => Array.isArray(n.imps) && (n.imps as number[][]).some(i => i[8] === 4))).toBe(false);
});

it('winds up even while two people keep hitting it', () => {
  const f = field(), hitters = [f.join(MID - 1, MID), f.join(MID + 1, MID)], top = f.top(MID, MID);
  let beat = 0;
  top.state = 'chase'; top.target = hitters[0]!.id;
  // Hits every 0.2 seconds, sooner than it recovers from one.
  f.run(1.5, () => { if (beat++ % 4 === 0 && top.state !== 'rush') { top.hp = WHIRLIGILL.hp; const p = hitters[beat % 8 < 4 ? 0 : 1]!; f.punch(p, Math.atan2(top.x - p.x, top.z - p.z)); } });
  expect(top.hp).toBeLessThan(WHIRLIGILL.hp);
  expect(['rush', 'tired']).toContain(top.state);
});
