// The longer first trail of the world `intro`: people may do things in any order, and must never get stuck.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { hasPlaced } from '../src/rules/features/bag';
import { hasBeatenMantis, hasDone, isPastMantis } from '../src/rules/features/did';
import { roleNow, roleTaken } from '../src/rules/features/first-role';
import { wearAll } from '../src/rules/features/gear';
import { guide, openTrail } from '../src/rules/features/guide';
import { GUIDE_NOTE, hasOnlyTufts, needsImps, ownStep, ownStepNote } from '../src/rules/features/guide-steps';
import { hasSewn } from '../src/rules/features/patchwork';
import { allFences, holds } from '../src/rules/features/puzzle-board';
import { CAIRN_PLACE_IDS, gardensOf, puzzlesAt } from '../src/rules/features/puzzle-places';
import { isPatchTime, openStep } from '../src/rules/features/patch-steps';
import { gainXp, levelOf, lift, madeFirst, MOST_LEVEL, xpUpTo } from '../src/rules/features/levels';
import { teach, trickle } from '../src/rules/features/teaching';
import { RECIPES, recipesOf, type ItemId, type RecipeId } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { isPatch } from '../src/rules/patchwork';
import { FROM_LEVEL, PATCH_PARTS, PATCH_STEPS } from '../src/rules/patch-order';
import { FIRST_ARMS, INTRO_KEEPS, MOMENTS } from '../src/rules/teaches';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

const map = LANDS[WORLDS.intro](), gardens = gardensOf(map, true);
function world(name: 'intro' | 'divided' = 'intro', random = () => 0.5, sqlite = new DatabaseSync(':memory:')) {
  const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  let now = 1e12;
  const room = new Room(name === 'intro' ? map : LANDS[WORLDS[name]](), new Save(db), () => now, new WildSave(db, WORLDS[name]), { save: new AdventureSave(db), testing: true, gear: true, intro: true, random }), line = room.connect({ send: () => {}, close: () => {} });
  line.message(JSON.stringify({ t: 'hello', name: 'Ada' }));
  const adventure = room['adventure']!, ada = [...adventure.players.values()][0]!;
  return {
    adventure, ada, step: () => ownStep(adventure, ada),
    /** They made one of these themselves. */
    make(recipe: RecipeId) { adventure.give(ada, { [RECIPES[recipe].makes]: 1 }); madeFirst(adventure, ada, recipe); this.wait(600); },
    wait(ms: number) { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; room.step(); } },
    ask(feature: string, ask: object) { line.message(JSON.stringify({ t: 'ask', feature, ask })); },
    solve(id: string) {
      const garden = gardens.find(g => g.id === id)!;
      adventure.moveTo(ada, garden.x + 3, garden.z + 3);
      line.message(JSON.stringify({ t: 'ask', feature: 'puzzle', ask: { garden: id, fence: [...allFences(garden.board)].find(f => holds(garden.board, f)), done: true } }));
      this.wait(3000);
    },
  };
}
const knows = (w: ReturnType<typeof world>, ...recipes: Parameters<typeof w.adventure.knows>[0][]) => recipes.filter(r => !w.adventure.hasLearned(w.ada, r));

