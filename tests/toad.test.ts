// The Wartlock: what its claw and fireballs hit, how it is beaten, and what everyone gets for it.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { growHealth } from '../src/rules/features/combat';
import { CROWD, halveToad, hitToad, SPLIT, TOAD, toadOf, wakeToad, type ToadNews } from '../src/rules/features/toad';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
/** luck picks its attacks: see choose() in toad.ts. gear: a world with gear. */
function start(away: number, luck = 0.5, gear = false) {
  const world = new World(OPEN), heard: [ToadNews, Player | undefined][] = [], said: string[] = [], hurts: number[] = [];
  let now = 1e12;
  const skip = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => luck, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    tell: (m: ServerMessage, to) => { if (m.t === 'news' && m.feature === 'toad') heard.push([m.news as unknown as ToadNews, to]); if (m.t === 'news' && m.feature === 'combat' && 'bit' in (m.news as object)) hurts.push((m.news as { health: number }).health); if (m.t === 'say') said.push(m.text); },
  }, true, gear);
  const at = OPEN.spawn, ada = world.join('Ada', 0, { x: at.x, z: at.z + away, facing: 0 });
  adventure.give(ada, { leather_boots: 1 });
  wakeToad(adventure, at, true);
  let seq = 0;
  const step = (count = 1, move?: { dx: number; dz: number; dash?: number }) => { for (let i = 0; i < count; i++) { now += STEP_MS; if (move) world.receive(ada, ++seq, [move]); world.step(STEP_MS); adventure.step(); } };
  const until = (act: string) => { for (let i = 0; i < 400; i++) { if (toadOf(adventure)?.act === act) return; step(); } throw new Error(`It never did ${act}`); };
  const news = <T extends ToadNews['t']>(t: T) => heard.map(h => h[0]).filter(m => m.t === t) as Extract<ToadNews, { t: T }>[];
  return { world, adventure, ada, step, until, news, said, hurts, ask: (ask: Record<string, unknown>, who = ada) => adventure.receive(who, { t: 'ask', feature: 'toad', ask }) };
}

describe('the Wartlock', () => {
  it('gives a pendant to everyone who hit it, gems to whoever has one, and leaves', () => {
    const { world, adventure, ada, step, news } = start(6), ben = world.join('Ben', 0, { ...OPEN.spawn, facing: 0 }), eve = world.join('Eve', 0, { ...OPEN.spawn, facing: 0 });
    adventure.give(ben, { fire_pendant: 1 });
    hitToad(adventure, ben, 1, 1); hitToad(adventure, ada, TOAD.health + 1, 1);
    expect(hitToad(adventure, eve, 5, 1)).toBe(false);
    expect([ada, ben, eve].map(p => { const { fire_pendant = 0, glow_gem = 0 } = adventure.bag(p); return [fire_pendant, glow_gem]; })).toEqual([[1, 0], [1, TOAD.gems], [0, 0]]);
    step(TOAD.beaten * 20 + 1);
    expect(toadOf(adventure)).toBeNull();
    expect(news('gone')).toHaveLength(1);
  });
  it('still has a prize for whoever hit it, lost the connection and came back', () => {
    const { world, adventure, ada } = start(6), join = () => { const ben = world.join('Ben', 0, { ...OPEN.spawn, facing: 0 }); adventure.joined(ben); return ben; }, before = join();
    hitToad(adventure, before, 1, 1);
    world.leave(before.id); adventure.left(before);
    const ben = join();
    hitToad(adventure, ada, TOAD.health + 1, 1);
    expect(adventure.bag(ben).fire_pendant).toBe(1);
  });
  it('is made for as many players as are near, and keeps its share of health when one joins', () => {
    const { world, adventure, ada, step } = start(6), boss = () => toadOf(adventure)!;
    expect(boss()).toMatchObject({ crowd: 1, health: TOAD.health });
    hitToad(adventure, ada, TOAD.health / 4 + TOAD.armor, 30);
    const ben = world.join('Ben', 1, { x: 2, z: 2, facing: 0 });
    step(); expect(boss().crowd).toBe(1);
    world.moveTo(ben, boss().x + 5, boss().z); step();
    expect(boss()).toMatchObject({ crowd: 2, stagger: 60 }); expect(boss().health).toBeCloseTo(TOAD.health * 0.75 * (1 + TOAD.group.more), 0);
    world.leave(ben.id); step(20);
    expect(boss().crowd).toBe(2); expect(boss().health).toBeCloseTo(TOAD.health * 0.75 * (1 + TOAD.group.more), 0);
  });
  it('has its fight for groups only while somebody else is there, and keeps its share of health', () => {
    CROWD.on = true;
    try {
      const { world, adventure, ada, step } = start(6, 0.5, true), boss = () => toadOf(adventure)!, alone = TOAD.gear.solo, two = TOAD.gear.health * (1 + TOAD.group.more) * CROWD.health;
      expect(boss().health).toBe(alone);
      hitToad(adventure, ada, alone / 4 + TOAD.armor, 0.1);
      const share = boss().health / alone, ben = world.join('Ben', 1, { x: boss().x + 5, z: boss().z, facing: 0 });
      step(); expect(boss().crowd).toBe(2); expect(boss().health / two).toBeCloseTo(share, 2);
      world.leave(ben.id);
      // Nobody fights it meanwhile, so it may heal a little: what counts is the moment when it changes.
      let before = 0;
      for (let i = 0; i < (TOAD.group.gone + 1) * 20 && boss().crowd === 2; i++) { before = boss().health / two; step(); }
      expect(boss().crowd).toBe(1); expect(boss().health / alone).toBeCloseTo(before, 1);
    } finally { CROWD.on = false; }
  });
});

