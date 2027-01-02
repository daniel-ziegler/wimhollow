// Storage chests only go in rooms, and the first room that people are guided to can always be built.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { middleOf, piecesOf, placeForRoom, roomOf, roomPlaceOf } from '../src/rules/features/first-room';
import { ownStep } from '../src/rules/features/guide-steps';
import { madeFirst } from '../src/rules/features/levels';
import { beginStage } from '../src/rules/features/stages';
import { INTRO_SPOTS } from '../src/rules/intro-land';
import { Land } from '../src/rules/land';
import { HOME, LANDS, WORLDS } from '../src/rules/lands';
import { seeded, type WorldMap } from '../src/rules/map';
import { lacksForRoom } from '../src/rules/rooms';
import type { ThingKind, ThingState } from '../src/rules/things';
import { CURVE, DIAGONAL, LARGE_CURVE, TURNS } from '../src/rules/wall-forms';
import { World } from '../src/rules/world';

const grass: WorldMap = { size: 30, scenery: [], spawn: { x: 2, z: 2 }, tiles: Array(900).fill('grass') };
type Put = readonly [kind: ThingKind, x: number, z: number, state?: ThingState];
const field = (...puts: Put[]) => { const land = new Land(grass); puts.forEach(([kind, x, z, state = {}], i) => land.putThing({ id: i + 1, kind, x, z, state })); return land; };
const room = piecesOf({ x: 10, z: 10 }).map(({ kind, x, z, turn }): Put => [kind, x, z, { turn }]), mid = { x: 11.5, z: 11.5 };
const but = (kind: ThingKind, nth = 0) => { const at = room.findIndex((p, i) => p[0] === kind && room.slice(0, i).filter(q => q[0] === kind).length === nth); return room.filter((_, i) => i !== at); };

describe('a room', () => {
  it('has a floor, walls all around and a door, and says what is missing', () => {
    expect(lacksForRoom(field(...room), mid)).toBeNull();
    expect(lacksForRoom(field(...room), { x: 14.5, z: 11.5 })).toBe('floor');
    for (let i = 0; i < 9; i++) expect(lacksForRoom(field(...but('floor', i)), mid)).toBe(i === 4 ? 'floor' : 'gap');
    for (let i = 0; i < 11; i++) expect(lacksForRoom(field(...but('wall', i)), mid)).toBe('walls');
    expect(lacksForRoom(field(...but('door')), mid)).toBe('walls');
    expect(lacksForRoom(field(...but('door'), ['wall', 11.5, 13, { turn: 0 }]), mid)).toBe('door');
    expect(lacksForRoom(field(...but('door'), ['door', 11.5, 13, { turn: 0, open: true }]), mid)).toBeNull();
    expect(lacksForRoom(field(...room.map(([kind, x, z, state]): Put => [kind === 'wall' ? 'stone_wall' : kind === 'door' ? 'stone_gate' : kind, x, z, state])), mid)).toBeNull();
    // Double doors, and a floor that goes on outside.
    expect(lacksForRoom(field(...room.filter(p => !(p[1] === 12.5 && p[2] === 13)), ['door', 12.5, 13, { turn: 0 }], ['floor', 11.5, 13.5], ['floor', 13.5, 11.5]), mid)).toBeNull();
    // A floor on open ground, however large.
    expect(lacksForRoom(field(['floor', 11.5, 11.5]), mid)).toBe('walls');
  });
  it('can have slanting and rounded walls, and turned floors', () => {
    // The corner at 10, 10 cut off by a diagonal, or by a curve that bends either way, with a floor only beside it.
    const open = room.filter(([kind, x, z]) => !(kind === 'floor' && x === 10.5 && z === 10.5) && !(x === 10.5 && z === 10) && !(x === 10 && z === 10.5));
    for (const [form, ways] of [[DIAGONAL, 1], [CURVE, 2]] as const) {
      const closes = Array.from({ length: TURNS[form] }, (_, i) => i).filter(turn => lacksForRoom(field(...open, ['wall', 10.5, 10.5, { turn, form }]), mid) === null);
      expect([form, closes.length]).toEqual([form, ways]);
    }
    // A round room of four large curves, one of them with a door beside it, and a square one that is turned by 45 degrees.
    const round = [[11, 11, 2], [13, 11, 1], [13, 13, 0], [11, 13, 3]].map(([x, z, turn]): Put => ['wall', x!, z!, { turn: turn!, form: LARGE_CURVE }]), floors = [11.5, 12.5].flatMap(x => [11.5, 12.5].map((z): Put => ['floor', x, z]));
    expect(lacksForRoom(field(...round, ...floors), { x: 11.5, z: 11.5 })).toBe('door');
    const slanted: Put[] = [['floor', 12, 12, { form: DIAGONAL }], ['wall', 11.5, 11.5, { form: DIAGONAL, turn: 0 }], ['wall', 12.5, 12.5, { form: DIAGONAL, turn: 0 }], ['wall', 12.5, 11.5, { form: DIAGONAL, turn: 1 }]];
    expect(lacksForRoom(field(...slanted), { x: 12, z: 12 })).toBe('walls');
    expect(lacksForRoom(field(...slanted, ['door', 11.5, 12.5, { form: DIAGONAL, turn: 1 }]), { x: 12, z: 12 })).toBeNull();
  });
  it('is found on the land that people play on, beside the first camp, more than once', () => {
    for (const name of new Set([WORLDS[HOME], WORLDS.wide, WORLDS.intro])) {
      const land = new World(LANDS[name]()).land, camp = { x: INTRO_SPOTS.camp[0], z: INTRO_SPOTS.camp[1] }, taken: { x: number; z: number }[] = [];
      for (let i = 0; i < 4; i++) { const at = placeForRoom(land, camp, taken); expect([name, i, at]).toEqual([name, i, expect.anything()]); taken.push(at!); }
    }
  }, 60_000);
});