it('gives whoever begins with the last puzzle all that a sword takes', () => {
  const w = world();
  expect(w.step()).toBe('puzzle');
  w.solve('glen');
  // The pickaxe comes first, and then all that the puzzle brings.
  expect(w.step()).toBe('pick');
  // One from a friend isn't theirs.
  w.adventure.give(w.ada, { pick_stone: 1 }); w.wait(600);
  expect(w.step()).toBe('pick');
  w.make('pick_stone'); hasDone(w.adventure, w.ada, 'mined'); w.wait(1000);
  expect(w.step()).toBe('planter');
  expect(knows(w, 'thorn_sword', 'planter', 'axe_stone', 'pick_stone')).toEqual([]);
  expect(w.adventure.bag(w.ada)).toMatchObject({ workbench: 1, thistle_tuft: 1 });
  expect(w.adventure.bag(w.ada).golden_thimble).toBeUndefined();
  hasPlaced(w.adventure, w.ada, 'planter'); w.wait(600);
  expect(w.adventure.bag(w.ada).gem_seed).toBe(1);
  // All three first weapons come together, and no imps before one is made.
  expect(knows(w, ...FIRST_ARMS)).toEqual([]);
  w.adventure.take(w.ada, { thistle_tuft: 1 }); w.wait(600);
  expect(w.adventure.bag(w.ada).thistle_tuft).toBe(1);
  w.adventure.give(w.ada, { thistle_tuft: 1 });
  // Whoever has made a sword needs none of what they left out. They have enough tufts already, but still beat an imp themselves.
  w.adventure.give(w.ada, { thorn_sword: 1 }); w.wait(600);
  expect(w.step()).toBe('planter');
  w.make('thorn_sword');
  expect([w.step(), needsImps(w.adventure, w.ada), hasOnlyTufts(w.adventure, w.ada)]).toEqual(['imps', true, true]);
  hasDone(w.adventure, w.ada, 'fought'); w.wait(600);
  expect(w.step()).toBe('boots');
  // No thistle cub lives near before the Seamantis, so there would be no way to the boots.
  expect(w.adventure.bag(w.ada).soft_fur).toBe(1);
  // What wakes the Seamantis comes only when she is next.
  expect(w.adventure.bag(w.ada).golden_thimble).toBeUndefined();
  w.make('leather_boots');
  expect([w.step(), w.adventure.bag(w.ada).golden_thimble]).toEqual(['mantis', 1]);
  // The Needle and the first patch came with the sword, sewn on already, and don't count as having beaten her.
  expect([w.adventure.bag(w.ada).needle, w.adventure.bag(w.ada).ladybird, hasSewn(w.adventure, w.ada)]).toEqual([1, 1, true]);
  isPastMantis(w.adventure, w.ada); w.wait(600);
  expect(w.step()).toBe('done');
}, 60_000);

it('goes on after the first puzzle, and in worlds that stood at the lantern', () => {
  const w = world();
  // Nobody knows anything to gather for before the first puzzle.
  expect(w.adventure.recipesOf(w.ada)).toEqual([]);
  w.solve('dawn');
  expect([w.step(), w.adventure.bag(w.ada).workbench, w.adventure.hasLearned(w.ada, 'workbench')]).toEqual(['bench', 1, true]);
  // Branches from light wood come with the axe, before the pickaxe.
  expect(knows(w, 'axe_stone', 'branch', 'pick_stone')).toEqual(['pick_stone']);
  // Nobody gets past the pickaxe without one of their own.
  w.solve('pen');
  expect(w.step()).toBe('pick');
  w.make('pick_stone');
  expect(w.step()).toBe('rock');
  hasDone(w.adventure, w.ada, 'mined'); w.wait(1000);
  expect(w.step()).toBe('planter');
  // One off the trail brings something too, once.
  w.solve('even-1');
  expect(w.adventure.bag(w.ada).glow_gem).toBe(3);
  w.adventure.remember(ownStepNote('ada'), 'lantern');
  expect(w.step()).toBe('bench');
}, 60_000);

it('has everything that the trail kept in a world saved after its end, and the cooking fire from a carrot as the first crop', () => {
  const w = world();
  // Saved so before, by code that taught less at the end.
  w.adventure.remember(GUIDE_NOTE, 'done'); w.adventure.remember(ownStepNote(w.adventure.key(w.ada)), 'done'); w.wait(1000);
  const later = [...(Object.keys(MOMENTS) as (keyof typeof MOMENTS)[])], key = w.adventure.key(w.ada);
  expect(knows(w, ...INTRO_KEEPS.filter(id => !(later as readonly string[]).includes(id)))).toEqual([]);
  expect(knows(w, 'cooking_fire', ...later)).toEqual(['cooking_fire', ...later]);
  w.adventure.give(w.ada, { unicorn_carrot: 1 }); w.wait(1000);
  expect(knows(w, 'cooking_fire')).toEqual([]);
  // The rest comes one by one, and none of it stays out of reach. The Lily Pail waits for the pail that it is made from.
  w.adventure.give(w.ada, { beeswax: 1, bark_curl: 1, pale_silk: 3 }); w.wait(1000);
  expect(knows(w, 'pail_lily', 'axe_amber', 'blue_silk')).toEqual(['pail_lily', 'blue_silk']);
  w.adventure.give(w.ada, { pale_silk: 1 }); hasPlaced(w.adventure, w.ada, 'garden_plot'); w.wait(1000);
  expect(knows(w, 'blue_silk', 'rain_chain')).toEqual([]);
  w.adventure.remember(`farming:grown:${key}`, true); w.adventure.remember(`mined:amber:${key}`, true); w.adventure.remember(`cooking:skill:${key}`, { learned: 1, made: ['dewberry_compote'] }); w.adventure.remember(`levels:shrines:${key}`, ['1']);
  // Spirit salt comes with the first upgrade of a cooking fire.
  w.adventure.add('cooking_fire', w.ada.x + 2, w.ada.z, { step: 2 }); w.wait(1000);
  expect(knows(w, 'pail_lily', ...later)).toEqual(['golden_thread']);
  lift(w.adventure, w.ada, MOST_LEVEL); w.wait(1000);
  expect(knows(w, 'golden_thread')).toEqual([]);
}, 120_000);

