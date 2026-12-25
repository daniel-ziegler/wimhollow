// The Totterstack: it climbs up when someone comes, slams twice, loses mushrooms and gets them back.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS, WALK_SPEED } from '../src/rules/config';
import { hollowTiles, spawnFoe } from '../src/rules/features/combat';
import { IMP_KIND_IDS } from '../src/rules/features/kinds';
import { mushroomsIn, SLAM, slamOf, TOTTER, TOTTER_EACH, TROUPE } from '../src/rules/features/kinds/totter';
import { placesIn } from '../src/rules/hollow';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { World, type Player } from '../src/rules/world';

const SIZE = 60, MID = SIZE / 2, MEADOW: WorldMap = { size: SIZE, scenery: [], spawn: { x: 3, z: 3 }, tiles: Array(SIZE * SIZE).fill('grass') };
function place(map: WorldMap = MEADOW) {
  let now = 1e12, roll = 5, seen: number[][] = [];
  const keep = () => {}, bites: number[] = [], world = new World(map);
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => (roll = (roll * 16807) % 2147483647) / 2147483647, cleared: keep,
    tell: message => {
      if (message.t !== 'news' || message.feature !== 'combat') return;
      const n = message.news as { bit?: number; health?: number; imps?: number[][] };
      if (n.bit !== undefined) bites.push(n.health!);
      if (n.imps) seen = n.imps;
    },
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false);
  const join = (x: number, z: number, name = 'Ada') => { const p = world.join(name, 0, { x, z, facing: 0 }); adventure.joined(p); return p; };
  const run = (seconds: number, each?: () => void) => { for (let t = 0; t < seconds * 1000 - 1; t += STEP_MS) { now += STEP_MS; world.step(STEP_MS); each?.(); adventure.step(); } };
  const punch = (p: Player, at: { x: number; z: number }) => adventure.receive(p, { t: 'ask', feature: 'combat', ask: { punch: Math.atan2(at.x - p.x, at.z - p.z), seen: now } });
  return { adventure, join, run, punch, bites, call: () => spawnFoe(adventure, 'totter', MID, MID)!, get seen() { return seen.filter(i => IMP_KIND_IDS[i[8]!] === 'totter'); } };
}

