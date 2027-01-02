// Levels and knacks of gathering: nothing in worlds without gear, half of a tree or rock at first, and larger stacks that never lose anything.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE, type Note } from '../src/rules/adventure';
import { treesOf, WOODS } from '../src/rules/chopping';
import '../src/rules/features';
import { roomOf, slotsOf } from '../src/rules/features/bag';
import { haulOf, luckOf, paceOf } from '../src/rules/features/found';
import { keepPicked, learnedOf, pickedBy, setLearned, teach } from '../src/rules/features/skills';
import { contents } from '../src/rules/features/storage';
import { stackOf, type ItemId, type Items } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { ORES } from '../src/rules/mining';
import { FROM, KNACK, landed, levelAt, NO_FLOW, pickedWith, type KnackId } from '../src/rules/professions';
import { stacksIn } from '../src/rules/slots';
import { World } from '../src/rules/world';

const map = LANDS[WORLDS.divided](), MASTER = FROM.gathering.at(-1)!;
function start(gear = true) {
  const skip = () => {}, world = new World(map), told: unknown[] = []; let now = 1e12;
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: skip, tell: (m: unknown) => { told.push(m); }, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } } as never, false, gear, gear);
  const ada = world.join('Ada', 0); adventure.joined(ada); adventure.remember('guide:step', 'done'); adventure.remember('guide:step:ada', 'done');
  const strike = (feature: 'mining' | 'chopping', ask: Record<string, Note>) => { now += 1500; adventure.receive(ada, { t: 'ask', feature, ask }); };
  const rock = () => {
    const at = adventure.land.nearestFree(map.spawn.x + 60, map.spawn.z), was = adventure.bag(ada).stone ?? 0, t = adventure.add('ore_rock', at.x, at.z, { ore: 'stone' });
    if (!adventure.bag(ada).pick_silver) adventure.give(ada, { pick_silver: 1 }); adventure.moveTo(ada, at.x + 1.2, at.z);
    for (let i = 0; i < 40 && !t.state.gone; i++) strike('mining', { rock: t.id, off: 0 });
    adventure.remove(t); return (adventure.bag(ada).stone ?? 0) - was;
  };
  return { adventure, world, ada, rock, strike, told };
}

it('changes nothing in a world without gear, whatever its notes say', () => {
  const { adventure, ada } = start(false);
  adventure.remember('skill:gathering:ada', MASTER); adventure.remember('knacks:ada', ['light_feet', 'big_bundles', 'bigger_bundles']); adventure.step();
  expect([haulOf(adventure, ada, WOODS.birch.gives, 'work', 'birch'), luckOf(adventure, ada), ada.quick, stackOf('amber', adventure.bag(ada))]).toEqual([WOODS.birch.gives, 1, 1, stackOf('amber')]);
});

it('gives a beginner half of a rock and a master more than all of it', () => {
  const { adventure, ada, rock } = start(), whole = ORES.stone.gives.stone!;
  const few = (rock() + rock()) / 2; expect(few).toBeLessThan(whole * 0.8); expect(few).toBeGreaterThan(0);
  setLearned(adventure, ada, 'gathering', MASTER); expect(rock()).toBeGreaterThan(whole);
});

it('lets a master pick one of each level and any one more, and swaps only for a price', () => {
  const pick = (id: KnackId, free: boolean, level: number, has: KnackId[]) => pickedWith(id, free, level, has);
  expect(pick('hot_streak', false, 3, [])).toBeNull(); expect(pick('treasure_map', true, 13, ['hot_streak'])).toBeNull(); expect(pick('hot_streak', true, 16, ['hot_streak'])).toBeNull();
  expect(pick('treasure_map', false, 13, ['hot_streak'])).toEqual({ picked: ['treasure_map'], swaps: true });
  expect(pick('treasure_map', true, 16, ['hot_streak'])).toEqual({ picked: ['hot_streak', 'treasure_map'], swaps: false });
  expect(pick('big_bundles', true, 16, ['hot_streak', 'treasure_map'])).toEqual({ picked: ['hot_streak', 'big_bundles'], swaps: true });
  const { adventure, ada } = start(), says = (ask: Record<string, Note>) => adventure.receive(ada, { t: 'ask', feature: 'knacks', ask });
  setLearned(adventure, ada, 'gathering', MASTER); says({ pick: 'hot_streak' }); says({ pick: 'treasure_map' }); expect(pickedBy(adventure, ada)).toEqual(['hot_streak']);
  adventure.give(ada, { glow_gem: 1 }); says({ pick: 'treasure_map' }); expect([pickedBy(adventure, ada), adventure.bag(ada).glow_gem]).toEqual([['treasure_map'], undefined]);
  says({ pick: 'light_feet' }); expect(paceOf(adventure, ada)).toBeCloseTo(1.26); for (const ask of [{}, { pick: 'toString' }, { pick: 7, free: 'x' }, { pick: ['hot_streak'] }]) says(ask as never);
});

