// Thistlehogs: they wander, greet people, curl up, and never hurt anyone.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { FEATURES } from '../src/rules/features';
import { densOf } from '../src/rules/features/combat';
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
  // Only the hogs run here, and the others among them wait until all enemies have their homes.
  densOf(adventure);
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
    // One near the start, and the others all over the forest.
    expect(hogs).toHaveLength(1 + HOG.others);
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

  it('take one treat and dig up one thing for it, however often someone asks', () => {
    const w = woods();
    w.run(5000);
    const [hog] = allHogs(w.adventure), feed = () => FEATURES.hogs.ask!(w.adventure, w.ada, { feed: hog!.id, treat: 'unicorn_carrot' });
    w.adventure.give(w.ada, { unicorn_carrot: 3 });
    Object.assign(w.ada, { x: hog!.x + 0.8, z: hog!.z });
    feed(); feed();
    w.run(HOG.munch + HOG.dig + 1000);
    Object.assign(w.ada, { x: hog!.x + 0.8, z: hog!.z });
    feed();
    w.run(HOG.munch + HOG.dig + 1000);
    expect(w.adventure.bag(w.ada).unicorn_carrot).toBe(2);
    expect([...w.adventure.thingsOf('loot')]).toHaveLength(1);
  });
});
