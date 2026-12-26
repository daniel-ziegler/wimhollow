// The mist along the edge of the world: thin at first, thicker farther out, and too deep in it you wake up outside, where you went in.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import type { Game } from '../src/client/game';
import { mistOf } from '../src/client/mist';
import { STEP_MS } from '../src/rules/config';
import { FEATURES } from '../src/rules/features';
import { hurtPlayer, isDown } from '../src/rules/features/combat';
import { MIST, mistAt, openGround } from '../src/rules/features/mist';
import { LANDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

const map = LANDS['forest-2']();

function woods() {
  let now = 1e12;
  const world = new World(map), told: { to: Player | undefined; message: ServerMessage }[] = [], keep = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => 0.5, tell: (message, to) => { told.push({ message, to }); }, cleared: keep,
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false);
  const join = (name: string, x: number, z: number) => { const p = world.join(name, 0, { x, z, facing: 0 }); adventure.joined(p); return p; };
  const step = () => { now += STEP_MS; const moved = world.step(STEP_MS); FEATURES.mist.step!(adventure); return moved; };
  const led = () => told.flatMap(({ message: m, to }) => (m.t === 'news' && m.feature === 'mist' ? [to] : []));
  return { adventure, world, join, step, led };
}
const fromStart = (p: Player) => Math.hypot(p.x - map.spawn.x, p.z - map.spawn.z);

describe('the mist', () => {
  it('begins clear, thickens all the way out on every side, and is full before anyone can reach the edge', () => {
    for (const { size } of [map, { size: 168 }]) for (const at of [(d: number) => [d, size / 2], (d: number) => [size - d, size / 2], (d: number) => [size / 2, d], (d: number) => [size / 2, size - d]] as const) {
      const thick = (d: number) => { const [x, z] = at(d); return mistAt({ size }, x!, z!); };
      expect(thick(MIST.begins + 0.1)).toBeLessThan(0);
      for (let d = MIST.begins; d > 0; d -= 0.5) expect(thick(d - 0.5)).toBeGreaterThan(thick(d));
      expect(thick(MIST.turns)).toBeCloseTo(1);
    }
    expect(mistAt(map, map.spawn.x, map.spawn.z)).toBeLessThan(0);
  });
  it('leaves people alone while it is thin, and lays them down outside where they went in, with all they carry', () => {
    const w = woods(), ada = w.join('Ada', 61, 110), ben = w.join('Ben', map.spawn.x, map.spawn.z);
    w.adventure.give(ada, { branch: 3 });
    let before = { x: ada.x, z: ada.z }, last = before, thin = 0;
    for (let i = 1; i <= 300 && !w.led().length; i++) {
      if (mistAt(map, ada.x, ada.z) < MIST.outside) last = { x: ada.x, z: ada.z };
      else thin++;
      before = { x: ada.x, z: ada.z };
      w.world.receive(ada, i, [{ dx: 0.4, dz: 0.9 }]); w.step();
    }
    expect(thin).toBeGreaterThan(20); // plenty of time to turn around
    expect(mistAt(map, before.x, before.z)).toBeGreaterThan(0.9);
    expect(mistAt(map, ada.x, ada.z)).toBeLessThan(MIST.outside);
    expect(Math.hypot(ada.x - last.x, ada.z - last.z)).toBeLessThan(MIST.search);
    expect(w.adventure.bag(ada)).toEqual({ branch: 3 });
    expect(w.led()).toEqual([undefined]); // everyone sees them lie there
    expect(fromStart(ben)).toBeLessThan(2);
    expect(w.step()).toContain(ada); // everyone hears where they are now
  });
  it('wakes people on open ground, wherever they go in and whichever world it is', () => {
    const w = woods(), { land } = w.world, mid = map.size / 2, far = mid - MIST.begins - 3;
    const rooms: number[] = [];
    for (let a = 0; a < 72; a++) {
      const way = a / 72 * Math.PI * 2, long = far / Math.max(Math.abs(Math.sin(way)), Math.abs(Math.cos(way))), from = land.nearestFree(mid + Math.sin(way) * long, mid + Math.cos(way) * long);
      const at = openGround(w.adventure, from);
      const room = Math.min(...map.scenery.map(s => Math.hypot(s.x - at.x, s.z - at.z) - s.radius));
      rooms.push(room);
      expect(room).toBeGreaterThan(1.8);
      expect(land.isFree(at.x, at.z)).toBe(true);
      expect(mistAt(map, at.x, at.z)).toBeLessThan(MIST.outside);
    }
    expect(rooms.sort((a, b) => a - b)[36]).toBeGreaterThan(2.8);
  });
  it('keeps them safe while they sleep and just after, and no longer', () => {
    const w = woods(), ada = w.join('Ada', 61, map.size - 1);
    ada.z = map.size - 1; // joining puts people where the mist is a little thinner
    w.step();
    const hurts = () => hurtPlayer(w.adventure, ada, 10, 0, 0), wait = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) w.step(); };
    expect(hurts()).toBe(false);
    wait(MIST.sleep); expect(hurts()).toBe(false);
    wait(MIST.calm); expect(hurts()).toBe(true);
  });
  it('brings someone who arrives deep inside straight out of it', () => {
    const w = woods(), ada = w.join('Ada', 126, 126);
    w.step();
    expect(mistAt(map, ada.x, ada.z)).toBeLessThan(0);
    expect(fromStart(ada)).toBeGreaterThan(30);
  });
  it('leaves someone who is knocked out to wake up at the start by themselves', () => {
    const w = woods(), ada = w.join('Ada', 72.5, map.size - 1);
    hurtPlayer(w.adventure, ada, 1000, 0, 0);
    expect(isDown(w.adventure, ada)).toBe(true);
    w.step();
    expect(w.led()).toEqual([]);
  });
  it('keeps you still from the moment all is white, and white until the server says that you sleep', () => {
    const at = { x: 61, z: map.size - 5 }, game = { position: at, land: { map }, me: {}, you: 7 } as unknown as Game, mine = mistOf(game);
    const look = (now: number) => { mine.frame(now); return { white: mine.white, still: mine.still(now) }; };
    for (let now = 0; mistAt(map, at.x, at.z) < 1; now += 50) { expect(look(now)).toEqual({ white: false, still: false }); at.z += 0.1; }
    expect(look(5000)).toEqual({ white: true, still: true });
    at.z = map.size - 25; // put down outside, before the news of it
    expect(look(5200)).toEqual({ white: true, still: true });
    mine.fell(7, 5300);
    expect(look(5300)).toEqual({ white: true, still: true });
    expect(look(5300 + MIST.sleep - 1)).toEqual({ white: false, still: true });
    expect(look(5300 + MIST.sleep)).toEqual({ white: false, still: false });
  });
  it('lets you walk again if the server never says so', () => {
    const at = { x: 61, z: map.size - 1 }, mine = mistOf({ position: at, land: { map }, me: {}, you: 7 } as unknown as Game);
    mine.frame(1000); at.z = map.size - 25; mine.frame(4000);
    expect([mine.white, mine.still(4000)]).toEqual([false, false]);
  });
});
