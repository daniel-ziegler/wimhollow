// The cave that a puzzle opens keeps the puzzle's recipe until somebody reads it there, comes up on nobody, lets people in and out, and nothing comes back afterwards.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { CAVE, CAVES, fromCave, isInside, signOf, TIMES, type Old } from '../src/rules/cave';
import { PLAYER_RADIUS } from '../src/rules/config';
import { beside, cairns, slabAcross } from '../src/rules/features/cairns';
import { after, readMoves, solve as wayOut } from '../src/rules/features/cairn-stones';
import { oldPuzzles, thingOfOld } from '../src/rules/features/cave-doors';
import { changePuzzle, gardenFor, puzzleFor } from '../src/rules/features/own-puzzles';
import type { Thing, ThingState } from '../src/rules/things';
import { canoe, canoeSpot, isForRiver, towardsRiver } from '../src/rules/features/canoe';
import { planOrWhy } from '../src/rules/features/building-plan';
import { cave } from '../src/rules/features/cave';
import { hurtPlayer, spawnFoe } from '../src/rules/features/combat';
import { puzzle } from '../src/rules/features/puzzle';
import { POOLS } from '../src/rules/features/puzzle-finds';
import { recipesOf, type RecipeId } from '../src/rules/items';
import { allFences, fenceText, holds } from '../src/rules/features/puzzle-board';
import { gardensOf, LESSON, stepsAt, type CairnPlace } from '../src/rules/features/puzzle-places';
import { beginStage } from '../src/rules/features/stages';
import { LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import { World } from '../src/rules/world';

const [FIRST, AFTER] = CAVES as [(typeof CAVES)[number], (typeof CAVES)[number]];
function started(stage: string, solo = false) {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS.divided]()), { land } = world;
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, solo, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
  }, false, true, true);
  const you = world.join('You', 0), wait = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } };
  beginStage(adventure, you, stage, wait);
  adventure.joined(you);
  /** Somebody else who comes at the beginning of the trail. */
  const join = (name: string) => { const who = world.join(name, 1); adventure.joined(who); return who; };
  return { adventure, land, you, wait, join };
}
/** Whether they can stand there, with the walls of the caves that this person sees. */
const stands = (land: World['land'], body: object) => ({ x, z }: { x: number; z: number }) => land.isFree(x, z) && !(land.cavesOf.get(body) ?? land.caves).some(c => c.solids.some(s => Math.hypot(s.x - x, s.z - z) < s.radius + PLAYER_RADIUS - 1e-6));
const at = (old: Old, x: number, z: number) => fromCave(old, x, z);
/** Every tenth of a tile from outside to the machine, down the middle of the doorway. */
const wayIn = (land: World['land'], body: object, old: Old) => Array.from({ length: 27 }, (_, i) => at(old, 0, 3.6 - i / 10)).every(stands(land, body));
type Started = ReturnType<typeof started>;
const plans = ({ adventure }: Started, id: string) => { const old = oldPuzzles(adventure).find(o => o.id === id)!, thing = thingOfOld(adventure, old)!; return { old, thing, beds: gardensOf(adventure.land.map, true).find(g => g.id === id)?.board }; };
/** How it is for this person, whose puzzles are all their own. */
const of = ({ adventure, you }: Started, thing: Thing, who = you) => puzzleFor(adventure, who, thing);
/** Goes to the sign, wakes it, and makes the last moves. */
function solve(s: Started, id: string, who = s.you) {
  const { adventure } = s, { old, thing, beds } = plans(s, id), sign = signOf(old);
  adventure.moveTo(who, sign.x + 1, sign.z);
  puzzle.ask!(adventure, who, { wake: id });
  if (beds) { puzzle.ask!(adventure, who, { garden: id, fence: [...allFences(beds)].find(f => holds(beds, f)), done: true }); return; }
  adventure.moveTo(who, thing.x, thing.z + 1.5);
  const state = () => puzzleFor(adventure, who, thing);
  for (let step = Number(state().step); !state().solved && step === state().step; step++) {
    const now = stepsAt(id as CairnPlace)[step]!, made = readMoves(now, state().moves);
    wayOut(now, after(now, made))!.forEach((move, i) => cairns.ask!(adventure, who, { place: id, step, at: made.length + i, move: [...move] }));
  }
}
const readIn = ({ adventure, you }: Started, old: Old, who = you) => { const { x, z } = at(old, 0, 0.9); adventure.moveTo(who, x, z); cave.ask!(adventure, who, { read: true }); };

