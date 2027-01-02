// The Spirit Lamp promises that no enemy appears where its light falls: not in a home that was there before, not after a restart, and not at its edge.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { FEATURES } from '../src/rules/features';
import { densOf, impsIn, spawnFoe } from '../src/rules/features/combat';
import { benchSpot } from '../src/rules/features/crafting';
import { DENS } from '../src/rules/features/dens';
import { LESSONS, traderSpot } from '../src/rules/features/trader';
import { LANDS, WORLDS } from '../src/rules/lands';
import { far } from '../src/rules/numbers';
import { LAMPLIGHT_REACH, shinesOnHome } from '../src/rules/spirit-lamp';
import { World } from '../src/rules/world';

const map = LANDS[WORLDS.divided]();
function world(saved: Partial<typeof NEW_ADVENTURE> = {}, seed = 5) {
  let now = 1e12, n = seed;
  const keep = () => {}, made = new World(map), adventure = new Adventure(made, { ...NEW_ADVENTURE, ...saved }, { now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, false, true);
  const ada = made.join('Ada', 0, { ...map.spawn, facing: 0 }); adventure.joined(ada);
  const dens = densOf(adventure).finish(), born = new Set<number>(), inside: string[] = [];
  /** Lets time go by, and looks at where each enemy is in the step in which it appears. */
  const run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) {
    now += STEP_MS; FEATURES.combat.step!(adventure);
    for (const imp of impsIn(adventure).values()) if (!born.has(imp.id)) { born.add(imp.id); if ([...adventure.thingsOf('spirit_lamp')].some(l => far(l, imp) < LAMPLIGHT_REACH - 0.2)) inside.push(`${imp.kind} ${imp.x} ${imp.z}`); }
  } };
  const at = (x: number, z: number) => { ada.x = x; ada.z = z; };
  return { adventure, ada, dens, run, at, inside, born, skip: (ms: number) => { now += ms; } };
}
const living = (w: ReturnType<typeof world>, home: { x: number; z: number }) => [...impsIn(w.adventure).values()].filter(i => i.troupe.band === home && i.state !== 'dead');

it('no enemy appears in its light, on the ground or on the mountain, and they come back once it is gone', () => {
  const w = world(), all = w.dens.all.filter(d => !shinesOnHome(w.adventure.land, d) && Math.abs(d.x - map.spawn.x) + Math.abs(d.z - map.spawn.z) > 200), homes = [...all.filter(d => !d.onMountain).slice(0, 3), ...all.filter(d => d.onMountain).slice(0, 2)];
  expect(homes.length).toBe(5);
  for (const home of homes) {
    // Somebody lived there before the lamp came. They stay, and once they are beaten nobody follows.
    w.at(home.x + 20, home.z); w.run(1000); expect(living(w, home).length, home.kind).toBeGreaterThan(0);
    const lamp = w.adventure.add('spirit_lamp', home.x, home.z);
    for (const imp of living(w, home)) { (impsIn(w.adventure) as Map<number, typeof imp>).delete(imp.id); w.dens.beaten(home); }
    // A camp only comes back at night, so that takes longer than for a pack (backOf).
    w.skip(Math.max(DENS.back, w.dens.backOf(home)) + 1000); w.run(12_000);
    expect(living(w, home).filter(i => far(i, home) < LAMPLIGHT_REACH)).toEqual([]);
    for (let a = 0; a < 6; a++) expect(spawnFoe(w.adventure, 'imp', home.x + Math.sin(a) * (LAMPLIGHT_REACH - 0.1), home.z + Math.cos(a) * (LAMPLIGHT_REACH - 0.1))).toBe(null);
    w.adventure.remove(lamp); w.skip(DENS.back + 11_000);
    // Some kinds need much room, so they may try a few times. The neighbors may have beaten Ada, who then woke up elsewhere.
    // A beaten camp waits until nobody is closer than DENS.unseen, so not exactly that far.
    for (let i = 0; i < 20 && !living(w, home).length; i++) { w.at(home.x + DENS.unseen + 4, home.z); w.skip(10_000); w.run(200); }
    expect(living(w, home).length, `${home.kind} back`).toBeGreaterThan(0);
  }
  expect(w.inside).toEqual([]);
});
it('homes just outside send nobody in as they appear, and none is planned in there after a restart', () => {
  const first = world(), homes = first.dens.all.filter(d => !d.onMountain && !shinesOnHome(first.adventure.land, d)).filter((_, i) => i % 12 === 0), things = homes.map((h, i) => ({ id: 900_000 + i, kind: 'spirit_lamp' as const, x: h.x + 10, z: h.z + 10, state: {} }));
  const w = world({ things }, 11);
  expect(w.adventure.thingsOf('spirit_lamp').length).toBe(things.length);
  // Those near the start always have the same place. Under a lamp they look for a spot beside its light, or stay away, which the end of this test sees.
  for (const d of w.dens.all.filter(d => !d.start)) for (const lamp of things) expect(far(d, lamp)).toBeGreaterThanOrEqual(LAMPLIGHT_REACH);
  for (const lamp of things.slice(0, 12)) { w.at(lamp.x, lamp.z); w.run(1500); }
  expect(w.born.size).toBeGreaterThan(0); expect(w.inside).toEqual([]);
});
it('can’t shine on a boss or the first imps, who always come back', () => {
  const { adventure: { land } } = world(), first = map.places!.firstImps;
  for (const at of [map.mantis!, map.ram!, map.boss!, { x: first[0], z: first[1] }]) expect(benchSpot(land, [], at.x + 9, at.z + 9, 'spirit_lamp')).toBe(null);
});
it('is taught by Ondalo once, for its price and only up close', () => {
  const { adventure, ada, at } = world(), spot = traderSpot(map)!, learn = () => adventure.receive(ada, { t: 'ask', feature: 'trader', ask: { learn: 'spirit_lamp' } }), price = LESSONS.spirit_lamp;
  adventure.give(ada, { glow_gem: price.glow_gem * 2, glowcap: price.glowcap * 2 });
  adventure.remember(`canoe:rode:${adventure.key(ada)}`, true);
  learn(); expect(adventure.hasLearned(ada, 'spirit_lamp')).toBe(false);
  at(spot.x + 2, spot.z); learn(); learn();
  expect(adventure.hasLearned(ada, 'spirit_lamp')).toBe(true); expect(adventure.bag(ada)).toMatchObject(price);
});