it('leads through the first room, and puts a chest only in there', () => {
  let now = 1e12;
  const skip = () => {}, said: string[] = [], world = new World(LANDS[WORLDS[HOME]]());
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: m => said.push(JSON.stringify(m)),
  }, false, true, true);
  const you = world.join('You', 0), wait = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } };
  beginStage(adventure, you, 'first-room', wait); adventure.joined(you); wait(4000);
  const place = roomPlaceOf(adventure, you)!, { x, z } = middleOf(place), chests = () => [...adventure.thingsOf('storage_chest')].length;
  expect(Math.hypot(x - INTRO_SPOTS.camp[0], z - INTRO_SPOTS.camp[1])).toBeLessThan(12);
  expect([ownStep(adventure, you), place]).toEqual(['build', expect.anything()]);
  adventure.give(you, { storage_chest: 1 }); madeFirst(adventure, you, 'storage_chest');
  adventure.moveTo(you, x, z + 3); adventure.receive(you, { t: 'useItem', item: 'storage_chest', x, z: z + 2.6 });
  expect(chests()).toBe(0); expect(said.some(m => m.includes('Chests can only go in rooms'))).toBe(true);
  for (const p of piecesOf(place)) { expect(roomOf(adventure, you)).toBeNull(); adventure.receive(you, { t: 'ask', feature: 'building', ask: { build: p.kind, x: p.x, z: p.z } }); }
  expect(roomOf(adventure, you)).not.toBeNull();
  wait(600); expect(ownStep(adventure, you)).toBe('chest');
  adventure.moveTo(you, x, z + 0.95); adventure.receive(you, { t: 'useItem', item: 'storage_chest', x, z });
  wait(600); expect(chests()).toBe(1); expect(ownStep(adventure, you)).toBe('garden3');
}, 60_000);

it('gives nobody a room that a friend built, and lets everyone build one of their own', () => {
  let now = 1e12;
  const skip = () => {}, said: string[] = [], world = new World(LANDS[WORLDS[HOME]]());
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: m => said.push(JSON.stringify(m)),
  }, false, true, true);
  const wait = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } };
  const ada = world.join('Ada', 0), ben = world.join('Ben', 0);
  for (const p of [ada, ben]) { beginStage(adventure, p, 'first-room', wait); adventure.joined(p); adventure.give(p, { branch: 60 }); }
  wait(4000);
  const build = (who: typeof ada, pieces: ReturnType<typeof piecesOf>) => { for (const p of pieces) { adventure.moveTo(who, p.x, p.z + 1); adventure.receive(who, { t: 'ask', feature: 'building', ask: { build: p.kind, x: p.x, z: p.z, turn: p.turn } }); } };
  const steps = () => [ownStep(adventure, ada), ownStep(adventure, ben)], first = roomPlaceOf(adventure, ben)!, all = piecesOf(first);
  expect(steps()).toEqual(['build', 'build']);
  // Ada builds right in Ben's outline, and Ben puts up the last piece and stands in there.
  build(ada, all.slice(0, -1)); build(ben, all.slice(-1));
  adventure.moveTo(ben, middleOf(first).x, middleOf(first).z); wait(4000);
  expect(steps()).toEqual(['chest', 'build']);
  expect([roomOf(adventure, ada), roomOf(adventure, ben), adventure.hasLearned(ben, 'storage_chest')]).toEqual([expect.anything(), null, false]);
  expect(said.some(m => m.includes('Build one of your own'))).toBe(true);
  // A chest from Ada in her room doesn't help him either.
  adventure.give(ben, { storage_chest: 1 }); const { x, z } = middleOf(first);
  adventure.receive(ben, { t: 'useItem', item: 'storage_chest', x: x + 1, z }); wait(600);
  expect([[...adventure.thingsOf('storage_chest')].length, steps()[1]]).toEqual([1, 'build']);
  // He gets another outline, and it is his room with a few pieces from Ada, also when she puts up the last.
  const next = roomPlaceOf(adventure, ben)!, more = piecesOf(next);
  expect(next).not.toEqual(first);
  build(ben, more.slice(0, 12)); adventure.moveTo(ben, next.x - 3, next.z - 3); build(ada, more.slice(12)); wait(600);
  expect([steps()[1], adventure.hasLearned(ben, 'storage_chest')]).toEqual(['chest', true]);
}, 60_000);