it('comes up where its solved puzzle sank, and teaches once, inside', () => {
  const s = started('cave'), { adventure, land, you, wait } = s, { old, thing: garden, beds } = plans(s, FIRST.board), sign = signOf(old), mine = () => of(s, garden), taught = () => adventure.recall(`taught:${adventure.key(you)}:${FIRST.place}`) === true;
  // Nobody can walk out through the walls either.
  const reached = () => { const seen = new Set<string>(), next = [[0, 1]]; for (let c = next.pop(); c; c = next.pop()) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const x = c[0]! + dx, z = c[1]! + dz; if (Math.abs(x) > 50 || Math.abs(z) > 50 || seen.has(`${x} ${z}`) || !stands(land, you)(at(old, x / 10, z / 10 + 0.4))) continue; seen.add(`${x} ${z}`); next.push([x, z]); } return seen; };

  // It sleeps until somebody at its sign wakes it, and can't be solved before.
  changePuzzle(adventure, you, garden, { up: false, fence: fenceText([beds!.start]) });
  adventure.moveTo(you, garden.x + 2, garden.z - 2);
  puzzle.ask!(adventure, you, { garden: old.id, fence: [...allFences(beds!)].find(f => holds(beds!, f)), done: true });
  puzzle.ask!(adventure, you, { wake: old.id });
  expect([mine().up, mine().solved]).toEqual([false, false]);
  adventure.moveTo(you, sign.x + 1, sign.z);
  puzzle.ask!(adventure, you, { wake: old.id });
  // Once everyone has left it goes back to sleep, and it does not while somebody is at its sign.
  wait(TIMES.leaves + 300);
  expect(mine().up).toBe(true);
  adventure.moveTo(you, sign.x + 9, sign.z + 9); wait(TIMES.leaves + 300);
  expect(mine().up).toBe(false);

  // Solved, it sinks, and the cave comes up there. Whoever stands there is put beside it.
  solve(s, old.id); adventure.moveTo(you, garden.x, garden.z);
  wait(200);
  expect([mine().solved, mine().gone, mine().cave, taught()]).toEqual([true, false, CAVE.none, false]);
  wait(TIMES.stays + TIMES.sinks + 400);
  expect([mine().gone, mine().cave, isInside(old, you), stands(land, you)(you), wayIn(land, you, old)]).toEqual([true, CAVE.shut, false, true, false]);
  expect(reached().size).toBeGreaterThan(100);
  expect([...reached()].some(k => Math.abs(Number(k.split(' ')[0])) > 40)).toBe(false);
  wait(TIMES.rises + 200);
  expect([mine().cave, wayIn(land, you, old)]).toEqual([CAVE.open, true]);
  // From out here nobody learns it.
  cave.ask!(adventure, you, { read: true });
  expect(mine().cave).toBe(CAVE.open);
  readIn(s, old);
  // The crystal whirls first.
  expect([mine().cave, taught()]).toEqual([CAVE.whirls, false]);
  wait(TIMES.whirls + 200);
  expect([mine().cave, taught()]).toEqual([CAVE.given, true]);
  // It stays as long as somebody looks around in it, and goes once they have walked out.
  wait(5000);
  expect(mine().cave).toBe(CAVE.given);
  // One step past the sill its door shuts behind you, and holds until the cave has sunk.
  const out = at(old, 0, 2.7); adventure.moveTo(you, out.x, out.z); wait(200);
  expect([mine().cave, wayIn(land, you, old), stands(land, you)(you)]).toEqual([CAVE.goes, false, true]);
  wait(TIMES.goes + 200);
  expect([mine().cave, stands(land, you)(at(old, 0, -2.8))]).toEqual([CAVE.left, true]);
  // A world that starts again lays no new garden there, and nothing comes back.
  puzzle.open!(adventure); wait(12_000);
  expect(adventure.thingsOf('garden').filter(t => t.state.board === old.id).map(t => of(s, t).cave)).toEqual([CAVE.left]);
}, 60_000);

