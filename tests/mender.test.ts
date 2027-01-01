// The Mender in the Glowing Deeps, who gives the light that clears the mist. Without her nobody gets to the mountain, so everything on the way to that light has to work for everyone.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { FEATURES } from '../src/rules/features';
import { hasMet, menderStage } from '../src/rules/features/mender';
import { giveLight, hasLight } from '../src/rules/features/mist';
import { layGlowcaps } from '../src/rules/features/sprouts';
import { LANDS, STAYED, WORLDS, type LandName } from '../src/rules/lands';
import { FAVOR, hasMender, MENDER_AT, statueSpot, WAY_TO_HER, YARN_AT } from '../src/rules/mender';
import { LESSONS } from '../src/rules/patch-ways';
import { nextLesson, standsWith } from '../src/rules/features/patch-teacher';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

type Spot = { x: number; z: number };
function begin(name: LandName = WORLDS.divided, gear = false) {
  const told: { to: Player | undefined; message: ServerMessage }[] = [], keep = () => {}, world = new World(LANDS[name]());
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => 1e12, random: () => 0.5, tell: (message, to) => { told.push({ message, to }); }, cleared: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, true, gear);
  FEATURES.mender.open!(adventure);
  const join = (id: string) => { const p = world.join(id, 0, { x: MENDER_AT.x, z: MENDER_AT.z - 40, facing: 0 }); adventure.joined(p); return p; };
  const ask = (p: Player, at: Spot, what: Record<string, unknown>) => { adventure.moveTo(p, at.x, at.z); FEATURES.mender.ask!(adventure, p, what); };
  return { world, adventure, join, ask, told };
}

describe('the Mender', () => {
  it('can only be paid with all that she asks for, by each person alone', () => {
    const { adventure, join, ask } = begin(), ada = join('Ada'), ben = join('Ben'), by = { x: MENDER_AT.x + 3, z: MENDER_AT.z + 1 };
    adventure.remember(`mender:${adventure.key(ada)}`, 'sent'); adventure.remember(`mender:${adventure.key(ben)}`, 'sent');
    ask(ada, { x: by.x, z: by.z - 30 }, { met: true });
    expect(hasMet(adventure, ada)).toBe(false);
    ask(ada, by, { met: true });
    expect([menderStage(adventure, ada), hasMet(adventure, ben)]).toEqual(['asked', false]);
    // Whoever has met her can have the first lesson, and nobody else.
    expect([ada, ben].map(p => nextLesson(standsWith(adventure, p)))).toEqual([LESSONS[0], null]);
    adventure.give(ada, FAVOR);
    ask(ada, by, { gives: true });
    for (const i of [0, 1, 1, 7, -1, 0.5]) ask(ada, YARN_AT[i] ?? by, { yarn: i });
    ask(ada, by, { yarn: 2 }); ask(ada, by, { gives: true });
    expect(hasLight(adventure, ada)).toBe(false);
    expect(adventure.bag(ada).glowcap).toBe(FAVOR.glowcap);
    ask(ada, YARN_AT[2]!, { yarn: 2 }); ask(ada, by, { gives: true }); ask(ada, by, { gives: true });
    expect([hasLight(adventure, ada), menderStage(adventure, ada), adventure.bag(ada).glowcap ?? 0]).toEqual([true, 'done', 0]);
    expect([hasLight(adventure, ben), menderStage(adventure, ben)]).toEqual([false, 'sent']);
  });
  it('has enough glowcaps around her for a large group, and for a friend who comes when all are picked', () => {
    const { adventure, join, ask } = begin(WORLDS.divided, true), by = { x: MENDER_AT.x + 3, z: MENDER_AT.z + 1 };
    layGlowcaps(adventure);
    const near = () => adventure.thingsOf('pickup').filter(t => t.state.item === 'glowcap' && Math.hypot(t.x - MENDER_AT.x, t.z - MENDER_AT.z) < 100);
    const meets = (id: string) => { const p = join(id); adventure.remember(`mender:${adventure.key(p)}`, 'sent'); ask(p, by, { met: true }); YARN_AT.forEach((at, yarn) => ask(p, at, { yarn })); return p; };
    const group = Array.from({ length: 13 }, (_, i) => meets(`Friend ${i}`)), count = near().length;
    expect(count).toBeGreaterThanOrEqual(8);
    // Alone, what somebody picked and no longer has doesn't come back to them.
    const [first] = group; FEATURES.gathering.use!.pickup!(adventure, first!, near()[0]!); adventure.take(first!, { glowcap: adventure.bag(first!).glowcap ?? 0 });
    ask(first!, by, { gives: true });
    expect(hasLight(adventure, first!)).toBe(false);
    for (let i = 1; i < 60 && near().length; i++) FEATURES.gathering.use!.pickup!(adventure, group[i % group.length]!, near()[0]!);
    expect(near()).toEqual([]);
    const late = meets('Late');
    for (const p of [...group, late]) ask(p, by, { gives: true });
    expect([...group, late].filter(p => !hasLight(adventure, p))).toEqual([]);
  }, 60_000);
  it('asks nothing of people who have a light from before, and the temple gives none any more', () => {
    const { adventure, join, ask } = begin(), ada = join('Ada'), ben = join('Ben'), by = { x: MENDER_AT.x + 3, z: MENDER_AT.z + 1 };
    giveLight(adventure, ada); adventure.remember(`mender:${adventure.key(ada)}`, 'sent');
    ask(ada, by, { met: true });
    expect(menderStage(adventure, ada)).toBe('done');
    for (let u = -2; u < 3; u++) { const at = statueSpot(adventure.land.map); adventure.moveTo(ben, at.x + u, at.z); FEATURES.mist.ask!(adventure, ben, { take: true }); }
    expect(hasLight(adventure, ben)).toBe(false);
  });
  it.each(([WORLDS.divided, STAYED] as LandName[]).filter(name => hasMender(LANDS[name]())))('can be reached on %s, with her yarn and from her statue', name => {
    const { world } = begin(name), { land } = world, goals = [MENDER_AT, statueSpot(land.map), ...YARN_AT], from = WAY_TO_HER[0]!;
    const isNear = (x: number, z: number) => goals.some(g => Math.hypot(g.x - x, g.z - z) < 24) || WAY_TO_HER.some((b, i) => {
      const a = WAY_TO_HER[i - 1] ?? b, along = Math.hypot(b.x - a.x, b.z - a.z) || 1, t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / along ** 2));
      return Math.hypot(a.x + (b.x - a.x) * t - x, a.z + (b.z - a.z) * t - z) < 24;
    });
    const seen = new Set(['0,0']), next = [[0, 0]], left = new Set(goals);
    for (const [i, j] of next) for (const [a, b] of [[i! + 1, j!], [i! - 1, j!], [i!, j! + 1], [i!, j! - 1]] as const) {
      const x = from.x + a / 2, z = from.z + b / 2, key = `${a},${b}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!isNear(x, z) || !land.isFree(x, z)) continue;
      next.push([a, b]);
      for (const g of left) if (Math.hypot(g.x - x, g.z - z) < 3) left.delete(g);
    }
    expect([...left]).toEqual([]);
  }, 60_000);
});
