// Gathering as one profession is only a trial (rules/gathers.ts). Every world that people really play in has to give what it always gave, and hold nothing new.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE, type Note } from '../src/rules/adventure';
import { AXE_IDS, AXES, cuts, gradeOf, HELD, newPace, soonest, WOOD_IDS, WOODS, workOf } from '../src/rules/chopping';
import { WILD } from '../src/rules/crops';
import '../src/rules/features';
import { found, haulOf, hiddenIn, luckOf, paceOf, struck, wideOf } from '../src/rules/features/found';
import { prepareGathering } from '../src/rules/features/gather-try';
import { priceOf, WARES } from '../src/rules/features/trader';
import { keepPicked, setLearned } from '../src/rules/features/skills';
import { isOnTrial, isItemId, isRecipeOnTrial, RECIPE_IDS, stackOf, type ItemId, type Items } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { manages, secondsFor } from '../src/rules/hardness';
import { BLOW, isGood, judge, ORES, PICK_IDS, PICKS, sweetFor, workOf as hit, type Ore } from '../src/rules/mining';
import { FROM } from '../src/rules/professions';
import type { Thing } from '../src/rules/things';
import { World } from '../src/rules/world';
import { carried, roomOf, slotsOf } from '../src/rules/features/bag';
import { contents } from '../src/rules/features/storage';
import { stacksIn } from '../src/rules/slots';

const map = LANDS[WORLDS.divided]();
function start(trial: boolean) {
  const skip = () => {}, world = new World(map); let now = 1e12;
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, false, true, true);
  if (trial) prepareGathering(adventure);
  const ada = world.join('Ada', 0); adventure.joined(ada); adventure.remember('guide:step', 'done'); adventure.remember('guide:step:ada', 'done');
  const got = (act: () => void): Items => { adventure.take(ada, adventure.bag(ada)); act(); const { axe_silver: _a, pick_silver: _p, ...rest } = adventure.bag(ada); return rest; };
  /** What one rock, one glowcap and one wild plant give. */
  const gathers = () => {
    const at = adventure.land.nearestFree(map.spawn.x + 60, map.spawn.z), use = (kind: 'pickup' | 'wild_heartbeet', state: Record<string, string>) => got(() => { const t = adventure.add(kind, at.x, at.z, state); adventure.moveTo(ada, at.x + 0.6, at.z); adventure.receive(ada, { t: 'use', id: t.id }); });
    const rock = got(() => {
      adventure.give(ada, { pick_silver: 1 }); const t = adventure.add('ore_rock', at.x, at.z, { ore: 'stone' }); adventure.moveTo(ada, at.x + 1.2, at.z);
      for (let i = 0; i < 40 && !t.state.gone; i++) { now += 1500; adventure.receive(ada, { t: 'ask', feature: 'mining', ask: { rock: t.id, off: 0 } }); }
      adventure.remove(t);
    });
    return { rock: rock.stone, glowcap: use('pickup', { item: 'glowcap' }).glowcap, plant: use('wild_heartbeet', {}).heartbeet };
  };
  return { adventure, world, ada, gathers };
}

it('changes nothing in a normal world, whatever somebody has learned', () => {
  const { adventure, ada, gathers } = start(false), usual = { rock: ORES.stone.gives.stone, glowcap: 1, plant: WILD.fruit };
  expect(gathers()).toEqual(usual);
  setLearned(adventure, ada, 'gathering', FROM.gathering.at(-1)!); adventure.remember('knacks:ada', ['full_chain', 'tailwind', 'new_ground', 'grand_tour']);
  expect(gathers()).toEqual(usual);
  for (let i = 0; i < 60; i++) { found(adventure, ada, 'birch', 1); struck(adventure, ada, 'perfect', 'clover'); }
  expect([haulOf(adventure, ada, WOODS.birch.gives, 2), luckOf(adventure, ada), wideOf(adventure, ada), paceOf(adventure, ada), hiddenIn(adventure, ada)]).toEqual([WOODS.birch.gives, 1, 1, 1, null]);
  expect([...adventure.things.values()].filter(t => t.kind === 'rare_tree' || [t.state.item, t.state.ore].some(i => isItemId(i) && isOnTrial(i)))).toEqual([]);
  for (const id of RECIPE_IDS.filter(isRecipeOnTrial)) { adventure.learn(id); adventure.learnFor(ada, id); }
  expect(adventure.recipesOf(ada).filter(isRecipeOnTrial)).toEqual([]);
  expect(priceOf('deeper_backpack', {}, false)).toEqual(WARES.deeper_backpack[0]);
});