it('nothing harms somebody from solving a puzzle until its cave is gone, and whoever falls elsewhere in between finds the cave open later', () => {
  const s = started('old-puzzle'), { adventure, you, wait } = s, { old, thing } = plans(s, 'cairns2'), mine = () => of(s, thing).cave;
  const hurts = () => hurtPlayer(adventure, you, 1, 0);
  solve(s, 'cairns2'); wait(2500);
  expect([of(s, thing).solved, hurts()]).toEqual([true, false]);
  // They walk off and lose their last heart while it sinks.
  adventure.moveTo(you, old.x + 25, old.z); wait(200); hurtPlayer(adventure, you, 9999, 0);
  wait(TIMES.stays + TIMES.sinks + TIMES.rises + 30_000);
  expect(mine()).toBe(CAVE.open);
  const { x, z } = at(old, 0, 3.6); adventure.moveTo(you, x, z); wait(200);
  expect([wayIn(s.land, you, old), hurts()]).toEqual([true, false]);
  readIn(s, old); wait(TIMES.whirls + 300);
  expect([mine(), hurts()]).toEqual([CAVE.given, false]);
  adventure.moveTo(you, x, z); wait(200);
  expect([mine(), hurts()]).toEqual([CAVE.goes, false]);
  wait(TIMES.goes + 300);
  expect([mine(), hurts()]).toEqual([CAVE.left, true]);
}, 60_000);

it('every puzzle has a sign that people can reach and room for its cave', () => {
  const s = started('cave'), { adventure, land } = s, all = oldPuzzles(adventure);
  expect(all.length).toBe(adventure.thingsOf('garden').length + adventure.thingsOf('cairns').length);
  for (const old of all) {
    const sign = signOf(old), free = [[1, 0], [-1, 0], [0, 1], [0.7, 0.7], [-0.7, 0.7]].some(([x, z]) => land.isFree(sign.x + x! * 1.2, sign.z + z! * 1.2));
    expect([old.id, free, Array.from({ length: 40 }, (_, i) => at(old, 0, 4 - i / 10)).every(p => land.isFree(p.x, p.z))]).toEqual([old.id, true, true]);
  }
}, 60_000);

it('stacked stones give all that they teach in their cave', () => {
  const s = started('cave'), { adventure, land, you, wait } = s, { old, thing } = plans(s, 'cairns1'), mine = () => of(s, thing), taught = () => adventure.recall(`taught:${adventure.key(you)}:cairns1`), blocked = () => !stands(land, you)({ x: thing.x, z: thing.z }) || !stands(land, you)(beside(thing, slabAcross(1), 0));
  expect([mine().up, blocked()]).toEqual([false, false]);
  const sign = signOf(old); adventure.moveTo(you, sign.x + 1, sign.z); puzzle.ask!(adventure, you, { wake: 'cairns1' }); wait(100);
  expect([mine().up, blocked()]).toEqual([true, true]);
  solve(s, 'cairns1');
  expect([mine().solved, taught()]).toEqual([true, undefined]);
  wait(TIMES.stays + TIMES.sinks + TIMES.rises + 900);
  expect([mine().cave, wayIn(land, you, old)]).toEqual([CAVE.open, true]);
  readIn(s, old); wait(TIMES.whirls + 300);
  expect([taught(), adventure.bag(you).waking_coal]).toEqual([true, 1]);
}, 60_000);

