// The longer first trail of the world `intro`: people may do things in any order, and must never get stuck.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { hasPlaced } from '../src/rules/features/bag';
import { hasMined, guide, openTrail } from '../src/rules/features/guide';
import { GUIDE_NOTE, ownStep, ownStepNote } from '../src/rules/features/guide-steps';
import { allFences, holds } from '../src/rules/features/puzzle-board';
import { CAIRN_PLACE_IDS, gardensOf, puzzlesAt } from '../src/rules/features/puzzle-places';
import { isPatchTime, openStep } from '../src/rules/features/patch-steps';
import { teach, trickle } from '../src/rules/features/teaching';
import { RECIPES, recipesOf } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { isPatch } from '../src/rules/patchwork';
import { PATCH_STEPS } from '../src/rules/patch-order';
import { FROM_MANTIS, INTRO_KEEPS, MOMENTS } from '../src/rules/teaches';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

const map = LANDS[WORLDS.intro](), gardens = gardensOf(map, true);
function world() {
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  let now = 1e12;
  const room = new Room(map, new Save(db), () => now, new WildSave(db, WORLDS.intro), { save: new AdventureSave(db), testing: true, gear: true, intro: true, random: () => 0.5 }), line = room.connect({ send: () => {}, close: () => {} });
  line.message(JSON.stringify({ t: 'hello', name: 'Ada' }));
  const adventure = room['adventure']!, ada = [...adventure.players.values()][0]!;
  return {
    adventure, ada, step: () => ownStep(adventure, ada),
    wait(ms: number) { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; room.step(); } },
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
  w.adventure.give(w.ada, { pick_stone: 1 }); hasMined(w.adventure, w.ada); w.wait(1000);
  expect(w.step()).toBe('planter');
  expect(knows(w, 'thorn_sword', 'planter', 'axe_stone', 'pick_stone')).toEqual([]);
  expect(w.adventure.bag(w.ada)).toMatchObject({ workbench: 1, thistle_tuft: 2 });
  expect(w.adventure.bag(w.ada).golden_thimble).toBeUndefined();
  hasPlaced(w.adventure, w.ada, 'planter'); w.wait(600);
  expect(w.adventure.bag(w.ada).gem_seed).toBe(1);
  // Two wands use up both tufts, and no imps come before the sword.
  w.adventure.take(w.ada, { thistle_tuft: 2 }); w.wait(600);
  expect(w.adventure.bag(w.ada).thistle_tuft).toBe(1);
  w.adventure.give(w.ada, { thistle_tuft: 1 });
  // Whoever has a sword needs none of what they left out. They have the tufts already that the imps would drop.
  w.adventure.give(w.ada, { thorn_sword: 1 }); w.wait(600);
  expect(w.step()).toBe('boots');
  // No thistle cub lives near before the Seamantis, so there would be no way to the boots.
  expect(w.adventure.bag(w.ada).soft_fur).toBe(1);
  expect(knows(w, 'builders_wand', 'storage_chest')).toEqual([]);
  // What wakes the Seamantis comes only when she is next.
  expect(w.adventure.bag(w.ada).golden_thimble).toBeUndefined();
  w.adventure.give(w.ada, { leather_boots: 1 }); w.wait(600);
  expect([w.step(), w.adventure.bag(w.ada).golden_thimble]).toEqual(['mantis', 1]);
  w.adventure.give(w.ada, { needle: 1 }); w.wait(600);
  expect(w.step()).toBe('sew');
}, 60_000);

it('goes on after the first puzzle, and in worlds that stood at the lantern', () => {
  const w = world();
  w.solve('dawn');
  expect([w.step(), w.adventure.bag(w.ada).workbench]).toEqual(['bench', 1]);
  // Nobody gets past the pickaxe without one of their own.
  w.solve('pen');
  expect(w.step()).toBe('pick');
  w.adventure.give(w.ada, { pick_stone: 1 }); w.wait(600);
  expect(w.step()).toBe('rock');
  hasMined(w.adventure, w.ada); w.wait(1000);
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
  const later = [...FROM_MANTIS.recipes, ...(Object.keys(MOMENTS) as (keyof typeof MOMENTS)[])], key = w.adventure.key(w.ada);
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
  w.wait(1000);
  expect(knows(w, 'pail_lily', ...later)).toEqual(FROM_MANTIS.recipes);
}, 120_000);

it('teaches every patch after the trail, step by step', () => {
  const w = world();
  w.adventure.give(w.ada, { needle: 1, thorn_sword: 1, bramble_thorn: 1 }); openTrail(w.adventure); w.wait(1000);
  // Each boss and rock brings what its patches are made of.
  w.adventure.give(w.ada, { ember: 1, living_thread: 1, storm_pearl: 1, dawnsilver: 1 });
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
  for (let i = 0; i < 1000; i++) trickle(w.adventure, w.ada);
  expect(left()).toEqual([]);
}, 120_000);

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
