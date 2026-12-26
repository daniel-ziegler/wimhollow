// The Totterstack: it climbs up when someone comes, slams twice, loses mushrooms and gets them back.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { spawnFoe } from '../src/rules/features/combat';
import { IMP_KIND_IDS } from '../src/rules/features/kinds';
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
});

