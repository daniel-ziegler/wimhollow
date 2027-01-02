// Nobody gets in or out of a puzzle's cave anywhere but through its door, however they move. Each is tried along the whole wall of every cave of the land.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { CAVE, fromCave, goesThroughWall, INSIDE, isInside, isInWall, MOUTH, type Old } from '../src/rules/cave';
import { DASH } from '../src/rules/config';
import { oldPuzzles, thingOfOld } from '../src/rules/features/cave-doors';
import { changePuzzle, puzzleFor } from '../src/rules/features/own-puzzles';
import { giveSteed, steed } from '../src/rules/features/steed';
import { isRider } from '../src/rules/features/riding';
import type { Body, Move } from '../src/rules/land';
import { LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import { World } from '../src/rules/world';

const WAYS = 48, turn = (i: number) => i / WAYS * Math.PI * 2;
it('the door of every cave is the only way in and out', () => {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS.divided]()), { land } = world;
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
  }, false, true, true);
  const you = world.join('You', 0), wait = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } };
  adventure.joined(you); wait(100);
  const all = oldPuzzles(adventure);
  expect(all.length).toBeGreaterThan(10);
  const put = (old: Old, cave: number) => changePuzzle(adventure, you, thingOfOld(adventure, old)!, { up: true, solved: true, gone: true, cave });
  for (const old of all) put(old, CAVE.open);
  wait(100);

  const got = new Map<string, Set<string>>(), fails = (how: string, old: Old) => (got.get(how) ?? got.set(how, new Set()).get(how)!).add(old.id);
  /** Everything that a person's browser can send, and what pushes them: a dash goes up to three times as far, and boots and songs make a run four times as fast. */
  const moves: { [how: string]: { quick?: number; leaps?: number; steps(dx: number, dz: number): Move[] } } = {
    walks: { steps: (dx, dz) => Array<Move>(25).fill({ dx, dz }) },
    runs: { quick: 4, steps: (dx, dz) => Array<Move>(12).fill({ dx, dz }) },
    dashes: { leaps: 3, steps: (dx, dz) => DASH.steps.map((_, i) => ({ dx, dz, dash: i + 1 })) },
    pulled: { steps: (dx, dz) => Array<Move>(3).fill({ dx, dz, pull: [dx * 3.3, dz * 3.3] }) },
    through: { steps: (dx, dz) => [...Array<Move>(3).fill({ dx, dz, pull: [dx * 3.3, dz * 3.3], through: true }), ...Array<Move>(5).fill({ dx, dz })] },
  };
  for (const old of all) for (const [how, { quick, leaps, steps }] of Object.entries(moves)) for (let i = 0; i < WAYS; i++) for (const inside of [true, false]) {
    const a = turn(i), s = Math.sin(a), c = Math.cos(a), from = inside ? fromCave(old, s * 1.3, INSIDE.z + c * 1.1) : fromCave(old, s * 4.1, c * 3.9), body: Body = { ...from, facing: 0 };
    if (!land.isFree(from.x, from.z)) continue;
    land.cavesOf.set(body, land.cavesOf.get(you)!); if (leaps) land.leaps.set(body, leaps);
    // Outward along the same line, or right at the middle.
    const aim = inside ? fromCave(old, s * 9, c * 9) : old, far = Math.hypot(aim.x - from.x, aim.z - from.z);
    for (const move of steps((aim.x - from.x) / far, (aim.z - from.z) / far)) {
      const was = { x: body.x, z: body.z }; land.stride(body, move, quick);
      if (goesThroughWall(old, was, body) || isInWall(old, false, body)) { fails(how, old); break; }
    }
    land.cavesOf.delete(body); land.leaps.delete(body);
  }

  // The Spirit Mount, which the browser moves by itself: every place past the wall that it asks for is refused.
  giveSteed(adventure, you);
  for (const old of all) for (let i = 0; i < WAYS; i += 4) {
    const a = turn(i), s = Math.sin(a), c = Math.cos(a), at = fromCave(old, s * 1.3, INSIDE.z + c * 1.1);
    if (c > 0.8) continue;
    adventure.carry(you, at.x, at.z, 0); wait(50);
    steed.ask!(adventure, you, { ...at, way: 0 });
    for (let out = 1.5; out < 5.5 && isRider(you); out += 0.5) { now += 100; const to = fromCave(old, s * out, INSIDE.z + c * out); steed.ask!(adventure, you, { ...to, way: 0 }); world.step(50); adventure.step(); }
    wait(700);
    if (!isInside(old, you)) fails('rides', old);
    steed.ask!(adventure, you, { x: you.x, z: you.z, off: true }); wait(50);
  }
  expect([...got].map(([how, where]) => `${how}: ${where.size} of ${all.length}`)).toEqual([]);

  // Whoever is in a wall or past it all the same stands in front of the door again, with the cave as it was, and can walk in there and out again.
  const [old] = all as [Old], thing = thingOfOld(adventure, old)!, inFront = () => { const door = fromCave(old, 0, MOUTH.z + 1.8); return Math.hypot(you.x - door.x, you.z - door.z) < 1; };
  const carried = (x: number, z: number) => { const to = fromCave(old, x, z); adventure.carry(you, to.x, to.z, 0); wait(50); };
  for (const [x, z] of [[-3.1, -0.4], [3.1, -0.4], [0, -2.6]] as const) { carried(1.4, -0.6); carried(x, z); expect(inFront()).toBe(true); }
  for (const [x, z] of [[-4, -0.4], [4, 0], [0, -3.8]] as const) { carried(1.4, -0.6); carried(x, z); expect(inFront()).toBe(true); }
  expect(puzzleFor(adventure, you, thing).cave).toBe(CAVE.open);
  const walk = (to: number) => { for (let n = 0; n < 40; n++) { const aim = fromCave(old, 0, to), far = Math.hypot(aim.x - you.x, aim.z - you.z); if (far < 0.15) break; world.receive(you, you.received + 1, [{ dx: (aim.x - you.x) / far, dz: (aim.z - you.z) / far }]); wait(50); } };
  walk(1); expect(isInside(old, you)).toBe(true);
  // They close the game in there and come back.
  const back = world.join('Back', 1, { x: you.x, z: you.z, facing: 0 }); expect(isInside(old, back)).toBe(true); world.leave(back.id);
  walk(3.6); expect([isInside(old, you), inFront()]).toEqual([false, true]);
  // A door that shuts never keeps anyone in.
  carried(1.4, -0.6); put(old, CAVE.goes); wait(100); expect(isInside(old, you)).toBe(false);
}, 120_000);
