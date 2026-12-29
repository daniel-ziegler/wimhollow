// The cave that a puzzle opens keeps the puzzle's recipe until somebody reads it there, comes up on nobody, lets people in and out, and nothing comes back afterwards.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { CAVE, CAVES, fromCave, isInside, signOf, TIMES, type Old } from '../src/rules/cave';
import { PLAYER_RADIUS } from '../src/rules/config';
import { cairns } from '../src/rules/features/cairns';
import { after, readMoves, solve as wayOut } from '../src/rules/features/cairn-stones';
import { oldPuzzles, thingOfOld } from '../src/rules/features/cave-doors';
import { gardenFor } from '../src/rules/features/own-puzzles';
import type { ThingState } from '../src/rules/things';
import { canoe, canoeSpot, isForRiver, towardsRiver } from '../src/rules/features/canoe';
import { cave } from '../src/rules/features/cave';
import { puzzle } from '../src/rules/features/puzzle';
import { allFences, fenceText, holds } from '../src/rules/features/puzzle-board';
import { gardensOf, stepsAt, type CairnPlace } from '../src/rules/features/puzzle-places';
import { beginStage } from '../src/rules/features/stages';
import { LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import { World } from '../src/rules/world';

const [FIRST, AFTER] = CAVES as [(typeof CAVES)[number], (typeof CAVES)[number]];
function started(stage: string) {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS.divided]()), { land } = world;
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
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
/** Goes to the sign, wakes it, and makes the last moves. */
function solve(s: Started, id: string, who = s.you) {
  const { adventure } = s, { old, thing, beds } = plans(s, id), sign = signOf(old);
  adventure.moveTo(who, sign.x + 1, sign.z);
  puzzle.ask!(adventure, who, { wake: id });
  if (beds) { puzzle.ask!(adventure, who, { garden: id, fence: [...allFences(beds)].find(f => holds(beds, f)), done: true }); return; }
  adventure.moveTo(who, thing.x, thing.z + 1.5);
  for (let step = Number(thing.state.step); !thing.state.solved && step === thing.state.step; step++) {
    const now = stepsAt(id as CairnPlace)[step]!, made = readMoves(now, thing.state.moves);
    wayOut(now, after(now, made))!.forEach((move, i) => cairns.ask!(adventure, who, { place: id, step, at: made.length + i, move: [...move] }));
  }
}
const readIn = ({ adventure, you }: Started, old: Old, who = you) => { const { x, z } = at(old, 0, 0.9); adventure.moveTo(who, x, z); cave.ask!(adventure, who, { read: true }); };

