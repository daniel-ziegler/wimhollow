// Patches with one clear way each: every one has exactly one, so none is out of reach, and the teacher sews nothing for free, from afar or before its time.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { firstRole } from '../src/rules/features/first-role';
import { lift } from '../src/rules/features/levels';
import { patchPicks } from '../src/rules/features/patch-picks';
import { hasMet, patchTeacher, standsWith, trickFrom, wonWith } from '../src/rules/features/patch-teacher';
import { boardOf, lay } from '../src/rules/features/patchwork';
import { beginStage } from '../src/rules/features/stages';
import { teachOwn } from '../src/rules/features/teaching';
import { isRecipeId, RECIPES, type ItemId, type RecipeId } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import { PATCH_STEPS, patchesOf } from '../src/rules/patch-order';
import { PICKED, RESTING, TAUGHT, WAYS } from '../src/rules/patch-ways';
import { isPatch } from '../src/rules/patchwork';
import { WITH_NEEDLE, WITH_PENDANT } from '../src/rules/teaches';
import { World } from '../src/rules/world';

it('gives every patch exactly one way, or lets it rest', () => {
  // The Queen Bee has a map of its own (rules/weapon-maps.ts).
  const all = PATCH_STEPS.flatMap(s => patchesOf(s.id)).filter(id => id !== 'queen_bee');
  const ways: ItemId[] = [...WITH_NEEDLE, ...WITH_PENDANT, ...PICKED.map(p => p.patch), ...Object.values(TAUGHT).flat(), ...RESTING];
  expect([...ways].sort()).toEqual([...all].sort());
});

it('brings the basic patches that people pick by puzzles and levels, each once, and sews the others only for what they take', () => {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS.divided]());
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
  }, false, true, true);
  expect(WAYS.has(adventure)).toBe(true);
  const you = world.join('You', 0), run = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } };
  beginStage(adventure, you, 'shrine', run);
  adventure.joined(you); run(2000);
  let known = new Set<RecipeId>();
  const fresh = () => { const has = Object.keys(RECIPES).filter(isRecipeId).filter(id => isPatch(RECIPES[id].makes) && adventure.hasLearned(you, id)), out = has.filter(id => !known.has(id)).sort(); known = new Set(has); return out; };
  expect(fresh()).toEqual(['cloth_heart', 'ladybird']);
  const pick = (patch: ItemId) => patchPicks.ask!(adventure, you, { pick: patch }), owns = (patch: ItemId) => adventure.bag(you)[patch] ?? 0;
  // What they try first comes before any pick, with the first level. It brings its patch once, however often they choose.
  pick('quick_feather'); run(600); expect(fresh()).toEqual([]);
  lift(adventure, you, 2); run(600); pick('quick_feather'); expect(fresh()).toEqual([]);
  firstRole.ask!(adventure, you, { choose: 'nobody' }); expect(fresh()).toEqual([]);
  for (const choose of ['supporter', 'protector', 'supporter']) firstRole.ask!(adventure, you, { choose });
  expect([fresh(), owns('healing_patch'), owns('bluebell')]).toEqual([['healing_patch'], 1, 0]);
  // It took the place of one of two, so one is left to have at once.
  pick('quick_feather'); expect([fresh(), owns('quick_feather')]).toEqual([['quick_feather'], 1]);
  // After that, what they picked comes with the next puzzle, and solving the same one again brings nothing.
  pick('lucky_penny'); run(600); expect(fresh()).toEqual([]);
  teachOwn(adventure, you, 'garden17'); expect([fresh(), owns('lucky_penny')]).toEqual([['lucky_penny'], 1]);
  pick('fire_patch'); teachOwn(adventure, you, 'garden17'); run(600); expect(fresh()).toEqual([]);
  lift(adventure, you, 3); run(600); expect([fresh(), owns('fire_patch')]).toEqual([['fire_patch'], 1]);
  // What is earned before they pick waits for them. Nothing comes twice or before its level.
  teachOwn(adventure, you, 'garden19'); run(600); expect(fresh()).toEqual([]);
  pick('lucky_penny'); pick('gem_heart'); pick('woodpecker'); expect(fresh()).toEqual([]);
  pick('mosquito'); expect(fresh()).toEqual(['mosquito']);
  pick('turtle'); expect(fresh()).toEqual([]);
  lift(adventure, you, 6); run(600); expect(fresh()).toEqual(['turtle']);
  pick('acorn_rattle'); pick('wind_patch'); expect([fresh(), owns('acorn_rattle')]).toEqual([['wind_patch'], 1]);
  pick('puffcap'); run(3000); expect(fresh()).toEqual([]);
  adventure.give(you, { blue_pendant: 1 }); run(2200); expect(fresh()).toEqual(WITH_PENDANT.filter(id => id !== 'healing_patch'));

  const ask = (what: { talk?: true; sew?: string; learnt?: string }) => patchTeacher.ask!(adventure, you, what), many = (id: RecipeId) => adventure.bag(you)[RECIPES[id].makes] ?? 0;
  adventure.give(you, { ...RECIPES.spirit_bolt.needs });
  ask({ talk: true }); expect(hasMet(adventure, you)).toBe(false);
  adventure.add('patch_board', you.x + 1, you.z);
  // No kind before its turn. Chains come with the pendant they have, without her.
  ask({ talk: true }); ask({ learnt: 'strong' }); ask({ sew: 'spirit_bolt' });
  expect([standsWith(adventure, you).kinds, many('spirit_bolt')]).toEqual([0, 0]);
  ask({ learnt: 'chain' }); expect([many('woodpecker'), many('glass_bead')]).toEqual([1, 2]);
  // Her gift comes once, and the next kind waits for a win with this one.
  ask({ learnt: 'chain' }); ask({ learnt: 'strong' }); expect([many('woodpecker'), standsWith(adventure, you).kinds]).toEqual([1, 1]);
  wonWith(adventure, you); ask({ learnt: 'strong' }); expect(standsWith(adventure, you).kinds).toBe(1);
  ask({ sew: 'spirit_bolt' }); ask({ sew: 'spirit_bolt' }); expect(many('spirit_bolt')).toBe(1);
  // Wherever there is room for it.
  const wears = (item: ItemId) => { for (let at = 0; at < 64 && !boardOf(adventure, you).pieces.some(p => p.item === item); at++) lay(adventure, you, { ...boardOf(adventure, you), pieces: [{ item, x: at % 8, y: Math.floor(at / 8), turn: 0 }] }); expect(boardOf(adventure, you).pieces.length).toBe(1); };
  wears('woodpecker'); wonWith(adventure, you); ask({ learnt: 'strong' }); expect(standsWith(adventure, you)).toEqual({ met: true, kinds: 2, used: false });
  // A trick that only an enemy teaches, and only once its kind is open.
  expect(trickFrom(adventure, you, 'totter', 9)).toBeNull();
  wears('greater_fire'); wonWith(adventure, you); ask({ learnt: 'big' });
  adventure.give(you, { ...RECIPES.domino.needs }); ask({ sew: 'domino' }); expect(many('domino')).toBe(0);
  expect(trickFrom(adventure, you, 'totter', 0)).toBeNull();
  expect(trickFrom(adventure, you, 'totter', 9)).toBe('domino');
  // Resting ones come from nowhere.
  adventure.give(you, { ...RECIPES.candle.needs }); ask({ sew: 'candle' }); expect(many('candle')).toBe(0);
});