it('gives half on trial at first, and has everything that belongs to it', () => {
  const { adventure, ada, gathers } = start(true), { rock, plant } = gathers();
  expect(rock).toBeLessThan(ORES.stone.gives.stone!); expect(plant).toBeLessThan(WILD.fruit);
  setLearned(adventure, ada, 'gathering', FROM.gathering.at(-1)!);
  expect(gathers().rock).toBeGreaterThan(ORES.stone.gives.stone!);
  const many = (of: string) => [...adventure.things.values()].filter(t => t.state.item === of || t.state.ore === of || t.state.wood === of).length;
  for (const of of ['brook_flax', 'golden', 'moon', 'ember', 'rose_quartz', 'nightglass']) expect([of, many(of) >= 3]).toEqual([of, true]);
  expect(adventure.learn('axe_rose')).toBe(true);
});

it('lets gatherers carry larger stacks, and nobody loses anything when a friend takes them or a knack is swapped', () => {
  const { adventure, world, ada } = start(true), ben = world.join('Ben', 0, { x: ada.x, z: ada.z, facing: 0 }); adventure.joined(ben);
  setLearned(adventure, ada, 'gathering', FROM.gathering.at(-1)!); keepPicked(adventure, ada, ['big_bundles']);
  const size = (who: typeof ada, item: ItemId) => stackOf(item, carried(adventure, who)), bar = (who: typeof ada) => slotsOf(adventure, who).bar.filter(item => item === 'amber').length;
  expect([size(ada, 'amber'), size(ada, 'branch'), size(ada, 'thistle_tuft'), size(ben, 'amber')]).toEqual([120, 240, 30, 30]);
  // More than anyone with small stacks can carry.
  const most = roomOf(adventure, ada, 'amber'); expect(most).toBeGreaterThan(roomOf(adventure, ben, 'amber') * 3);
  adventure.give(ada, { amber: most }); adventure.step(); expect(adventure.bag(ada).amber).toBe(most);
  const chest = adventure.add('storage_chest', ada.x + 1, ada.z), lies = () => [...adventure.things.values()].reduce((sum, t) => sum + (t.state.item === 'amber' ? Number(t.state.count) || 0 : 0), 0), all = () => (adventure.bag(ada).amber ?? 0) + (adventure.bag(ben).amber ?? 0) + (contents(chest).amber ?? 0) + lies();
  const was = all(), says = (who: typeof ada, feature: 'storage' | 'bag' | 'knacks', ask: Record<string, Note>) => { adventure.receive(who, { t: 'ask', feature, ask }); adventure.step(); expect(all()).toBe(was); };
  says(ada, 'storage', { chest: chest.id, put: 'amber', count: 1200 }); expect(contents(chest).amber).toBe(1200);
  says(ben, 'storage', { chest: chest.id, all: true }); expect(adventure.bag(ben).amber).toBeGreaterThan(600); expect(contents(chest).amber).toBeGreaterThan(300);
  says(ada, 'bag', { drop: 'amber', count: 120, from: 0, x: ada.x, z: ada.z + 1 });
  // Smaller stacks again: all of it stays, and nothing new fits until there is room.
  adventure.give(ada, { glow_gem: 1 }); adventure.step(); says(ada, 'knacks', { pick: 'marked' });
  expect([size(ada, 'amber'), bar(ada) > 0]).toEqual([60, true]); expect(stacksIn(carried(adventure, ada), slotsOf(adventure, ada), 'amber').reduce((sum, s) => sum + s.count, 0)).toBe(adventure.bag(ada).amber);
  expect(roomOf(adventure, ada, 'stone')).toBe(0);
});