it('comes up where its solved puzzle sank, and teaches once, inside', () => {
  const s = started('cave'), { adventure, land, you, wait } = s, { old, thing: garden, beds } = plans(s, FIRST.board), sign = signOf(old), taught = () => adventure.recall(`teaches:${FIRST.place}`) === true;
  // Nobody can walk out through the walls either.
  const reached = () => { const seen = new Set<string>(), next = [[0, 1]]; for (let c = next.pop(); c; c = next.pop()) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const x = c[0]! + dx, z = c[1]! + dz; if (Math.abs(x) > 50 || Math.abs(z) > 50 || seen.has(`${x} ${z}`) || !stands(land, you)(at(old, x / 10, z / 10 + 0.4))) continue; seen.add(`${x} ${z}`); next.push([x, z]); } return seen; };

  // It sleeps until somebody at its sign wakes it, and can't be solved before.
  adventure.change(garden, { up: false, fence: fenceText([beds!.start]) });
  adventure.moveTo(you, garden.x + 2, garden.z - 2);
  puzzle.ask!(adventure, you, { garden: old.id, fence: [...allFences(beds!)].find(f => holds(beds!, f)), done: true });
  puzzle.ask!(adventure, you, { wake: old.id });
  expect([garden.state.up, garden.state.solved]).toEqual([false, false]);
  adventure.moveTo(you, sign.x + 1, sign.z);
  puzzle.ask!(adventure, you, { wake: old.id });
  // Once everyone has left it goes back to sleep, and it does not while somebody is at its sign.
  wait(TIMES.leaves + 300);
  expect(garden.state.up).toBe(true);
  adventure.moveTo(you, sign.x + 9, sign.z + 9); wait(TIMES.leaves + 300);
  expect(garden.state.up).toBe(false);

  // Solved, it sinks, and the cave comes up there. Whoever stands there is put beside it.
  solve(s, old.id); adventure.moveTo(you, garden.x, garden.z);
  wait(200);
  expect([garden.state.solved, garden.state.gone, garden.state.cave, taught()]).toEqual([true, false, CAVE.none, false]);
  wait(TIMES.stays + TIMES.sinks + 400);
  expect([garden.state.gone, garden.state.cave, isInside(old, you), stands(land, you)(you), wayIn(land, you, old)]).toEqual([true, CAVE.shut, false, true, false]);
  expect(reached().size).toBeGreaterThan(100);
  expect([...reached()].some(k => Math.abs(Number(k.split(' ')[0])) > 40)).toBe(false);
  wait(TIMES.rises + 200);
  expect([garden.state.cave, wayIn(land, you, old)]).toEqual([CAVE.open, true]);
  // From out here nobody learns it.
  cave.ask!(adventure, you, { read: true });
  expect(garden.state.cave).toBe(CAVE.open);
  readIn(s, old);
  // The crystal whirls first.
  expect([garden.state.cave, taught()]).toEqual([CAVE.whirls, false]);
  wait(TIMES.whirls + 200);
  expect([garden.state.cave, taught()]).toEqual([CAVE.given, true]);
  // A world that starts again lays no new garden there, and the cave stays.
  puzzle.open!(adventure); wait(12_000);
  expect(adventure.thingsOf('garden').filter(t => t.state.board === old.id).map(t => t.state.cave)).toEqual([CAVE.given]);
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
  const s = started('cave'), { adventure, land, you, wait } = s, { old, thing } = plans(s, 'cairns1'), slabs = () => adventure.thingsOf('cairn_slab').filter(t => t.state.place === 'cairns1').length;
  expect([thing.state.up, slabs()]).toEqual([false, 0]);
  const sign = signOf(old); adventure.moveTo(you, sign.x + 1, sign.z); puzzle.ask!(adventure, you, { wake: 'cairns1' });
  expect(slabs()).toBeGreaterThan(2);
  solve(s, 'cairns1');
  expect([thing.state.solved, adventure.recall('teaches:cairns1')]).toEqual([true, undefined]);
  wait(TIMES.stays + TIMES.sinks + TIMES.rises + 900);
  expect([thing.state.cave, slabs(), wayIn(land, you, old)]).toEqual([CAVE.open, 0, true]);
  readIn(s, old); wait(TIMES.whirls + 300);
  expect([adventure.recall('teaches:cairns1'), adventure.bag(you).waking_coal]).toEqual([true, 1]);
}, 60_000);