it('teaches every patch after the trail, step by step', () => {
  const w = world();
  w.adventure.give(w.ada, { needle: 1, thorn_sword: 1, bramble_thorn: 1 }); openTrail(w.adventure); w.wait(1000);
  // Each boss and rock brings what its patches are made of.
  w.adventure.give(w.ada, Object.fromEntries(Object.values(PATCH_PARTS).map(part => [part, 1])));
  for (const { id } of gardens) w.solve(id);
  for (const place of w.adventure.thingsOf('cairns')) w.adventure.change(place, { solved: true });
  const left = () => recipesOf(true).filter(id => isPatch(RECIPES[id].makes) && !w.adventure.knows(id));
  // Nothing of a step comes before it, however many puzzles are solved.
  for (const place of CAIRN_PLACE_IDS) for (const puzzle of puzzlesAt(place)) teach(w.adventure, puzzle);
  expect(recipesOf(true).filter(id => isPatch(RECIPES[id].makes) && w.adventure.knows(id) && !isPatchTime(w.adventure, w.ada, RECIPES[id].makes))).toEqual([]);
  expect(left()).toContain('firecracker');
  // And once all have come, fights bring whatever no puzzle is left for.
  for (const { id } of PATCH_STEPS) openStep(w.adventure, w.ada, id);
  w.adventure.give(w.ada, { blue_pendant: 1 });
  // The strongest wait for a high level. Shrines need real chance to find their places, which this world doesn't have, so it gets some.
  gainXp(w.adventure, w.ada, xpUpTo(MOST_LEVEL), 'fight');
  for (let i = 0; i < MOST_LEVEL - 1; i++) w.adventure.add('shrine', w.ada.x, w.ada.z, { name: `test-${i}` });
  for (const { id, x, z } of w.adventure.thingsOf('shrine')) { w.adventure.moveTo(w.ada, x + 1.5, z); w.ask('levels', { shrine: id }); }
  expect(levelOf(w.adventure, w.ada)).toBeGreaterThanOrEqual(Math.max(...Object.values(FROM_LEVEL)));
  for (let i = 0; i < 3000; i++) trickle(w.adventure, w.ada);
  expect(left()).toEqual([]);
}, 120_000);

it('puts shrines into the Hollow over the bridges, later too where it has none, and never twice', () => {
  let seed = 7;
  const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, saved = new DatabaseSync(':memory:');
  const shrines = (w: ReturnType<typeof world>) => w.adventure.thingsOf('shrine').map(({ x, z, state }) => `${state.name} ${x} ${z}`).sort(), hollow = (w: ReturnType<typeof world>) => shrines(w).filter(s => s.startsWith('hollow'));
  const first = world('divided', chance, saved);
  first.wait(500); expect(shrines(first)).toEqual([]);
  openTrail(first.adventure); first.wait(30_000);
  expect([hollow(first).length, shrines(first).length]).toEqual([3, 13]);
  gainXp(first.adventure, first.ada, xpUpTo(3), 'fight');
  for (const { id, x, z, state } of first.adventure.thingsOf('shrine')) if (state.name === 'forest1') { first.adventure.moveTo(first.ada, x + 1.5, z); first.ask('levels', { shrine: id }); }
  const before = shrines(first);
  // The world starts again: all stay as they were, and so does the level.
  const again = world('divided', chance, saved); again.wait(5000);
  expect([shrines(again), levelOf(again.adventure, again.ada)]).toEqual([before, 2]);
  // Worlds from before have none in the Hollow, although it is noted that they do.
  for (const old of again.adventure.thingsOf('shrine')) if (String(old.state.name).startsWith('hollow')) again.adventure.remove(old);
  const later = world('divided', chance, saved); later.wait(5000);
  expect([hollow(later).length, shrines(later).filter(s => !s.startsWith('hollow')), levelOf(later.adventure, later.ada)]).toEqual([3, before.filter(s => !s.startsWith('hollow')), 2]);
}, 200_000);