describe('a Totterstack', () => {
  it('plays until someone comes near, then climbs up, slams twice and rests', () => {
    const m = place(), ada = m.join(MID, MID + 12), foe = m.call(), states: string[] = [];
    m.run(3); expect(foe.state).toBe('idle');
    ada.x = foe.x; ada.z = foe.z + 3;
    m.run(6, () => { if (states.at(-1) !== foe.state) states.push(foe.state); });
    expect(states.filter(s => s !== 'idle').slice(0, 7)).toEqual(['gather', 'chase', 'wind', 'pounce', 'bounce', 'pounce', 'tired']);
    expect(m.bites[0]).toBe(75);
  });
  it('hits someone who just runs around it, but not someone who turns back in time', () => {
    const slams = (turns: boolean) => {
      const m = place(), ada = m.join(MID, MID + 2), foe = m.call();
      let angle = 0, way = 1;
      for (let i = 0; i < 120 && foe.state !== 'tired'; i++) m.run(0.05, () => {
        const { state } = foe, late = m.adventure.now - foe.since, last = (state === 'wind' && late >= SLAM.wind - SLAM.lock) || (state === 'bounce' && late >= SLAM.bounce - SLAM.lock);
        if (turns) way = last || state === 'pounce' ? -1 : 1;
        if (state !== 'sprout') angle += way * WALK_SPEED * STEP_MS / 1000 / 1.8;
        ada.x = foe.x + Math.sin(angle) * 1.8; ada.z = foe.z + Math.cos(angle) * 1.8;
      });
      return m.bites.length;
    };
    expect(slams(false)).toBeGreaterThan(0); expect(slams(true)).toBe(0);
  });
  it('comes after someone who only backs away', () => {
    const m = place(), ada = m.join(MID, MID + 2), foe = m.call();
    m.run(1.6, () => { ada.x = foe.x; ada.z = foe.z + 2; });
    for (let i = 0; i < 40 && foe.state !== 'tired'; i++) m.run(0.05, () => { ada.z += WALK_SPEED * STEP_MS / 1000 * (foe.state === 'chase' ? 0 : 0.5); });
    expect(m.bites.length).toBeGreaterThan(0);
  });
  it('is not stopped by hits, but loses its top one to them, which counts for both together', () => {
    const m = place(), ada = m.join(MID, MID + 1), foe = m.call();
    m.run(1.6);
    const health = () => m.seen.reduce((sum, i) => sum + i[6]!, 0);
    for (let i = 0; i < 4; i++) { ada.x = foe.x; ada.z = foe.z + 1; m.punch(ada, foe); m.run(0.35); expect(foe.state).not.toBe('hurt'); }
    expect(mushroomsIn(foe.form)).toEqual([0, 1]);
    m.run(0.1);
    expect(m.seen.map(i => i[9])).toEqual([0b011, 0b100]);
    expect(health()).toBe(TOTTER.hp - 8);
    // Left alone, it climbs back on.
    ada.x = 3; ada.z = 3;
    m.run(4);
    expect(foe.form).toBe(0b111); expect(m.seen).toHaveLength(0);
    expect(foe.hp).toBe(TOTTER.hp - 8);
  });
  it('is beaten one by one, and the last one still fights', () => {
    const m = place(), ada = m.join(MID, MID + 1), foe = m.call();
    m.run(1.6);
    let loose = 0, hits = 0;
    m.run(60, () => {
      const at = m.seen.filter(i => i[6]! > 0).sort((a, b) => a[6]! - b[6]!)[0];
      if (!at) return;
      loose = Math.max(loose, m.seen.length);
      ada.x = at[1]!; ada.z = at[2]! + 0.9;
      if (hits++ % 7 === 0) m.punch(ada, { x: at[1]!, z: at[2]! });
    });
    expect(loose).toBeGreaterThan(1); expect(foe.hp).toBe(0); expect(m.seen).toEqual([]);
  });
  it('gets faster and reaches less far as it gets shorter, but nobody is outrun', () => {
    const [one, two, three] = [1, 3, 7].map(slamOf);
    expect(one!.speed > two!.speed && two!.speed > three!.speed && one!.speed < WALK_SPEED && TROUPE.run < WALK_SPEED).toBe(true);
    expect(one!.long < two!.long && two!.long < three!.long).toBe(true);
    expect(TOTTER.hp).toBe(3 * TOTTER_EACH);
  });
});

describe('in the Mushroom Hollow', () => {
  // The Hollow lies elsewhere in each of these.
  it.each(['forest-3', 'forest-4', 'forest-5', 'forest-6'] as const)('two of them grow in %s, away from the boss and the chest, and not in the green forest', name => {
    const map = LANDS[name](), m = place(map), wild = map.wild!, { boss } = placesIn(wild.hollowAt!);
    m.join(map.spawn.x, map.spawn.z);
    const tiles = hollowTiles(map), { x, z } = tiles[0]!, watcher = m.join(x, z, 'Bo');
    const spots: number[][] = [];
    let step = 0;
    // People see 30 tiles far and the Hollow can be wider, so the watcher goes round all of it.
    m.run(20, () => { if (spots.length < 2) for (const i of m.seen) if (!spots.some(s => s[0] === i[0])) spots.push(i); Object.assign(watcher, step++ % 20 < 10 ? { x: map.keyChest!.x, z: map.keyChest!.z } : tiles[Math.floor(step / 20) * 997 % tiles.length]!); });
    expect(spots.length).toBe(2);
    for (const [, sx, sz] of spots) {
      expect(wild.hollow!(sx!, sz!)).toBeGreaterThan(0.8);
      expect(Math.hypot(sx! - boss.x, sz! - boss.z)).toBeGreaterThan(8);
      expect(Math.hypot(sx! - map.keyChest!.x, sz! - map.keyChest!.z)).toBeGreaterThan(5);
    }
    expect(hollowTiles(LANDS['forest-1']())).toEqual([]);
  });
});
