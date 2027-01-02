// Whoever gets off the Spirit Mount is where they see themselves: the browser moves it, and the rules have to follow everywhere, also on the mountain, whose places are below 0.
import { expect, it, vi } from 'vitest';
import { Game } from '../src/client/game';
import { learned, picked } from '../src/client/skills';
import { hearSteed, Steed } from '../src/client/steed/ride';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { heal } from '../src/rules/features/combat';
import { keepPicked, setLearned } from '../src/rules/features/skills';
import { giveSteed } from '../src/rules/features/steed';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { passable, stands, STEED_FAST, treads } from '../src/rules/steed';
import { FROM } from '../src/rules/professions';
import { World } from '../src/rules/world';

const map = LANDS[WORLDS.divided]();

it.each([
  ['the Hot Springs on the mountain', 117, -214.6], ['the Giant Trees', 118, 514], ['a ruin with a pond', 132, 210], ['a farm and over the edge of a stone', 118, 514, true, false, 3.3], ['a farm and through a gap between two bushes', 118, 514, true, false, 2.7], ['the Giant Trees with Light feet', 118, 514, false, true],
] as [string, number, number, boolean?, boolean?, /** Which way the first ride goes. */ number?][])('riding and getting off at %s leaves you there', (_, x, z, farm, light, first = 0) => {
  let now = 1e6; const clock = vi.spyOn(performance, 'now').mockImplementation(() => now), skip = () => {};
  const world = new World(map), you = world.join('Ada', 0, { x, z, facing: 0 }), steed = new Steed(); let backs = 0, here = false, leapt = 0, seen = 0; let passed = 0; const other = new Steed(), shown = { x, z, facing: 0 };
  const game = new Game(WORLDS.divided, m => { if (m.t === 'walk') world.receive(you, m.seq, m.moves, m.face); return true; }, true, true, map);
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => 1e12 + now, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, tell: (m: ServerMessage) => { if (m.t === 'news' && m.feature === 'steed' && 'back' in (m.news as object)) { backs++; steed.end(); } else if (here && m.t !== 'news') game.receive(m, now); } }, true, true, true);
  game.receive({ t: 'welcome', you: you.id, tick: 0, players: [{ id: you.id, name: 'Ada', look: 0, x: you.x, z: you.z, facing: 0 }], objects: [], wild: { land: WORLDS.divided, felled: [], cleared: [] }, adventure: structuredClone(adventure.welcome(you)) } as unknown as ServerMessage, now);
  here = true; giveSteed(adventure, you); hearSteed(game, true); steed.placed = true; steed.tells = at => adventure.receive(you, { t: 'ask', feature: 'steed', ask: at });
  const go = (ms: number, way: { dx: number; dz: number } | null) => {
    for (let t = 0; t < ms; t += 10) {
      now += 10; if (steed.rides) steed.steer(way);
      game.advance(now, 10, () => (steed.rides ? null : way)); steed.update(game, 0.01);
      // It never walks or stands on a planter, and someone else sees it clear them.
      if (farm) { if (steed.mode === 'on' && !steed.jump) expect(treads(game.land, steed.x, steed.z), `on a planter at ${steed.x}, ${steed.z}`).toBe(true); if (steed.jump && !game.land.isFree(steed.x, steed.z)) leapt++; shown.x += (you.x - shown.x) * 0.1; shown.z += (you.z - shown.z) * 0.1; shown.facing = you.facing; other.follow(game, shown, steed.rides, 0.01); if (steed.mode === 'on' && !treads(game.land, other.x, other.z)) { passed++; if (other.up > 0.35) seen++; } }
      if (steed.mode === 'down') { const u = Math.min(1, steed.t / steed.drops); Object.assign(steed.rider, { x: steed.from.x + (steed.launch.x - steed.from.x) * u, z: steed.from.z + (steed.launch.z - steed.from.z) * u }); } else Object.assign(steed.rider, { x: steed.x, z: steed.z });
      if (steed.rides) game.carry({ ...steed.rider, facing: steed.facing });
      if (t % STEP_MS === 0) { const moved = world.step(STEP_MS); adventure.step(); /* The enemies there would end the ride. */ heal(adventure, you, 99); if (moved.length) game.receive({ t: 'tick', tick: world.tick, moved: moved.map(p => [p.id, p.x, p.z, p.facing, p.story]), ack: you.ack } as unknown as ServerMessage, now); }
    }
  };
  if (farm) for (let i = -5; i <= 5; i++) for (let k = -5; k <= 5; k++) for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) {
    // Plots, rows and single ones, some so close together that there is hardly room between them.
    const at = { x: Math.floor(x) + i * 5 + a + 0.5, z: Math.floor(z) + k * 4 + b + 0.5 }; if ((a || b) && (i + k) % 3 === 0) continue;
    if (Math.hypot(at.x - x, at.z - z) > 2 && game.land.isFree(at.x, at.z)) adventure.add('planter', at.x, at.z, { crop: i % 2 ? 'starberry' : '', stage: 3, bed: 1 + i * 100 + k });
  }
  // The pick that makes it faster: the rules have to let it go that fast too.
  if (light) { setLearned(adventure, you, 'gathering', FROM.gathering.at(-1)!); keepPicked(adventure, you, ['light_feet']); learned.gathering = FROM.gathering.at(-1)!; picked.add('light_feet'); }
  let rode = 0, top = 0;
  for (let i = 0; i < (farm ? 40 : 12); i++) {
    const a = i * 2.4 + first, way = { dx: Math.sin(a), dz: Math.cos(a) }, from = { ...game.position };
    steed.call(game); go(1500 + i * 90, way); top = Math.max(top, steed.speed); steed.getOff(); go(1600, null);
    const at = { ...game.position }; rode += Math.hypot(at.x - from.x, at.z - from.z);
    expect(steed.mode).toBe('free'); if (farm) expect(stands(game.land, at.x, at.z)).toBe(true);
    expect(Math.hypot(you.x - at.x, you.z - at.z), `ride ${i} at ${at.x}, ${at.z}`).toBeLessThan(0.1);
    go(200, way); expect(Math.hypot(game.position.x - at.x, game.position.z - at.z)).toBeLessThan(1.6);
  }
  expect(rode).toBeGreaterThan(100); expect(backs).toBe(0);
  if (light) { expect(top).toBeGreaterThan(STEED_FAST * 1.05); picked.clear(); learned.gathering = 0; }
  if (farm) { expect(leapt).toBeGreaterThan(100); /* One route gives 0.45 to 0.88, depending only on where its rides begin, and about 0.8 over many. */ expect(seen / passed).toBeGreaterThan(0.5); }
  // The way home and the doors of the caves put a rider somewhere else, on foot, and nothing brings them back to where they rode.
  steed.call(game); go(1500, { dx: 1, dz: 0 }); adventure.moveTo(you, x + 40, z + 40); const there = { x: you.x, z: you.z }; go(800, null);
  for (const at of [you, game.position]) expect(Math.hypot(at.x - there.x, at.z - there.z)).toBeLessThan(0.1);
  expect(steed.mode).toBe('free');
  clock.mockRestore();
}, 60_000);

