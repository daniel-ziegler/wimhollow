// Patches with one clear way each: every one has exactly one, so none is out of reach, and the teacher sews nothing for free, from afar or before its time.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { lift } from '../src/rules/features/levels';
import { hasMet, patchTeacher, trickFrom } from '../src/rules/features/patch-teacher';
import { beginStage } from '../src/rules/features/stages';
import { teachOwn } from '../src/rules/features/teaching';
import { hasBeen } from '../src/rules/features/weapon-maps';
import { isRecipeId, RECIPES, type RecipeId } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import { PATCH_STEPS, patchesOf } from '../src/rules/patch-order';
import { LEVEL_PATCHES, PUZZLE_PATCHES, TAUGHT, WAYS } from '../src/rules/patch-ways';
import { isPatch } from '../src/rules/patchwork';
import { WITH_NEEDLE, WITH_PENDANT } from '../src/rules/teaches';
import { World } from '../src/rules/world';

it('gives every patch exactly one way', () => {
  // The Queen Bee has a map of its own (rules/weapon-maps.ts).
  const all = PATCH_STEPS.flatMap(s => patchesOf(s.id)).filter(id => isRecipeId(id) && id !== 'queen_bee');
  const ways = [...WITH_NEEDLE, ...WITH_PENDANT, ...PUZZLE_PATCHES.flat(), ...Object.values(LEVEL_PATCHES).flat(), ...Object.values(TAUGHT).flat()];
  expect([...ways].sort()).toEqual([...all].sort());
});

it('brings the basic patches by puzzles and levels, and sews the others only for what they take', () => {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS.divided]());
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
  }, false, true, true);
  WAYS.add(adventure);
  const you = world.join('You', 0), run = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } };
  beginStage(adventure, you, 'shrine', run);
  adventure.joined(you); run(2000);
  let known = new Set<RecipeId>();
  const fresh = () => { const has = Object.keys(RECIPES).filter(isRecipeId).filter(id => isPatch(RECIPES[id].makes) && adventure.hasLearned(you, id)), out = has.filter(id => !known.has(id)).sort(); known = new Set(has); return out; };
  expect(fresh()).toEqual(['cloth_heart', 'ladybird']);
  teachOwn(adventure, you, 'garden17'); expect(fresh()).toEqual([...PUZZLE_PATCHES[0]!].sort());
  // Solving the same one again brings nothing.
  teachOwn(adventure, you, 'garden17'); expect(fresh()).toEqual([]);
  lift(adventure, you, 2); run(1100); expect(fresh()).toEqual([...LEVEL_PATCHES[2]!].sort());
  teachOwn(adventure, you, 'garden19'); expect(fresh()).toEqual([...PUZZLE_PATCHES[1]!].sort());
  teachOwn(adventure, you, 'garden7'); expect(fresh()).toEqual([]);
  // The chain needs energy, so it waits for the pendant.
  lift(adventure, you, 5); run(1100); expect(fresh()).toEqual([...LEVEL_PATCHES[3]!, ...LEVEL_PATCHES[4]!].sort());
  adventure.give(you, { blue_pendant: 1 }); run(2200); expect(fresh()).toEqual([...WITH_PENDANT, ...LEVEL_PATCHES[5]!].sort());

  const sew = (id: RecipeId) => patchTeacher.ask!(adventure, you, { sew: id }), many = (id: RecipeId) => adventure.bag(you)[RECIPES[id].makes] ?? 0;
  adventure.give(you, { ...RECIPES.spirit_bolt.needs });
  patchTeacher.ask!(adventure, you, { talk: true }); expect(hasMet(adventure, you)).toBe(false);
  adventure.add('patch_board', you.x + 1, you.z);
  sew('spirit_bolt'); expect(many('spirit_bolt')).toBe(0);
  expect(trickFrom(adventure, you, 'totter', 9)).toBeNull();
  patchTeacher.ask!(adventure, you, { talk: true });
  sew('spirit_bolt'); expect(many('spirit_bolt')).toBe(1); expect(fresh()).toEqual(['spirit_bolt']);
  adventure.give(you, { ...RECIPES.spirit_bolt.needs, ...RECIPES.domino.needs, ...RECIPES.candle.needs });
  // Known already, a trick that only an enemy teaches, and one from an area where they haven't been.
  sew('spirit_bolt'); sew('domino'); sew('candle'); expect([many('spirit_bolt'), many('domino'), many('candle')]).toEqual([1, 0, 0]);
  hasBeen(adventure, you, ['foot']); sew('candle'); expect(many('candle')).toBe(1);
  expect(trickFrom(adventure, you, 'totter', 0)).toBeNull();
  expect(trickFrom(adventure, you, 'totter', 9)).toBe('domino');
});
