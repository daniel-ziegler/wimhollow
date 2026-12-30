// Gathering as one profession is only a trial (rules/gathers.ts). Every world that people really play in has to give what it always gave, and hold nothing new.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { WOODS } from '../src/rules/chopping';
import { WILD } from '../src/rules/crops';
import '../src/rules/features';
import { found, haulOf, hiddenIn, luckOf, paceOf, struck, wideOf } from '../src/rules/features/found';
import { prepareGathering } from '../src/rules/features/gather-try';
import { priceOf, WARES } from '../src/rules/features/trader';
import { setLearned } from '../src/rules/features/skills';
import { isOnTrial, isItemId, isRecipeOnTrial, RECIPE_IDS, type Items } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { ORES } from '../src/rules/mining';
import { FROM } from '../src/rules/professions';
import { World } from '../src/rules/world';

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
  return { adventure, ada, gathers };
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
  expect(adventure.learn('gather_bag')).toBe(true);
});
