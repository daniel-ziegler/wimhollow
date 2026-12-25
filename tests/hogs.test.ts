// Thistlehogs: they wander, greet people, curl up, and never hurt anyone.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { FEATURES } from '../src/rules/features';
import { allHogs, HOG, type HogNews } from '../src/rules/features/hogs';
import { gardenAt, gardensIn } from '../src/rules/features/imps';
import { LANDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

/** The real forest. `seed` starts a small random row, so that every run is the same. */
function woods(seed = 1) {
  let now = 1e12, n = seed;
  const world = new World(LANDS['forest-1']()), told: { to: Player | undefined; message: ServerMessage }[] = [], keep = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, tell: (message, to) => { told.push({ message, to }); }, cleared: keep,
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false);
  const { spawn } = world.land.map, ada = world.join('Ada', 0, { ...spawn, facing: 0 });
  adventure.joined(ada);
  const run = (ms: number, each?: () => void) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; FEATURES.hogs.step!(adventure); each?.(); } };
  const news = () => told.flatMap(({ message: m }) => (m.t === 'news' && m.feature === 'hogs' ? [m.news as unknown as HogNews] : []));
  return { adventure, world, ada, run, news };
}
const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('thistlehogs', () => {
  it('settle in the forest and wander near home, never into trees, water or a fence puzzle', () => {
    const w = woods(), { land } = w.world, gardens = gardensIn(w.adventure.thingsOf('garden'));
    w.world.leave(w.ada.id);
    w.run(5000);
    const hogs = allHogs(w.adventure), walked = new Map(hogs.map(h => [h.id, 0]));
    expect(hogs).toHaveLength(HOG.count);
    let last = hogs.map(h => ({ x: h.x, z: h.z }));
    w.run(120_000, () => {
      hogs.forEach((h, i) => {
        walked.set(h.id, walked.get(h.id)! + gap(h, last[i]!));
        expect(land.isFree(h.x, h.z)).toBe(true);
        expect(gardenAt(gardens, h)).toBe(null);
        expect(gap(h, h.home)).toBeLessThan(HOG.roam + 1);
      });
      last = hogs.map(h => ({ x: h.x, z: h.z }));
    });
    for (const far of walked.values()) expect(far).toBeGreaterThan(3);
  });
  it('turn to someone who comes close, then go on with their day', () => {
    const w = woods();
    w.run(5000);
    const hog = allHogs(w.adventure)[0]!;
    w.ada.x = hog.x + 1.2; w.ada.z = hog.z;
    w.run(1500);
    expect(hog.state).toBe('greet');
    expect(Math.abs(hog.facing - Math.atan2(w.ada.x - hog.x, w.ada.z - hog.z))).toBeLessThan(0.1);
    w.run(HOG.greet);
    expect(hog.state).not.toBe('greet');
  });
  it('curl up when someone walks into them, and open again', () => {
    const w = woods();
    w.run(5000);
    const hog = allHogs(w.adventure)[0]!;
    w.ada.x = hog.x + 0.1; w.ada.z = hog.z;
    w.run(STEP_MS);
    expect(hog.state).toBe('curl');
    w.ada.x += 8;
    w.run(HOG.curl + 200);
    expect(hog.state).toBe('sniff');
  });
  it('are told only to people who could see them, and once to someone who is far away', () => {
    const w = woods();
    w.run(5000);
    expect(w.news().at(-1)!.hogs).toHaveLength(HOG.count);
    w.ada.x = 1; w.ada.z = 1;
    const before = w.news().length;
    w.run(2000);
    expect(w.news().slice(before).map(n => n.hogs.length)).toEqual([0]);
  });
});
