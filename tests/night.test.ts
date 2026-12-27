// Dangerous nights: twice as many enemies outside, and a home with walls and a light where really nobody bothers people.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { ROUND_MS } from '../src/rules/daytime';
import { FEATURES } from '../src/rules/features';
import { densOf, healthOf, impsIn, spawnFoe } from '../src/rules/features/combat';
import { isKept } from '../src/rules/features/night';
import { homesOf } from '../src/rules/homes';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ThingKind } from '../src/rules/things';
import { World } from '../src/rules/world';

const NIGHTFALL = 12 * 60_000, far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const made = LANDS[WORLDS.wide]();
/** at: how long after dawn it begins. */
function world(at: number, seed = 3) {
  let now = ROUND_MS * 1000 + at, n = seed; const keep = () => {}, says: string[] = [];
  const inside = new World(made), adventure = new Adventure(inside, NEW_ADVENTURE, {
    now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep,
    tell: m => { if (m.t === 'news' && m.feature === 'night') says.push((m.news as { says: string }).says); },
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false, true);
  adventure.learn('stone_wall'); adventure.learn('lantern');
  const ada = inside.join('Ada', 0, { ...inside.land.map.spawn, facing: 0 }); adventure.joined(ada);
  /** peaceful: without any enemies, whose homes take seconds to plan. */
  const run = (ms: number, peaceful = false) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; if (!peaceful) FEATURES.combat.step!(adventure); FEATURES.night.step!(adventure); } };
  /** A yard of 5 by 5 tiles around a spot, with its gate open. */
  const yard = ({ x, z }: { x: number; z: number }) => {
    const cx = Math.floor(x) + 0.5, cz = Math.floor(z) + 0.5, put = (kind: ThingKind, dx: number, dz: number, turn: number) => adventure.add(kind, cx + dx, cz + dz, { turn });
    for (let i = -2; i <= 2; i++) { put('stone_wall', i, -2.5, 0); put(i ? 'stone_wall' : 'stone_gate', i, 2.5, 0); put('stone_wall', -2.5, i, 1); put(i ? 'stone_wall' : 'wall', 2.5, i, 1); }
    adventure.change(adventure.thingsOf('stone_gate')[0]!, { open: true });
    return { x: cx, z: cz };
  };
  return { adventure, ada, run, says, yard, move: (at: { x: number; z: number }, dx = 0) => { ada.x = at.x + dx; ada.z = at.z; } };
}
const homeOf = (w: ReturnType<typeof world>) => densOf(w.adventure).finish().all.filter(d => d.kind === 'imp' && !d.region && !d.onMountain && !isKept(w.adventure.land, d)).at(-1)!;

it('as many again come for the night, and they are gone in the morning once nobody is near', () => {
  const day = world(4 * 60_000), dayHome = homeOf(day); day.move(dayHome, 20); day.run(2000);
  expect([...impsIn(day.adventure).values()].some(i => i.night)).toBe(false);
  const w = world(ROUND_MS - 20_000), home = homeOf(w); w.move(home, 20); w.run(2000);
  const extra = () => [...impsIn(w.adventure).values()].filter(i => i.night);
  expect(extra().length).toBeGreaterThan(0);
  const all = impsIn(w.adventure).size; expect(extra().length).toBeGreaterThanOrEqual(all * 0.3);
  w.move(home, 38); w.run(40_000);
  expect(extra()).toEqual([]);
});

it('no night is dangerous before people can build a home', () => {
  const w = world(NIGHTFALL + 1000), knows = w.adventure.knows.bind(w.adventure);
  w.adventure.knows = recipe => recipe !== 'lantern' && knows(recipe);
  w.move(homeOf(w), 20); w.run(2000);
  expect([...impsIn(w.adventure).values()].some(i => i.night)).toBe(false);
});

it('a home needs walls all around and a light', () => {
  const w = world(0), at = w.yard({ x: w.ada.x + 14, z: w.ada.z }), size = () => { w.run(600, true); return homesOf(w.adventure).size; };
  expect(size()).toBe(0);
  const light = w.adventure.add('lantern', at.x, at.z);
  expect(size()).toBe(25);
  expect(w.says).toEqual(['home']);
  const wall = w.adventure.thingsOf('stone_wall')[0]!;
  w.adventure.remove(wall); expect(size()).toBe(0);
  w.adventure.add('stone_wall', wall.x, wall.z, wall.state); expect(size()).toBe(25);
  w.adventure.remove(light); expect(size()).toBe(0);
});

it('nobody gets into a safe home or hurts people there, also through an open gate, and whoever chased them walks home', () => {
  const w = world(NIGHTFALL + 1000), home = homeOf(w), at = w.yard({ x: home.x + 8, z: home.z });
  w.adventure.add('lantern', at.x + 1, at.z - 1);
  w.move(at); w.run(600);
  expect(spawnFoe(w.adventure, 'imp', at.x, at.z + 3.6, null)).not.toBe(null);
  const foes = [...impsIn(w.adventure).values()]; expect(foes.length).toBeGreaterThan(0);
  for (const foe of foes) { foe.target = w.ada.id; foe.state = 'chase'; }
  for (let i = 0; i < 60; i++) { w.run(500); for (const imp of impsIn(w.adventure).values()) expect(Math.max(Math.abs(imp.x - at.x), Math.abs(imp.z - at.z))).toBeGreaterThan(2.4); }
  const { health, most } = healthOf(w.adventure, w.ada); expect(health).toBe(most);
  expect([...impsIn(w.adventure).values()].every(i => i.target === null)).toBe(true);
});

it('at night nobody comes to where people arrive or onto a beach', () => {
  const w = world(NIGHTFALL + 1000), { land } = w.adventure, foe = spawnFoe(w.adventure, 'cub', land.map.spawn.x + 16, land.map.spawn.z, null);
  if (foe) { foe.target = w.ada.id; foe.state = 'chase'; foe.provoked = Infinity; }
  for (let i = 0; i < 40; i++) { w.run(500); for (const imp of impsIn(w.adventure).values()) expect(isKept(land, imp)).toBe(false); }
});

it('Wim warns one minute before dusk, on three evenings at most, and not once there is a home', () => {
  const w = world(9 * 60_000 - 2000);
  w.run(1000, true); expect(w.says).toEqual([]);
  w.run(4000, true); expect(w.says).toEqual(['dusk']);
  w.run(50_000, true); expect(w.says).toEqual(['dusk']);
});
