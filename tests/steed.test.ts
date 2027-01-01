// Whoever gets off the Spirit Mount is where they see themselves: the browser moves it, and the rules have to follow everywhere, also on the mountain, whose places are below 0.
import { expect, it, vi } from 'vitest';
import { Game } from '../src/client/game';
import { hearSteed, Steed } from '../src/client/steed/ride';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { giveSteed } from '../src/rules/features/steed';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { World } from '../src/rules/world';

const map = LANDS[WORLDS.divided]();

it.each([
  ['the Hot Springs on the mountain', 117, -214.6], ['the Giant Trees', 118, 514], ['a ruin with a pond', 132, 210],
])('riding and getting off at %s leaves you there', (_, x, z) => {
  let now = 1e6; const clock = vi.spyOn(performance, 'now').mockImplementation(() => now), skip = () => {};
  const world = new World(map), you = world.join('Ada', 0, { x, z, facing: 0 }), steed = new Steed(); let backs = 0, here = false;
  const game = new Game(WORLDS.divided, m => { if (m.t === 'walk') world.receive(you, m.seq, m.moves, m.face); return true; }, true, true, map);
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => 1e12 + now, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, tell: (m: ServerMessage) => { if (m.t === 'news' && m.feature === 'steed' && 'back' in (m.news as object)) { backs++; steed.end(); } else if (here && m.t !== 'news') game.receive(m, now); } }, true, true, true);
  game.receive({ t: 'welcome', you: you.id, tick: 0, players: [{ id: you.id, name: 'Ada', look: 0, x: you.x, z: you.z, facing: 0 }], objects: [], wild: { land: WORLDS.divided, felled: [], cleared: [] }, adventure: structuredClone(adventure.welcome(you)) } as unknown as ServerMessage, now);
  here = true; giveSteed(adventure, you); hearSteed(game, true); steed.placed = true; steed.tells = at => adventure.receive(you, { t: 'ask', feature: 'steed', ask: at });
  const go = (ms: number, way: { dx: number; dz: number } | null) => {
    for (let t = 0; t < ms; t += 10) {
      now += 10; if (steed.rides) steed.steer(way);
      game.advance(now, 10, () => (steed.rides ? null : way)); steed.update(game, 0.01);
      if (steed.mode === 'down') { const u = Math.min(1, steed.t / steed.drops); Object.assign(steed.rider, { x: steed.from.x + (steed.launch.x - steed.from.x) * u, z: steed.from.z + (steed.launch.z - steed.from.z) * u }); } else Object.assign(steed.rider, { x: steed.x, z: steed.z });
      if (steed.rides) game.carry({ ...steed.rider, facing: steed.facing });
      if (t % STEP_MS === 0) { const moved = world.step(STEP_MS); adventure.step(); if (moved.length) game.receive({ t: 'tick', tick: world.tick, moved: moved.map(p => [p.id, p.x, p.z, p.facing, p.story]), ack: you.ack } as unknown as ServerMessage, now); }
    }
  };
  let rode = 0;
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4, way = { dx: Math.sin(a), dz: Math.cos(a) }, from = { ...game.position };
    steed.call(game); go(1500 + i * 90, way); steed.getOff(); go(1600, null);
    const at = { ...game.position }; rode += Math.hypot(at.x - from.x, at.z - from.z);
    expect(steed.mode).toBe('free');
    expect(Math.hypot(you.x - at.x, you.z - at.z), `ride ${i} at ${at.x}, ${at.z}`).toBeLessThan(0.1);
    go(200, way); expect(Math.hypot(game.position.x - at.x, game.position.z - at.z)).toBeLessThan(1.6);
  }
  expect(rode).toBeGreaterThan(100); expect(backs).toBe(0);
  // The way home and the doors of the caves put a rider somewhere else, on foot, and nothing brings them back to where they rode.
  steed.call(game); go(1500, { dx: 1, dz: 0 }); adventure.moveTo(you, x + 40, z + 40); const there = { x: you.x, z: you.z }; go(800, null);
  for (const at of [you, game.position]) expect(Math.hypot(at.x - there.x, at.z - there.z)).toBeLessThan(0.1);
  expect(steed.mode).toBe('free');
  clock.mockRestore();
}, 60_000);
