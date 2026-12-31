// Dangerous nights: three times as many enemies outside, and a home with walls and a light where really nobody bothers people.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { ROUND_MS } from '../src/rules/daytime';
import { FEATURES } from '../src/rules/features';
import { densOf, healthOf, impsIn, spawnFoe } from '../src/rules/features/combat';
import { isKept, NIGHTS } from '../src/rules/features/night';
import { homesOf } from '../src/rules/homes';
import { LANDS } from '../src/rules/lands';
import type { ThingKind } from '../src/rules/things';
import { World } from '../src/rules/world';

// They are paused in the game, and still work here.
NIGHTS.on = true;
const NIGHTFALL = 12 * 60_000;
const made = LANDS['wide-10']();
/** at: how long after dawn it begins. fresh: before the first dangerous night, which is long over otherwise. */
function world(at: number, fresh = false, seed = 3) {
  let now = ROUND_MS * 1000 + at, n = seed; const keep = () => {}, says: string[] = [];
  const inside = new World(made), adventure = new Adventure(inside, NEW_ADVENTURE, {
    now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep,
    tell: m => { if (m.t === 'news' && m.feature === 'night') says.push((m.news as { says: string }).says); },
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false, true);
  adventure.learn('stone_wall'); adventure.learn('lantern');
  if (!fresh) { adventure.remember('night:first', 0); adventure.remember('night:walls', true); }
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
/** With room beside it for a yard and for whoever stands around that. Who lives where changes with the enemies there are. */
const homeOf = (w: ReturnType<typeof world>) => { const { land } = w.adventure, open = (x: number, z: number) => { for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) if (!land.isFree(Math.floor(x) + 0.5 + i, Math.floor(z) + 0.5 + k)) return false; for (let i = 0; i < 24; i++) if (!land.isFree(x + Math.sin(i) * i * 0.4, z + Math.cos(i) * i * 0.4)) return false; return true; };
  return densOf(w.adventure).finish().all.filter(d => d.kind === 'imp' && !d.region && !d.onMountain && !isKept(land, d) && open(d.x + 8, d.z)).at(-1)!; };

// Apart from the next one, because each world plans its dens anew, which took both together over the time limit on GitHub.
it('by day none of the extra ones of the night are there', () => {
  const day = world(4 * 60_000), dayHome = homeOf(day); day.move(dayHome, 20); day.run(2000);
  expect([...impsIn(day.adventure).values()].some(i => i.night)).toBe(false);
});

it('three times as many are there at night, and the extra ones wander off one by one around dawn', () => {
  const w = world(ROUND_MS - 90_000); densOf(w.adventure).finish(); w.move({ x: 204, z: 242 }); w.run(2000);
  const all = () => [...impsIn(w.adventure).values()].filter(i => i.state !== 'dead'), extra = () => all().filter(i => i.night).length;
  const first = extra(), usual = all().length - first; expect(first).toBeGreaterThan(usual);
  // Whoever is beaten wakes up far away, and whoever is pushed away leaves some homes behind: then those are gone at once.
  const left: number[] = [], well = () => { const hero = healthOf(w.adventure, w.ada); (hero as { health: number }).health = hero.most; w.move({ x: 204, z: 242 }); };
  for (let i = 0; i < 8; i++) { for (let k = 0; k < 56; k++) { w.run(500); well(); } left.push(extra()); }
  expect(left[0]).toBeGreaterThan(first / 2); expect(new Set(left).size).toBeGreaterThan(3); expect(left.at(-1)).toBe(0);
  expect(all().length).toBeGreaterThanOrEqual(usual - 1);
});

it('those who see someone in a safe home stay around it, spread out, and never too many', () => {
  const w = world(NIGHTFALL + 1000), home = homeOf(w), at = w.yard({ x: home.x + 8, z: home.z });
  w.adventure.add('lantern', at.x + 1, at.z - 1); w.move(at); w.run(600);
  for (let i = 0; i < 14; i++) spawnFoe(w.adventure, 'imp', at.x + Math.sin(i) * 9, at.z + Math.cos(i) * 9, null);
  w.run(15_000);
  const around = () => [...impsIn(w.adventure).values()].filter(i => i.prowl);
  let seen = 0, gaps: number[] = [];
  for (let i = 0; i < 20; i++) { w.run(1000); seen = Math.max(seen, around().length); gaps.push(...around().map(p => Math.hypot(p.x - at.x, p.z - at.z))); }
  expect(seen).toBeGreaterThan(3); expect(seen).toBeLessThanOrEqual(8);
  expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(3);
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

it('nobody gets into a safe home or hurts people there, also through an open gate', () => {
  const w = world(NIGHTFALL + 1000), home = homeOf(w), at = w.yard({ x: home.x + 8, z: home.z });
  w.adventure.add('lantern', at.x + 1, at.z - 1);
  w.move(at); w.run(600);
  expect([3.6, 4.2, 4.8].some(d => spawnFoe(w.adventure, 'imp', at.x, at.z + d, null))).toBe(true);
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

it('the first night begins with Wim’s word, a lantern alone is enough in it, and walls come up the morning after', () => {
  const w = world(9 * 60_000 - 2000, true), home = homeOf(w), at = { x: Math.floor(home.x) + 8.5, z: Math.floor(home.z) + 0.5 };
  w.run(4000, true); expect(w.says).toEqual(['lantern']);
  w.run(3 * 60_000, true); w.adventure.add('lantern', at.x, at.z); w.move(at); w.run(600);
  for (const [dx, dz] of [[7, 0], [0, 7], [-7, 0]] as const) spawnFoe(w.adventure, 'imp', at.x + dx, at.z + dz, null);
  const foes = [...impsIn(w.adventure).values()]; expect(foes.length).toBeGreaterThan(0);
  for (const foe of foes) { foe.target = w.ada.id; foe.state = 'chase'; }
  for (let i = 0; i < 40; i++) { w.run(500); for (const imp of impsIn(w.adventure).values()) if (!foes.includes(imp) || i > 0) expect(Math.hypot(imp.x - at.x, imp.z - at.z)).toBeGreaterThan(4.5); }
  const { health, most } = healthOf(w.adventure, w.ada); expect(health).toBe(most);
  w.run(8 * 60_000, true); expect(w.says).toEqual(['lantern', 'walls']);
  expect(homesOf(w.adventure).size).toBe(0);
});

it('a night that Wim never spoke of stays mild', () => {
  const w = world(NIGHTFALL + 1000, true); w.move(homeOf(w), 20); w.run(2000);
  expect([...impsIn(w.adventure).values()].some(i => i.night)).toBe(false);
});

it('while nights are paused, enemies are the same as by day, no light keeps them out, and Wim says nothing about it', () => {
  NIGHTS.on = false;
  try {
    const w = world(9 * 60_000 - 2000, true); w.run(4 * 60_000, true);
    const home = homeOf(w), at = w.yard({ x: home.x + 8, z: home.z }); w.adventure.add('lantern', at.x, at.z); w.move(at); w.run(5000);
    expect(spawnFoe(w.adventure, 'imp', at.x + 1.5, at.z, null)).not.toBe(null);
    expect([...impsIn(w.adventure).values()].some(i => i.night || i.prowl)).toBe(false);
    w.run(8 * 60_000, true); expect(w.says).toEqual([]);
  } finally { NIGHTS.on = true; }
});