it('on the first trail everyone has the puzzles and caves for themselves', () => {
  const s = started('forest-path'), { adventure, land, you, wait } = s, bo = s.join('Bo'), { old, thing } = plans(s, 'pen'), now = (p: typeof you) => { const { up, solved, cave: c } = gardenFor(adventure, p, thing); return [up, solved, c]; };
  solve(s, 'pen'); wait(TIMES.stays + TIMES.sinks + TIMES.rises + 900);
  expect([now(you), now(bo), thing.state.cave]).toEqual([[true, true, CAVE.open], [false, false, CAVE.none], CAVE.none]);
  // The walls are there for the one who sees them, and the other walks over the grass.
  const wall = at(old, 0, -2.8);
  expect([stands(land, you)(wall), stands(land, bo)(wall)]).toEqual([false, true]);
  // The next step comes with what the cave gives, and not before.
  expect(adventure.hasLearned(you, 'planter')).toBe(false);
  readIn(s, old); wait(TIMES.whirls + 1500);
  expect([adventure.hasLearned(you, 'planter'), adventure.hasLearned(bo, 'planter'), now(you)[2]]).toEqual([true, false, CAVE.given]);
  // The last one gives what its chest gave.
  solve(s, 'glen', bo); wait(TIMES.stays + TIMES.sinks + TIMES.rises + 900);
  const acorns = adventure.bag(bo).golden_acorn ?? 0;
  readIn(s, plans(s, 'glen').old, bo); wait(TIMES.whirls + 1500);
  expect([adventure.hasLearned(bo, 'thorn_sword'), adventure.bag(bo).golden_acorn, adventure.thingsOf('chest').some(c => c.state.recipe === 'builders_wand')]).toEqual([true, acorns + 1, false]);
}, 60_000);

it('people build where a puzzle was once all of them are through with it, and whoever comes later still gets what it keeps', () => {
  const s = started('forest-path'), { adventure, land, you, wait } = s, bo = s.join('Bo'), { old, thing } = plans(s, 'pen'), x = Math.round(old.x), z = Math.round(old.z);
  const may = () => typeof planOrWhy(land, [], 'floor', x, z) !== 'function', through = (who: typeof you) => { solve(s, 'pen', who); wait(TIMES.stays + TIMES.sinks + TIMES.rises + 900); readIn(s, old, who); wait(TIMES.whirls + 300); adventure.moveTo(who, land.map.spawn.x, land.map.spawn.z); wait(TIMES.leaves + TIMES.sinks + 5000); };
  through(you);
  expect([puzzleFor(adventure, you, thing).cave, may()]).toEqual([CAVE.left, false]);
  through(bo);
  expect(may()).toBe(true);
  adventure.add('floor', x + 0.5, z + 0.5);
  const cy = s.join('Cy'), sign = signOf(old), had = JSON.stringify([adventure.bag(cy), [...adventure.recipesOf(cy)]]);
  adventure.moveTo(cy, sign.x + 1, sign.z); puzzle.ask!(adventure, cy, { wake: 'pen' }); wait(TIMES.sinks + 700);
  expect(puzzleFor(adventure, cy, thing).solved).toBe(true);
  expect(JSON.stringify([adventure.bag(cy), [...adventure.recipesOf(cy)]])).not.toBe(had);
}, 60_000);

it('the ground of the first puzzle stays closed for whoever joins later, but not for someone alone or where people had built', () => {
  const free = (solo: boolean, built: boolean) => { const s = started('camp', solo), { old, thing } = plans(s, LESSON); if (built) s.adventure.add('floor', Math.round(old.x) + 0.5, Math.round(old.z) + 0.5); s.wait(4500); return [of(s, thing).solved, thing.state.free]; };
  expect([free(false, false), free(true, false), free(false, true)]).toEqual([[true, false], [true, true], [true, true]]);
}, 60_000);