it('saves a streak with a Safety net, and sends a Shockwave to trees that the tool can cut but not to those at home', () => {
  const has = () => true; let flow = NO_FLOW, waves = 0;
  for (let i = 0; i < KNACK.net; i++) { const is = landed(flow, 'perfect', has); flow = is.flow; if (is.wave) waves++; }
  expect([waves, flow.chain]).toEqual([1, 5]); const saved = landed(flow, 'good', has); expect([saved.saved, saved.blow, saved.flow.chain, saved.flow.net]).toEqual([true, 'perfect', 6, 0]);
  expect(landed(saved.flow, 'good', has).flow.chain).toBe(3); expect(landed(flow, 'late', has).saved).toBe(false);
  const wave = (home: boolean) => {
    const { adventure, ada, strike, told } = start(), trees = [...treesOf(adventure.land).values()].filter(t => t.wood === 'birch'), close = (t: typeof trees[number]) => trees.filter(o => o !== t && Math.hypot(o.x - t.x, o.z - t.z) < 5).length, tree = trees.reduce((a, b) => (close(b) > close(a) ? b : a));
    setLearned(adventure, ada, 'gathering', MASTER); keepPicked(adventure, ada, ['shockwave']); adventure.give(ada, { pick_silver: 1 });
    const at = adventure.land.nearestFree(tree.x + 1.5, tree.z); if (home) adventure.add('workbench', at.x, at.z);
    for (let i = 0; i < 6; i++) { const spot = adventure.land.nearestFree(tree.x + 1, tree.z + 1), t = adventure.add('ore_rock', spot.x, spot.z, { ore: 'stone' }); adventure.moveTo(ada, spot.x + 0.9, spot.z); if (!adventure.bag(ada).axe_silver) adventure.give(ada, { axe_silver: 1 }); for (let k = 0; k < 20 && !t.state.gone; k++) strike('mining', { rock: t.id, off: 0 }); adventure.remove(t); }
    const text = JSON.stringify(told); return [text.includes('"wave"'), text.includes('"shaken"')];
  };
  expect(wave(false)).toEqual([true, true]); expect(wave(true)).toEqual([true, false]);
});

it('lets gatherers carry larger stacks, and nobody loses anything when a friend takes them, a knack is swapped or they come back', () => {
  const { adventure, world, ada } = start(), ben = world.join('Ben', 0, { x: ada.x, z: ada.z, facing: 0 }); adventure.joined(ben);
  setLearned(adventure, ada, 'gathering', MASTER); keepPicked(adventure, ada, ['big_bundles', 'bigger_bundles']); adventure.step();
  const size = (who: typeof ada, item: ItemId) => stackOf(item, adventure.bag(who));
  expect([size(ada, 'amber'), size(ben, 'amber')]).toEqual([stackOf('amber') * 4, stackOf('amber')]);
  const most = roomOf(adventure, ada, 'amber'); expect(most).toBeGreaterThan(roomOf(adventure, ben, 'amber') * 3);
  adventure.give(ada, { amber: most }); adventure.step(); expect(adventure.bag(ada).amber).toBe(most);
  const chest = adventure.add('storage_chest', ada.x + 1, ada.z), lies = () => [...adventure.things.values()].reduce((sum, t) => sum + (t.state.item === 'amber' ? Number(t.state.count) || 0 : 0), 0), all = () => (adventure.bag(ada).amber ?? 0) + (adventure.bag(ben).amber ?? 0) + (contents(chest).amber ?? 0) + lies(), was = all();
  const says = (who: typeof ada, feature: 'storage' | 'bag' | 'knacks', ask: Record<string, Note>) => { adventure.receive(who, { t: 'ask', feature, ask }); adventure.step(); expect(all()).toBe(was); };
  says(ada, 'storage', { chest: chest.id, put: 'amber', count: 300 }); expect(contents(chest).amber).toBe(300);
  says(ben, 'storage', { chest: chest.id, all: true }); says(ada, 'bag', { drop: 'amber', count: 120, from: 0, x: ada.x, z: ada.z + 1 });
  const laid = () => stacksIn(adventure.bag(ada), slotsOf(adventure, ada), 'amber').reduce((sum, s) => sum + s.count, 0);
  // Smaller stacks again: all of it stays.
  adventure.give(ada, { glow_gem: 1 }); adventure.step(); says(ada, 'knacks', { pick: 'treasure_map' }); expect(size(ada, 'amber')).toBe(stackOf('amber') * 3); expect(laid()).toBe(adventure.bag(ada).amber);
  setLearned(adventure, ada, 'gathering', 0); adventure.joined(ada); adventure.step(); expect(all()).toBe(was); expect(laid()).toBe(adventure.bag(ada).amber); expect(roomOf(adventure, ada, 'stone')).toBe(0);
  const bag: Items = { ...adventure.bag(ada) }; adventure.take(ada, { amber: 1 }); expect(adventure.bag(ada).amber).toBe(bag.amber! - 1);
});

it('keeps everyone at the level they had when the points of all levels changed, and changes them only once', () => {
  const { adventure, ada } = start(), before = [0, 10, 25, 60, 90, 125, 190, 235, 280, 365, 420, 480, 580, 650, 725, 860], old = (learned: number) => adventure.remember('skill:gathering:ada', { learned, kinds: ['birch'] }), level = () => levelAt('gathering', learnedOf(adventure, ada, 'gathering'));
  for (const [i, from] of before.entries()) { old(from); expect([from, level()]).toEqual([from, i + 1]); if (i) { old(from - 1); expect([from - 1, level()]).toEqual([from - 1, i]); } }
  old(860); teach(adventure, ada, 'gathering', 'birch', 1); expect(learnedOf(adventure, ada, 'gathering')).toBe(MASTER + 1);
});

it('gives a small find for certain after enough rocks without one, and begins to count again then', () => {
  const { adventure, ada, rock } = start(), irons = () => adventure.bag(ada).star_iron ?? 0, had = Array.from({ length: 20 }, () => { rock(); return irons(); });
  expect([had[8], had[9], had[18], had[19]]).toEqual([0, 1, 1, 2]);
});