it('takes out the workbenches that used to stand ready, and never one that somebody put down', () => {
  const w = world();
  openTrail(w.adventure, 'imps'); w.wait(1000);
  expect(w.adventure.thingsOf('workbench')).toEqual([]);
  // Where they stood in worlds from before, and one of somebody's beside each.
  const old = [[79.2, 45.4], [103.4, 29.4], [120.6, 55.800000000000004]] as const;
  for (const [x, z] of old) { w.adventure.add('workbench', x, z); w.adventure.add('workbench', x + 1.5, z + 0.2); }
  w.adventure.remember('guide:no-benches', false);
  guide.open!(w.adventure);
  expect(w.adventure.thingsOf('workbench').map(t => t.x)).toEqual(old.map(([x]) => x + 1.5));
}, 60_000);

it('never leaves anyone without a first weapon, and brings the patch of each that they fight with', () => {
  const db = new DatabaseSync(':memory:'), w = world('intro', undefined, db), role = (who = w.ada) => roleTaken(w.adventure, who);
  w.ask('firstRole', { choose: 'protector' }); expect(role()).toBe(null);
  openTrail(w.adventure, 'sword'); w.wait(1000);
  expect([w.step(), knows(w, ...FIRST_ARMS)]).toEqual(['sword', []]);
  w.ask('firstRole', { choose: 'nobody' }); expect(role()).toBe(null);
  // Away from a workbench, or without what it takes, nothing is made and nothing is lost.
  for (const t of w.adventure.thingsOf('workbench')) w.adventure.remove(t);
  w.adventure.give(w.ada, { ...RECIPES.acorn_shield.needs }); w.ask('firstRole', { choose: 'protector' });
  const has0 = (item: ItemId) => w.adventure.bag(w.ada)[item] ?? 0;
  expect([role(), has0('acorn_shield'), has0('glow_gem') >= 3]).toEqual([null, 0, true]);
  // Whoever closes the game before they chose can still choose. It is crafted at once, and choosing twice changes nothing.
  const again = world('intro', undefined, db); again.wait(600);
  const { adventure, ada } = again, has = (item: ItemId) => adventure.bag(ada)[item] ?? 0;
  adventure.add('workbench', ada.x + 1, ada.z);
  adventure.take(ada, { ...RECIPES.acorn_shield.needs });
  again.ask('firstRole', { choose: 'fighter' }); expect([again.step(), has('thorn_sword')]).toEqual(['sword', 0]);
  adventure.give(ada, { ...RECIPES.bloom_staff.needs });
  again.ask('firstRole', { choose: 'supporter' }); again.ask('firstRole', { choose: 'protector' }); again.wait(600);
  expect([again.step(), roleTaken(adventure, ada), has('bloom_staff'), has('acorn_shield')]).toEqual(['imps', 'supporter', 1, 0]);
  expect(roleNow(adventure, ada)).toBe('supporter');
  // Its patch is sewn on right away, once, also for whoever comes back or takes it off.
  expect([has('needle'), has('healing_patch'), hasSewn(adventure, ada), hasBeatenMantis(adventure, ada)]).toEqual([1, 1, true, false]);
  // What comes along with a second weapon waits until they wear it, and comes once.
  again.make('acorn_shield'); again.wait(1200); expect(has('turtle')).toBe(0);
  wearAll(adventure, ada, { weapon: 'acorn_shield' }); again.wait(1200); expect(has('turtle')).toBe(1);
  wearAll(adventure, ada, { weapon: 'bloom_staff' }); again.wait(1200); wearAll(adventure, ada, { weapon: 'acorn_shield' }); again.wait(1200); expect([has('turtle'), has('healing_patch'), has('needle')]).toEqual([1, 1, 1]);
});