it('after the Seamantis everyone still earns their own rewards', () => {
  const s = started('old-puzzle'), { adventure, land, you, wait } = s, bo = s.join('Bo'), { old, thing } = plans(s, 'cairns2');
  // Bo is as far on the trail by now.
  adventure.remember(`guide:step:${adventure.key(bo)}`, 'done'); wait(500);
  const knows = (p: typeof you) => adventure.recipesOf(p).length, before = [knows(you), knows(bo)] as [number, number], acorns = adventure.bag(you).golden_acorn ?? 0;
  const run = (who: typeof you) => { solve(s, 'cairns2', who); wait(TIMES.stays + TIMES.sinks + TIMES.rises + 900); readIn(s, old, who); wait(TIMES.whirls + 500); };
  run(you);
  expect(knows(you) + (adventure.bag(you).golden_acorn ?? 0)).toBeGreaterThan(before[0] + acorns);
  expect([knows(bo), of(s, thing).solved, of(s, thing, bo).solved, thing.state.solved]).toEqual([before[1], true, false, false]);
  // Bo's own is still there, and only Bo gets what it gives.
  const mine = knows(you);
  run(bo);
  expect([knows(bo) > before[1], knows(you), of(s, thing, bo).cave]).toEqual([true, mine, CAVE.given]);
  const canoe = plans(s, AFTER.board);
  solve(s, AFTER.board); wait(TIMES.stays + TIMES.sinks + TIMES.rises + 900); readIn(s, canoe.old); wait(TIMES.whirls + 500);
  expect([you, bo].map(p => [adventure.bag(p).canoe ?? 0, adventure.hasLearned(p, 'canoe')])).toEqual([[1, true], [0, false]]);
  // Bo hasn't beaten the Wartlock, so no canoe comes. Knowing every recipe already, they still don't find an empty cave.
  for (const recipe of recipesOf(true) as RecipeId[]) { adventure.learn(recipe); adventure.learnFor(bo, recipe); }
  const held = (p: typeof bo) => Object.values(adventure.bag(p)).reduce<number>((sum, n) => sum + (n ?? 0), 0);
  solve(s, AFTER.board, bo); wait(TIMES.stays + TIMES.sinks + TIMES.rises + 900);
  const carried = held(bo); readIn(s, canoe.old, bo); wait(TIMES.whirls + 500);
  expect([adventure.bag(bo).canoe ?? 0, held(bo) > carried]).toEqual([0, true]);
  // Enemies stay out of a cave that anyone has.
  expect(land.caves.some(c => c.x === canoe.old.x)).toBe(true);
}, 60_000);

it('whoever knows all recipes by the time they solve a puzzle finds a material there, once', () => {
  const s = started('old-puzzle'), { adventure, you, wait } = s, bo = s.join('Bo'), { old, thing } = plans(s, 'cairns2');
  adventure.remember(`guide:step:${adventure.key(bo)}`, 'done'); wait(500);
  // What a friend finds teaches the whole group.
  for (const recipe of recipesOf(true) as RecipeId[]) { adventure.learn(recipe); adventure.learnFor(bo, recipe); }
  wait(500);
  const bag = () => ({ ...adventure.bag(bo) }) as Record<string, number>, run = () => { const before = bag(); solve(s, 'cairns2', bo); wait(TIMES.stays + TIMES.sinks + TIMES.rises + 900); readIn(s, old, bo); wait(TIMES.whirls + 500); return Object.entries(bag()).flatMap(([item, n]) => (n > (before[item] ?? 0) ? [[item, n - (before[item] ?? 0)] as const] : [])); };
  const yours = { ...adventure.bag(you) }, found = run(), pools = Object.values(POOLS), all = new Map<string, number>(pools.flatMap(p => [...p.rare.map(item => [item, 1] as const), ...p.common.flatMap(c => Object.entries(c))]));
  expect(found.length).toBe(1);
  expect(all.has(found[0]![0])).toBe(true);
  expect([of(s, thing, bo).cave, adventure.bag(you)]).toEqual([CAVE.given, yours]);
  // Started over, it gives nothing more.
  changePuzzle(adventure, bo, thing, { step: 0, moves: '', solved: false, up: false, gone: false, cave: CAVE.none });
  expect(run()).toEqual([]);
}, 60_000);