it('takes as long on trial as its rule says, with every tool, for somebody with some practice', () => {
  expect([[1, 1], [1, 2], [3, 1], [3, 2]].map(([level, tier]) => Math.round(secondsFor(level!, tier!)))).toEqual([10, 100, 6, 20]);
  let seed = 7; const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647, off = () => 90 * Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random());
  const mean = (one: () => number) => { let sum = 0; for (let i = 0; i < 80; i++) sum += one(); return sum / 80; };
  /** Next to its rule. The very shortest take a few blows more. */
  const fits = (what: string, seconds: number, level: number, tier: number) => { const times = seconds / secondsFor(level, tier); expect([what, times > 0.7 && (times < 1.35 || seconds < 7)]).toEqual([what, true]); };
  for (const axe of AXE_IDS) for (const wood of WOOD_IDS) if (cuts(axe, wood, true)) fits(`${axe} ${wood}`, mean(() => {
    let work = 0, row = 0, ms = 0, long = newPace(0, random);
    while (work < 0.995) { const grade = gradeOf(off(), long, wood, axe), good = grade === 'perfect' || grade === 'good'; work += workOf(grade, long, row, wood, axe, true); row = grade === 'perfect' ? row + 1 : good ? row : 0; ms += Math.max(soonest(long, grade), good ? HELD.hit : HELD.miss) + long; long = newPace(long, random); }
    return ms / 1000;
  }), AXES[axe].level, WOODS[wood].level);
  for (const pick of PICK_IDS) for (const ore of Object.keys(ORES) as Ore[]) if (manages(PICKS[pick].level, ORES[ore].tier)) fits(`${pick} ${ore}`, mean(() => {
    let work = 0, row = 0, ms = 0;
    while (work < 0.995) { const by = off(), good = isGood(judge(by, ore, pick)); work += hit(by, row, ore, pick, true); ms += Math.max(BLOW.apart, sweetFor(row) + 180); row = good ? row + 1 : 0; }
    return ms / 1000;
  }), PICKS[pick].level, ORES[ore].tier);
  expect([cuts('axe_stone', 'oak'), cuts('axe_stone', 'oak', true), cuts('axe_stone', 'redwood', true)]).toEqual([false, true, false]);
});

it('never lets a rare tree stand twice in the same place, whether people had it or it got away', () => {
  let now = 1e12, seed = 7; const heard: object[] = [], things = new Map<number, Thing>(), notes = new Map<string, unknown>();
  // What is saved is all that the second world knows.
  const open = (saved: typeof NEW_ADVENTURE) => { const world = new World(map); return { world, adventure: new Adventure(world, saved, { now: () => now, random: () => (seed = (seed * 16807) % 2147483647) / 2147483647, cleared: () => {}, tell: m => { heard.push(m); }, keep: { thing: t => { things.set(t.id, structuredClone(t)); }, thingGone: id => { things.delete(id); }, bag: () => {}, recipe: () => {}, note: (key, value) => { notes.set(key, structuredClone(value)); } } }, false, true, true) }; };
  let { world, adventure } = open(NEW_ADVENTURE); prepareGathering(adventure);
  const run = (ms: number) => { for (let t = 0; t < ms; t += 1000) { now += 1000; adventure.step(); } }, of = (wood: string) => [...adventure.thingsOf('rare_tree')].filter(t => t.state.wood === wood);
  let ada = world.join('Ada', 0); adventure.joined(ada); adventure.give(ada, { axe_night: 1 });
  for (const wood of ['golden', 'moon', 'ember']) for (const wins of [false, true]) {
    const tree = of(wood).at(-1)!, old = { x: tree.x, z: tree.z }, others = new Set(of(wood).filter(t => t !== tree).map(t => t.id)), at = adventure.land.nearestFree(tree.x + 1.2, tree.z), strike = () => { adventure.moveTo(ada, at.x, at.z); adventure.receive(ada, { t: 'ask', feature: 'chopping', ask: { tree: -tree.id, off: 0, long: 500 } }); };
    heard.length = 0; strike(); expect([wood, JSON.stringify(heard).includes('"fades"')]).toEqual([wood, true]);
    if (wins) { for (let i = 0; i < 20 && adventure.things.has(tree.id); i++) { run(1000); strike(); } expect([wood, of(wood).length]).toEqual([wood, 2]); }
    else { run(40_000); const said = heard.map(m => JSON.stringify(m)).filter(m => m.includes('"fled":-')); expect([said.length, said.some(m => /"(x|z|to)"/.test(m))]).toEqual([1, false]); }
    if (wins && wood === 'moon') { ({ world, adventure } = open({ ...NEW_ADVENTURE, things: [...things.values()], nextThing: Math.max(...things.keys()) + 1, notes: [...notes] } as typeof NEW_ADVENTURE)); ada = world.join('Ada', 0); adventure.joined(ada); adventure.give(ada, { axe_night: 1 }); }
    if (wins) run(32 * 60_000);
    const next = of(wood).filter(t => !others.has(t.id));
    expect([wood, wins, of(wood).length, next.length]).toEqual([wood, wins, 3, 1]);
    expect(Math.hypot(next[0]!.x - old.x, next[0]!.z - old.z)).toBeGreaterThan(30);
  }
}, 60_000);