it('on the first trail everyone has the puzzles and caves for themselves', () => {
  const s = started('forest-path'), { adventure, land, you, wait } = s, bo = s.join('Bo'), { old, thing } = plans(s, 'pen'), of = (p: typeof you) => { const { up, solved, cave: c } = gardenFor(adventure, p, thing); return [up, solved, c]; };
  solve(s, 'pen'); wait(TIMES.stays + TIMES.sinks + TIMES.rises + 900);
  expect([of(you), of(bo), thing.state.cave]).toEqual([[true, true, CAVE.open], [false, false, CAVE.none], CAVE.none]);
  // The walls are there for the one who sees them, and the other walks over the grass.
  const wall = at(old, 0, -2.8);
  expect([stands(land, you)(wall), stands(land, bo)(wall)]).toEqual([false, true]);
  // The next step comes with what the cave gives, and not before.
  expect(adventure.hasLearned(you, 'planter')).toBe(false);
  readIn(s, old); wait(TIMES.whirls + 1500);
  expect([adventure.hasLearned(you, 'planter'), adventure.hasLearned(bo, 'planter'), of(you)[2]]).toEqual([true, false, CAVE.given]);
  // The last one gives what its chest gave.
  solve(s, 'glen', bo); wait(TIMES.stays + TIMES.sinks + TIMES.rises + 900);
  const acorns = adventure.bag(bo).golden_acorn ?? 0;
  readIn(s, plans(s, 'glen').old, bo); wait(TIMES.whirls + 1500);
  expect([adventure.hasLearned(bo, 'builders_wand'), adventure.bag(bo).golden_acorn, adventure.thingsOf('chest').some(c => c.state.recipe === 'builders_wand')]).toEqual([true, acorns + 1, false]);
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
  expect([state(done), state(piles), state(half), state(stones), stones.thing.state.step]).toEqual([[false, true, true, CAVE.given], [false, true, true, CAVE.given], [false, false, false, CAVE.none], [false, false, false, CAVE.none], 1]);
  expect([risen.thing.state.cave, adventure.thingsOf('spirit_cave').length, adventure.thingsOf('cave_stone').length]).toEqual([CAVE.open, 0, 0]);
}, 60_000);

it('the one near the Wartlock has no sign before it is beaten, and its cave gives each person one canoe', () => {
  {
    const { adventure, land, you } = started('wartlock'), garden = adventure.thingsOf('garden').find(t => t.state.board === AFTER.board)!, sign = signOf(gardensOf(land.map, true).find(g => g.id === AFTER.board)!);
    adventure.moveTo(you, sign.x + 1, sign.z);
    puzzle.ask!(adventure, you, { wake: AFTER.board });
    expect([garden.state.waits, garden.state.up, adventure.knows('canoe')]).toEqual([true, false, false]);
  }
  const { adventure, land, you, wait } = started('old-puzzle'), garden = adventure.thingsOf('garden').find(t => t.state.board === AFTER.board)!, plan = gardensOf(land.map, true).find(g => g.id === AFTER.board)!, sign = signOf(plan);
  expect([garden.x, garden.z, garden.state.waits, garden.state.up, adventure.bag(you).canoe, adventure.knows('canoe')]).toEqual([AFTER.x, AFTER.z, false, false, undefined, false]);
  adventure.moveTo(you, sign.x + 1, sign.z);
  puzzle.ask!(adventure, you, { wake: AFTER.board });
  puzzle.ask!(adventure, you, { garden: AFTER.board, fence: [...allFences(plan.board)].find(f => holds(plan.board, f)), done: true });
  expect(garden.state.solved).toBe(true);
  wait(TIMES.stays + TIMES.sinks + TIMES.rises + 900);
  expect([garden.state.cave, adventure.bag(you).canoe]).toEqual([CAVE.open, undefined]);
  const inside = fromCave(plan, 0, 0.9);
  adventure.moveTo(you, inside.x, inside.z);
  cave.ask!(adventure, you, { read: true }); wait(TIMES.whirls + 500);
  cave.ask!(adventure, you, { read: true }); wait(TIMES.whirls + 500);
  expect([adventure.bag(you).canoe, adventure.knows('canoe')]).toEqual([1, true]);
  // Then people are sent to the river with it, where it goes and where they can stand, until they have ridden it.
  const river = towardsRiver(land, plan)!, near = Array.from({ length: 81 }, (_, i) => canoeSpot(land, river.x + (i % 9) - 4, river.z + Math.floor(i / 9) - 4)).find(Boolean)!;
  expect([isForRiver(adventure, you), land.isFree(river.x, river.z)]).toEqual([true, true]);
  adventure.moveTo(you, river.x, river.z);
  canoe.useItem!.canoe!(adventure, you, near);
  const boat = adventure.thingsOf('canoe')[0]!;
  canoe.use!.canoe!(adventure, you, boat);
  expect(isForRiver(adventure, you)).toBe(false);
}, 60_000);
