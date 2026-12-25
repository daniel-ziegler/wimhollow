// The mist along the edge of the world: thin at first, thicker farther out, and too deep in it you are back at the start.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { FEATURES } from '../src/rules/features';
import { hurtPlayer, isDown } from '../src/rules/features/combat';
import { MIST, mistAt } from '../src/rules/features/mist';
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
  it('leaves people alone while it is thin, and leads them back from deep inside with all they carry', () => {
    const w = woods(), ada = w.join('Ada', 61.5, 116.5), ben = w.join('Ben', map.spawn.x, map.spawn.z);
    w.adventure.give(ada, { branch: 3 });
    expect(mistAt(map, ada.x, ada.z)).toBeGreaterThan(0);
    w.step();
    expect(fromStart(ada)).toBeGreaterThan(40);
    for (let i = 1; i <= 200 && fromStart(ada) > 5; i++) { w.world.receive(ada, i, [{ dx: 0.4, dz: 0.9 }]); w.step(); }
    expect(fromStart(ada)).toBeLessThan(2);
    expect(w.adventure.bag(ada)).toEqual({ branch: 3 });
    expect(w.led()).toEqual([ada]);
    expect(fromStart(ben)).toBeLessThan(2);
    expect(w.step()).toContain(ada); // everyone hears where they are now
  });
  it('leaves someone who is knocked out to wake up at the start by themselves', () => {
    const w = woods(), ada = w.join('Ada', 72.5, 126);
    hurtPlayer(w.adventure, ada, 1000, 0, 0);
    expect(isDown(w.adventure, ada)).toBe(true);
    w.step();
    expect(w.led()).toEqual([]);
  });
});
