// The Totterstack: it climbs up when someone comes, slams twice, loses mushrooms and gets them back.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { harm, healthOf, impsIn, spawnFoe } from '../src/rules/features/combat';
import { IMP_KIND_IDS, kindOf } from '../src/rules/features/kinds';
import { mildOf } from '../src/rules/features/kinds/dread';
import { powerIn } from '../src/rules/features/kinds/ranks';
import { fullHealth } from '../src/rules/features/kinds/strength';
import type { WorldMap } from '../src/rules/map';
import { World, type Player } from '../src/rules/world';

const SIZE = 60, MID = SIZE / 2, MEADOW: WorldMap = { size: SIZE, scenery: [], spawn: { x: 3, z: 3 }, tiles: Array(SIZE * SIZE).fill('grass') };
function place(map: WorldMap = MEADOW, gear = false) {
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
  }, false, gear);
  const join = (x: number, z: number, name = 'Ada') => { const p = world.join(name, 0, { x, z, facing: 0 }); adventure.joined(p); return p; };
  const run = (seconds: number, each?: () => void) => { for (let t = 0; t < seconds * 1000 - 1; t += STEP_MS) { now += STEP_MS; world.step(STEP_MS); each?.(); adventure.step(); } };
  const punch = (p: Player, at: { x: number; z: number }) => adventure.receive(p, { t: 'ask', feature: 'combat', ask: { punch: Math.atan2(at.x - p.x, at.z - p.z), seen: now } });
  return { adventure, join, run, punch, bites, call: (rank = 0) => spawnFoe(adventure, 'totter', MID, MID, null, rank)!, get seen() { return seen.filter(i => IMP_KIND_IDS[i[8]!] === 'totter'); } };
}

describe('a Totterstack', () => {
  it('is beaten one by one, and the last one still fights', () => {
    const m = place(), ada = m.join(MID, MID + 1), foe = m.call();
    m.run(1.6);
    let loose = 0, hits = 0;
    m.run(100, () => {
      Object.assign(healthOf(m.adventure, ada), { health: 100 });
      const at = m.seen.filter(i => i[6]! > 0).sort((a, b) => a[6]! - b[6]!)[0];
      if (!at) return;
      loose = Math.max(loose, m.seen.length);
      ada.x = at[1]!; ada.z = at[2]! + 0.9;
      if (hits++ % 7 === 0) m.punch(ada, { x: at[1]!, z: at[2]! });
    });
    expect(loose).toBeGreaterThan(1); expect(foe.hp).toBe(0); expect(m.seen).toEqual([]);
  });

  it('has the same health in all however many stand on each other, and loses none when one falls off', () => {
    for (const [rank, many] of [[0, 3], [3, 4], [5, 5]] as const) {
      const m = place(), foe = m.call(rank), whole = foe.hp, health = () => m.seen.reduce((sum, i) => sum + i[6]!, 0);
      expect(whole).toBeCloseTo(fullHealth({ ...kindOf({ kind: 'totter', rank }), full: undefined }, { form: 0, lasts: mildOf('totter', rank).health }, false), 0);
      m.join(MID, MID + 3); m.run(1.6);
      // A knock from nobody, big enough for one to fall.
      let loose = 1, lost = 0;
      for (let i = 1; i < many; i++) { const hit = Math.ceil(whole / many * 0.6); if (foe.hp > hit) { foe.hp -= hit; lost += hit; } m.run(0.3); loose = Math.max(loose, m.seen.length); expect(health()).toBeCloseTo(whole - lost); }
      expect(loose).toBe(many);
    }
  });
});

describe('the rare enemies, which split, grow or come back', () => {
  // Whoever lets every shell of a Prismhorn close could otherwise earn from one enemy forever.
  it.each([['huffball', 'wobble_stone'], ['prismhorn', 'iron_nugget'], ['barkguard', 'branch']] as const)('a Champion %s ends, and brings its reward once', (kind, find) => {
    for (const first of ['newest', 'oldest'] as const) {
      const m = place(MEADOW, true), ada = m.join(MID, MID + 2), living = () => [...impsIn(m.adventure).values()].filter(i => i.kind === kind && i.state !== 'dead');
      spawnFoe(m.adventure, kind, MID, MID, null, 5);
      let most = 0, ticks = 0, came = 0;
      m.run(150, () => {
        const all = living(); most = Math.max(most, all.length); came ||= all.length ? 0 : ticks;
        if (ticks++ % 8 === 0 && all.length) { ada.x = MID; ada.z = MID + 2; Object.assign(healthOf(m.adventure, ada), { health: 1000 }); harm(m.adventure, ada, first === 'newest' && ticks % 3 ? all.at(-1)! : all[0]!, 9); }
      });
      expect(came).toBeGreaterThan(0); expect(living()).toEqual([]); expect(most).toBeLessThanOrEqual(7);
      expect(m.adventure.bag(ada)[find]).toBe(powerIn('champion', 'finds'));
    }
  });

  it('a shell that nobody breaks closes into a smaller Prismhorn at every rank, and never more than seven are there', () => {
    for (const rank of [0, 2, 3, 5]) {
      const m = place(MEADOW, true), ada = m.join(MID, MID + 5);
      spawnFoe(m.adventure, 'prismhorn', MID, MID, null, rank);
      let most = 0, small = 0;
      m.run(45, () => { ada.x = MID; ada.z = MID + 5; Object.assign(healthOf(m.adventure, ada), { health: 100 }); const all = [...impsIn(m.adventure).values()].filter(i => i.kind === 'prismhorn' && i.state !== 'dead'); most = Math.max(most, all.length); if (all.some(i => i.form === 1)) small = 1; });
      expect(small).toBe(1); expect(most).toBeLessThanOrEqual(7);
    }
  });
});