/** Ada takes a sword to it, and it is out of its shell. */
function fight(adventure: Adventure, ada: Player, step: (count: number) => void) { adventure.give(ada, { thorn_sword: 1 }); step(TOAD.rise.lasts * 20 + 3); }
describe('the Wartlock at home', () => {
  const land = LANDS[WORLDS.prototype](), HOME = land.boss!, far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  /** Ada stands this far from the middle of its ground, toward the way in. */
  function visit(away: number, saved = NEW_ADVENTURE, start = 1e12) {
    const world = new World(land), heard: ToadNews[] = [], hurts: number[] = [], notes = new Map<string, unknown>(), skip = () => {};
    let now = start, seq = 0;
    const adventure = new Adventure(world, saved, {
      now: () => now, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: (k, v) => { notes.set(k, v); } },
      tell: m => { if (m.t === 'news' && m.feature === 'toad') heard.push(m.news as unknown as ToadNews); if (m.t === 'news' && m.feature === 'combat' && 'bit' in (m.news as object)) hurts.push((m.news as { health: number }).health); },
    }, true);
    const ada = world.join('Ada', 0, { x: HOME.x, z: HOME.z - away, facing: 0 });
    const step = (count = 1, move?: { dx: number; dz: number }) => { for (let i = 0; i < count; i++) { now += STEP_MS; if (move) world.receive(ada, ++seq, [move]); world.step(STEP_MS); adventure.step(); } };
    return { world, adventure, ada, step, heard, hurts, notes, skip: (ms: number) => { now += ms; }, get now() { return now; } };
  }
  it('chases whoever it fights far from home, but not without end', () => {
    const { adventure, step, ada } = visit(4), { reach } = TOAD.chase, last = { x: ada.x, z: ada.z };
    fight(adventure, ada, step);
    let furthest = 0;
    // Ada backs off toward the way in, only as fast as it follows.
    for (let i = 0; i < 1200; i++) {
      const boss = toadOf(adventure)!;
      if (far(ada, boss) < 6) { const free = adventure.land.nearestFree(HOME.x, ada.z - 0.5); if (free.z < last.z) { last.z = free.z; adventure.moveTo(ada, free.x, free.z); } }
      growHealth(adventure, ada, 1); step();
      furthest = Math.max(furthest, far(toadOf(adventure)!, HOME));
    }
    expect(furthest).toBeGreaterThan(15); expect(furthest).toBeLessThanOrEqual(reach + 0.01);
    adventure.moveTo(ada, HOME.x, HOME.z - reach - 20); step(20 * 40);
    expect(toadOf(adventure)).toMatchObject({ act: 'shell', angry: false }); expect(far(toadOf(adventure)!, HOME)).toBeLessThan(0.2);
  });
  it('is back five minutes after it was beaten, also after a restart, but not under anyone', () => {
    const { adventure, step, ada, notes, skip, now } = visit(4);
    fight(adventure, ada, step); hitToad(adventure, ada, 10_000, 0); step(TOAD.beaten * 20 + 1);
    expect(toadOf(adventure)).toBeNull(); expect(adventure.bag(ada).fire_pendant).toBe(1);
    const later = visit(12, { ...NEW_ADVENTURE, notes: [...notes] as never }, now + 60_000); later.step(5);
    expect(toadOf(later.adventure)).toBeNull();
    skip(TOAD.home.returns * 60_000); adventure.moveTo(ada, HOME.x, HOME.z + 1); step(5);
    expect(toadOf(adventure)).toBeNull();
    adventure.moveTo(ada, HOME.x, HOME.z - 12); step(5);
    expect(toadOf(adventure)?.home).toBeTruthy();
  });

  it('throws each fireball at a different person, and alone all as before', () => {
    // half: three balls at once. Otherwise one after another, at people far away.
    const thrown = (friends: number, half: boolean, on = 1) => {
      SPLIT.on = on;
      try {
        const { world, adventure, step, until, news, ada } = start(8, 0.99, true), at = OPEN.spawn;
        const all = [ada, ...Array.from({ length: friends }, (_, i) => world.join(`Friend ${i}`, 1, { ...at, facing: 0 }))], toad = toadOf(adventure)!;
        step(2); while (toad.rest > 1) step();
        all.forEach((p, i) => adventure.moveTo(p, toad.x + [0, 7.5, -7.5, 0][i]!, toad.z + [7.5, 0, 0, -7.8][i]!));
        if (half) halveToad(adventure);
        until('fire'); while (toadOf(adventure)?.act === 'fire') step();
        return { balls: news('ball'), for: news('ball').map(m => all.findIndex(p => Math.hypot(p.x - m.to[0], p.z - m.to[1]) < 1.6)) };
      } finally { SPLIT.on = 1; }
    };
    for (const half of [true, false]) expect(thrown(0, half).balls).toEqual(thrown(0, half, 0).balls);
    expect(new Set(thrown(2, true).for.slice(0, 3))).toEqual(new Set([0, 1, 2]));
    expect(new Set(thrown(2, false).for)).toEqual(new Set([0, 1, 2]));
    // The second throw has the fourth person too.
    expect(new Set(thrown(3, true).for)).toEqual(new Set([0, 1, 2, 3]));
  });

  it('gives whoever stands close to a throw at three as long to get out of the circle as a smash does', () => {
    const { world, adventure, step, until, news, ada } = start(8, 0.99, true), at = OPEN.spawn, ben = world.join('Ben', 1, { ...at, facing: 0 }), toad = toadOf(adventure)!;
    step(2); while (toad.rest > 1) step();
    adventure.moveTo(ada, toad.x, toad.z + 7.5); adventure.moveTo(ben, toad.x - 8, toad.z); halveToad(adventure);
    // It aims at Ada. Ben runs up to it just as it begins to charge.
    until('fire'); adventure.moveTo(ben, toad.x - 2.4, toad.z);
    // Ada's circle is at her feet at once, wherever it still looks.
    (toad as { facing: number }).facing = Math.PI; step(2); expect(Math.hypot(toad.aim.x - ada.x, toad.aim.z - ada.z)).toBeLessThan(0.5);
    for (let i = 0; i < 40 && !toad.balls.some(f => f.stopped); i++) step();
    const spot = { ...toad.balls.find(f => f.stopped)!.to };
    expect(Math.hypot(spot.x - ben.x, spot.z - ben.z)).toBeLessThan(0.5);
    let steps = 0; while (steps < 60 && !news('burst').some(m => Math.hypot(m.x - spot.x, m.z - spot.z) < 1.2)) { step(); steps++; }
    expect(steps * STEP_MS).toBeGreaterThanOrEqual((TOAD.smash.lands - TOAD.smash.aims) * 1000 - 2 * STEP_MS);
  });
});