it('takes nobody through what stands in the way, whatever corners they say they turned at', () => {
  /* Beside an oak. */ const at = { x: 174.12, z: 502.79 }, skip = () => {}, near = Array.from({ length: 3600 }, (_, i) => ({ x: at.x + (i % 60) / 10 - 3, z: at.z + Math.floor(i / 60) / 10 - 3 }));
  // One world for all of them: getting its land ready takes several seconds.
  let now = 1e6, backs = 0; const world = new World(map);
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, tell: (m: ServerMessage) => { if (m.t === 'news' && m.feature === 'steed' && 'back' in (m.news as object)) backs++; } }, true, true, true);
  for (const [i, wrong] of ['x', [[1]], [[NaN, 0]], Array(99).fill([at.x, at.z]), 'blocked', null].entries()) {
    backs = 0; const you = world.join(`Ada ${i}`, 0, { ...at, facing: 0 });
    giveSteed(adventure, you); const says = (ask: Record<string, unknown>) => adventure.receive(you, { t: 'ask', feature: 'steed', ask });
    const blocked = near.find(p => !passable(world.land, p.x, p.z))!; expect(blocked).toBeDefined();
    says({ ...at, way: 0 }); now += 200; says({ ...at, way: 0, by: [[at.x, at.z]] }); expect(backs).toBe(0);
    // Nobody dashes on it either, whatever their browser says.
    you.boots = { charges: 1, recharge: 1000 }; world.receive(you, you.received + 1, [{ dx: 0, dz: 1, dash: 1 }]); expect(world.dashComes(you)).toBe(false);
    now += 200; says({ ...at, way: 0, by: wrong === 'blocked' ? [[blocked.x, blocked.z]] : wrong }); expect(backs).toBe(1);
  }
});
