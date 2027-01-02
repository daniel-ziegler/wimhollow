// Rare trees and the rocks of the Mushroom Hollow come into worlds that people already live in, and the trees move around there for good.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import '../src/rules/features';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { Thing } from '../src/rules/things';
import { World } from '../src/rules/world';

const map = LANDS[WORLDS.divided](), WOODS = ['golden', 'moon', 'ember'], ORES = ['rose_quartz', 'nightglass'];
/** A world whose save outlives it: `open` starts it again from only what was saved. */
function saved() {
  let now = 1e12, seed = 7; const heard: object[] = [], things = new Map<number, Thing>(), notes = new Map<string, unknown>(), felled = new Set<number>();
  const open = () => {
    const world = new World(map); for (const id of felled) world.land.felled.add(id);
    const save = { ...NEW_ADVENTURE, things: [...things.values()].map(t => structuredClone(t)), nextThing: Math.max(0, ...things.keys()) + 1, notes: [...notes] } as typeof NEW_ADVENTURE;
    const adventure = new Adventure(world, save, { now: () => now, random: () => (seed = (seed * 16807) % 2147483647) / 2147483647, cleared: () => {}, felled: id => { felled.add(id); }, grown: ids => { for (const id of ids) felled.delete(id); }, tell: m => { heard.push(m); }, keep: { thing: t => { things.set(t.id, structuredClone(t)); }, thingGone: id => { things.delete(id); }, bag: () => {}, recipe: () => {}, note: (key, value) => { notes.set(key, value); } } }, false, true, true);
    const run = (ms: number, by = 1000) => { for (let t = 0; t < ms; t += by) { now += by; adventure.step(); } }, join = (name: string) => { const who = world.join(name, 0); adventure.joined(who); return who; };
    return { adventure, run, join, trees: (wood: string) => [...adventure.thingsOf('rare_tree')].filter(t => t.state.wood === wood), rocks: (ore: string) => [...adventure.thingsOf('ore_rock')].filter(t => t.state.ore === ore) };
  };
  return { open, heard, things, notes };
}

it('brings them once into a world that people live in, away from what they built, and leaves the rest alone', () => {
  const fresh = saved().open(), wanted = [...WOODS.flatMap(fresh.trees), ...ORES.flatMap(fresh.rocks)].map(({ x, z }) => ({ x, z }));
  const s = saved(), first = s.open(), old = first.rocks('stone').map(t => t.id);
  // As it was before: none of them, and the notes of that time. People built just where they would come.
  for (const t of [...WOODS.flatMap(first.trees), ...ORES.flatMap(first.rocks)]) first.adventure.remove(t);
  s.notes.delete('chopping:rare'); s.notes.set('mining:rocks', 2);
  for (const { x, z } of wanted) first.adventure.add('workbench', x, z);
  const homes = [...first.adventure.thingsOf('workbench')], next = s.open(), came = [...WOODS.flatMap(next.trees), ...ORES.flatMap(next.rocks)];
  expect([...WOODS.map(w => next.trees(w).length), ...ORES.map(o => next.rocks(o).length > 3)]).toEqual([3, 3, 3, true, true]);
  expect(came.filter(t => homes.some(h => Math.hypot(h.x - t.x, h.z - t.z) < 8))).toEqual([]);
  expect(next.rocks('stone').map(t => t.id)).toEqual(old);
  expect(next.adventure.thingsOf('workbench')).toHaveLength(homes.length);
  const again = s.open();
  expect([...WOODS.flatMap(again.trees), ...ORES.flatMap(again.rocks)].map(t => t.id)).toEqual(came.map(t => t.id));
}, 60_000);

it('never lets a rare tree stand twice in the same place, whether people had it or it got away, and gives it once to everyone close by', () => {
  const s = saved(); let w = s.open(), ada = w.join('Ada'), bo = w.join('Bo'); w.adventure.give(ada, { axe_night: 1 });
  for (const wood of WOODS) for (const wins of [false, true]) {
    const tree = w.trees(wood).at(-1)!, old = { x: tree.x, z: tree.z }, others = new Set(w.trees(wood).filter(t => t !== tree).map(t => t.id)), at = w.adventure.land.nearestFree(tree.x + 1.2, tree.z);
    const strike = () => { for (const who of [ada, bo]) w.adventure.moveTo(who, at.x, at.z); w.adventure.receive(ada, { t: 'ask', feature: 'chopping', ask: { tree: -tree.id, off: 0, long: 500 } }); }, had = () => [ada, bo].map(p => w.adventure.bag(p)[`${wood}_wood` as 'golden_wood'] ?? 0);
    s.heard.length = 0; strike(); expect([wood, JSON.stringify(s.heard).includes('"fades"')]).toEqual([wood, true]);
    if (wins) { for (let i = 0; i < 20 && w.adventure.things.has(tree.id); i++) { w.run(1000); strike(); } strike(); expect([wood, w.trees(wood).length, had().every(n => n >= 2)]).toEqual([wood, 2, true]); }
    else { w.run(40_000); const said = s.heard.map(m => JSON.stringify(m)).filter(m => m.includes('"fled":-')); expect([said.length, said.some(m => /"(x|z|to)"/.test(m)), had()]).toEqual([1, false, [0, 0]]); }
    if (wins && wood === 'moon') { w = s.open(); ada = w.join('Ada'); bo = w.join('Bo'); w.adventure.give(ada, { axe_night: 1 }); }
    if (wins) w.run(32 * 60_000, 20_000);
    const next = w.trees(wood).filter(t => !others.has(t.id));
    expect([wood, wins, w.trees(wood).length, next.length]).toEqual([wood, wins, 3, 1]);
    expect(Math.hypot(next[0]!.x - old.x, next[0]!.z - old.z)).toBeGreaterThan(30);
  }
}, 60_000);