it('a world from before keeps what was solved, half done and in a cave', () => {
  const s = started('cave'), { adventure, you, wait } = s, was = (id: string, state: ThingState) => { const { old, thing } = plans(s, id); adventure.remember(`puzzle:slept:${id}`, false); adventure.change(thing, { up: true, gone: false, waits: false, ...state }); return { old, thing }; };
  const done = was('hogs-small', { solved: true }), half = was('mole-first', { fence: fenceText(plans(s, 'mole-first').beds!.lines.slice(0, 1).map(() => plans(s, 'mole-first').beds!.start)) }), stones = was('cairns2', { step: 1, moves: '' }), piles = was('cairns1', { solved: true });
  // The cave of one that rose before stood there as things.
  const risen = plans(s, FIRST.board); adventure.change(risen.thing, { solved: true, gone: true });
  adventure.add('spirit_cave', risen.old.x, risen.old.z, { of: FIRST.board, open: true, read: false, given: false }); adventure.add('cave_stone', risen.old.x + 3, risen.old.z, { wide: 0.4 });
  // Someone solved this one by themselves.
  adventure.remember(`puzzle:own:pen:${adventure.key(you)}`, { fence: '', solved: true, clues: 0 });
  puzzle.open!(adventure); wait(500);
  const state = ({ thing }: { thing: { state: ThingState } }) => [thing.state.up, thing.state.solved, thing.state.gone, thing.state.cave];
  expect([state(done), state(piles), state(half), state(stones), stones.thing.state.step]).toEqual([[false, true, true, CAVE.left], [false, true, true, CAVE.left], [false, false, false, CAVE.none], [false, false, false, CAVE.none], 1]);
  expect([risen.thing.state.cave, adventure.thingsOf('spirit_cave').length, adventure.thingsOf('cave_stone').length]).toEqual([CAVE.open, 0, 0]);
}, 60_000);

it('whoever shared puzzles before keeps what they had, and newcomers have all of theirs', () => {
  const s = started('cave'), { adventure, you, wait } = s, { thing } = plans(s, 'hogs-small'), stones = plans(s, 'cairns2').thing;
  // As such a world was: the group had solved one, knew what it taught, and was at the second stones of another.
  adventure.learn('sun_catcher'); adventure.remember('teaches:garden5', true); adventure.remember('puzzle:each', null);
  adventure.change(thing, { solved: true, gone: true, up: false, cave: CAVE.given }); adventure.change(stones, { step: 1 });
  cave.open!(adventure);
  const bo = s.join('Bo'); wait(1000);
  expect([of(s, thing).solved, of(s, thing).cave, of(s, stones).step, adventure.hasLearned(you, 'sun_catcher')]).toEqual([true, CAVE.left, 1, true]);
  expect([of(s, thing, bo).solved, of(s, stones, bo).step]).toEqual([false, 0]);
}, 60_000);

