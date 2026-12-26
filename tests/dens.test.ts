// Where wild enemies live: evenly over the whole land, each kind in its own way, and away from what has a purpose.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { FEATURES } from '../src/rules/features';
import { densOf, spawnFoe } from '../src/rules/features/combat';
import { DENS } from '../src/rules/features/dens';
import { toGrove } from '../src/rules/features/grove';
import { gardenAt, gardensIn } from '../src/rules/features/imps';
import { IMP_KIND_IDS } from '../src/rules/features/kinds';
import { LANDS, WORLDS } from '../src/rules/lands';
import { World } from '../src/rules/world';

const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
function world(seed = 1) {
  let now = 1e12, n = seed, imps: number[][] = [];
  const keep = () => {}, made = new World(LANDS[WORLDS.prototype]());
  const adventure = new Adventure(made, NEW_ADVENTURE, {
    now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep,
    tell: m => { const news = m.t === 'news' && m.feature === 'combat' && (m.news as { imps?: number[][] }).imps; if (news) imps = news; },
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false);
  const ada = made.join('Ada', 0, { ...made.land.map.spawn, facing: 0 }); adventure.joined(ada);
  const run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; FEATURES.combat.step!(adventure); } };
  return { adventure, ada, map: made.land.map, run, get imps() { return imps; } };
}

it('homes keep away from the start, the puzzles, the ruin, the boss and the chests, wherever chance puts them', () => {
  for (const seed of [1, 7, 99]) {
    const { map, adventure } = world(seed), homes = densOf(adventure).all, things = [...adventure.things.values()], gardens = gardensIn(things);
    for (const h of homes) {
      expect(far(h, map.spawn)).toBeGreaterThanOrEqual(DENS.start);
      expect(gardenAt(gardens, h)).toBe(null); expect(toGrove(map, h)).toBeGreaterThan(0);
      expect(far(h, map.boss!)).toBeGreaterThanOrEqual(DENS.boss); expect(far(h, map.keyChest!)).toBeGreaterThanOrEqual(DENS.chest);
      for (const t of things) if (t.kind === 'ruin') expect(far(h, t)).toBeGreaterThanOrEqual(DENS.ruin);
    }
  }
});

it('only homes near someone are lived in, and beaten ones fill up again after a while', () => {
  const w = world(), homes = densOf(w.adventure).all, home = homes.filter(h => h.kind === 'imp').at(-1)!;
  w.run(1000);
  expect(home.used).toBe(false);
  w.ada.x = home.x + 20; w.ada.z = home.z; w.run(1000);
  const near = () => w.imps.filter(i => far({ x: i[1]!, z: i[2]! }, home) < 9 && IMP_KIND_IDS[i[8]!] === 'imp').length, many = home.left;
  expect(near()).toBe(many);
  // All of them are beaten.
  for (let i = 0; i < many; i++) densOf(w.adventure).beaten(home);
  expect(home.left).toBe(0);
  w.ada.x = w.map.spawn.x; w.ada.z = w.map.spawn.z; w.run(500);
  w.ada.x = home.x + 20; w.ada.z = home.z; w.run(1000);
  expect(near()).toBe(0);
  w.run(DENS.back);
  expect(near()).toBeGreaterThan(0);
});

it('nobody grows beside what people built', () => {
  const w = world(), home = densOf(w.adventure).all.find(h => h.kind === 'imp')!;
  w.ada.x = 1; w.ada.z = 1;
  w.adventure.add('workbench', home.x, home.z);
  w.ada.x = home.x + 20; w.ada.z = home.z; w.run(1000);
  expect(home.used).toBe(false);
  expect(spawnFoe(w.adventure, 'imp', home.x + 2, home.z)).not.toBe(null);
});
