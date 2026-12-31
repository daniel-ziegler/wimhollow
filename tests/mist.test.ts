// The mist along the edge of the world: thin at first, thicker farther out, and too deep in it you wake up outside, where you went in.
import { describe, expect, it } from 'vitest';
import { inWest, westBy } from '../src/rules/moved';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import type { Game } from '../src/client/game';
import { mistOf } from '../src/client/mist';
import { STEP_MS } from '../src/rules/config';
import { FEATURES } from '../src/rules/features';
import { isMistCleared, MIST, mistAt, openGround } from '../src/rules/features/mist';
import { LANDS, WORLDS } from '../src/rules/lands';
import { ARRIVES, fromMarket, LIGHT_AT } from '../src/rules/market';
import { CLIMB_BRIDGE, fromMountain, GATE, mountainOf } from '../src/rules/mountain';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

const map = LANDS['forest-2']();

function woods(land = map) {
  let now = 1e12;
  const world = new World(land), told: { to: Player | undefined; message: ServerMessage }[] = [], keep = () => {};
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
  it('brings someone who arrives deep inside straight out of it', () => {
    const w = woods(), ada = w.join('Ada', 126, 126);
    w.step();
    expect(mistAt(map, ada.x, ada.z)).toBeLessThan(0);
    expect(fromStart(ada)).toBeGreaterThan(30);
  });
  it('keeps everyone off the mountain who has no light, until a friend carries one into the mist, which clears it for good', () => {
    const w = woods(LANDS['forest-14']()), spot = fromMountain(-12, 32), start = fromMountain(GATE.u, GATE.v + 4), ada = w.join('Ada', start.x, start.z);
    const enter = (p: Player) => { w.adventure.moveTo(p, spot.x, spot.z); w.step(); return mountainOf({ mountain: true }).isBeyond(p.x, p.z); };
    expect(enter(ada)).toBe(false);
    expect(Math.hypot(ada.x - start.x, ada.z - start.z)).toBeLessThan(MIST.search);
    const ben = w.join('Ben', start.x, start.z);
    w.adventure.remember(`ending:${w.adventure.key(ben)}`, 'seen');
    expect(enter(ada)).toBe(false);
    expect(enter(ben)).toBe(true);
    w.adventure.moveTo(ben, start.x, start.z);
    expect(enter(ada)).toBe(true);
    expect(isMistCleared(w.adventure)).toBe(true);
  });
  it.each([WORLDS.wide, WORLDS.divided])('has a light in the temple of %s that everyone can reach and take, and that opens the way', name => {
    const land = LANDS[name](), w = woods(land), start = mountainOf(land).beforeVeil, spot = land.mountain === 'climb' ? fromMountain((CLIMB_BRIDGE.foot.u + CLIMB_BRIDGE.ends.u) / 2, (CLIMB_BRIDGE.foot.v + CLIMB_BRIDGE.ends.v) / 2) : fromMountain(-12, 32), ada = w.join('Ada', start.x, start.z);
    const take = () => FEATURES.mist.ask!(w.adventure, ada, { take: true }), enter = () => { w.adventure.moveTo(ada, spot.x, spot.z); w.step(); return mountainOf(land).isBeyond(ada.x, ada.z); };
    take();
    expect(enter()).toBe(false);
    // On foot from where the way through the cliffs ends.
    const from = fromMarket(ARRIVES.r, ARRIVES.u, westBy(land)), light = inWest(land, LIGHT_AT), seen = new Set(['0,0']), next = [[0, 0]];
    let there = false;
    for (const [i, j] of next) for (const [a, b] of [[i! + 1, j!], [i! - 1, j!], [i!, j! + 1], [i!, j! - 1]] as const) {
      const x = from.x + a / 2, z = from.z + b / 2;
      if (seen.has(`${a},${b}`) || Math.hypot(a, b) > 130 || !w.world.land.isFree(x, z)) continue;
      seen.add(`${a},${b}`); next.push([a, b]); there ||= Math.hypot(x - light.x, z - light.z) < 1;
    }
    expect(there).toBe(true);
    w.adventure.moveTo(ada, light.x, light.z);
    take();
    expect(enter()).toBe(true);
    expect(isMistCleared(w.adventure)).toBe(true);
  });
  it('lets you walk again if the server never says so', () => {
    const at = { x: 61, z: map.size - 1 }, mine = mistOf({ position: at, land: { map }, me: {}, you: 7 } as unknown as Game);
    mine.frame(1000); at.z = map.size - 25; mine.frame(4000);
    expect([mine.white, mine.still(4000)]).toEqual([false, false]);
  });
});