it('the one near the Wartlock has no sign before it is beaten, and its cave gives each person one canoe', () => {
  {
    const { adventure, land, you } = started('wartlock'), garden = adventure.thingsOf('garden').find(t => t.state.board === AFTER.board)!, sign = signOf(gardensOf(land.map, true).find(g => g.id === AFTER.board)!);
    adventure.moveTo(you, sign.x + 1, sign.z);
    puzzle.ask!(adventure, you, { wake: AFTER.board });
    expect([of({ adventure, you } as Started, garden).waits, of({ adventure, you } as Started, garden).up, adventure.hasLearned(you, 'canoe')]).toEqual([true, false, false]);
  }
  const { adventure, land, you, wait } = started('old-puzzle'), garden = adventure.thingsOf('garden').find(t => t.state.board === AFTER.board)!, plan = gardensOf(land.map, true).find(g => g.id === AFTER.board)!, sign = signOf(plan);
  expect([garden.x, garden.z, of({ adventure, you } as Started, garden).waits, of({ adventure, you } as Started, garden).up, adventure.bag(you).canoe, adventure.hasLearned(you, 'canoe')]).toEqual([AFTER.x, AFTER.z, false, false, undefined, false]);
  adventure.moveTo(you, sign.x + 1, sign.z);
  puzzle.ask!(adventure, you, { wake: AFTER.board });
  puzzle.ask!(adventure, you, { garden: AFTER.board, fence: [...allFences(plan.board)].find(f => holds(plan.board, f)), done: true });
  expect(of({ adventure, you } as Started, garden).solved).toBe(true);
  wait(TIMES.stays + TIMES.sinks + TIMES.rises + 900);
  expect([of({ adventure, you } as Started, garden).cave, adventure.bag(you).canoe]).toEqual([CAVE.open, undefined]);
  const inside = fromCave(plan, 0, 0.9);
  adventure.moveTo(you, inside.x, inside.z);
  cave.ask!(adventure, you, { read: true }); wait(TIMES.whirls + 500);
  cave.ask!(adventure, you, { read: true }); wait(TIMES.whirls + 500);
  expect([adventure.bag(you).canoe, adventure.hasLearned(you, 'canoe')]).toEqual([1, true]);
  // Then people are sent to the river with it, where it goes and where they can stand, until they have ridden it.
  const river = towardsRiver(land, plan)!, near = Array.from({ length: 81 }, (_, i) => canoeSpot(land, river.x + (i % 9) - 4, river.z + Math.floor(i / 9) - 4)).find(Boolean)!;
  expect([isForRiver(adventure, you), land.isFree(river.x, river.z)]).toEqual([true, true]);
  adventure.moveTo(you, river.x, river.z);
  canoe.useItem!.canoe!(adventure, you, near);
  const boat = adventure.thingsOf('canoe')[0]!;
  canoe.use!.canoe!(adventure, you, boat);
  expect(isForRiver(adventure, you)).toBe(true);
  wait(60_000);
  for (let i = 0; i < 3; i++) canoe.step!(adventure);
  expect(isForRiver(adventure, you)).toBe(false);
}, 60_000);

// The sign, and where the view moves in, lie further out than the ground that enemies keep off. open: not at stacked stones, where that ground reaches past the sign.
it.each([['hogs-1', true], ['cairns5', false]] as const)('no enemy goes for whoever solves %s, also at its sign, but for a friend there and for whoever fights or leaves', (id, open) => {
  const s = started('old-puzzle'), { adventure, you, wait } = s, bo = s.join('Bo'), { old } = plans(s, id), sign = signOf(old), gap = Math.hypot(sign.x - old.x, sign.z - old.z);
  const out = (more: number) => ({ x: old.x + (sign.x - old.x) * (1 + more / gap), z: old.z + (sign.z - old.z) * (1 + more / gap) }), edge = out(1.6), by = out(3.4);
  const foe = spawnFoe(adventure, 'imp', by.x, by.z)!;
  const after = (who: typeof you) => { Object.assign(foe, { x: by.x, z: by.z, home: { ...by }, target: who.id, state: 'chase', returning: false }); wait(100); return foe.target === who.id; };
  wait(5000); adventure.moveTo(you, edge.x, edge.z); adventure.moveTo(bo, edge.x + 0.3, edge.z);
  expect(after(you)).toBe(open);
  puzzle.ask!(adventure, you, { wake: id });
  expect([after(you), hurtPlayer(adventure, you, 1, 0)]).toEqual([false, false]);
  expect(after(bo)).toBe(open);
  adventure.receive(you, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: 0 } });
  expect(after(you)).toBe(open);
  const gone = out(6); wait(3000); adventure.moveTo(you, gone.x, gone.z);
  expect(after(you)).toBe(true);
});
