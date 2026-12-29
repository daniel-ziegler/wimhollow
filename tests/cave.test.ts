// The cave that a puzzle opens keeps the puzzle's recipe until somebody reads it there, comes up on nobody, lets people in and out, and nothing comes back afterwards.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { AT, caveOf, fromCave, isInside, OPENED_BY, signOf, TIMES } from '../src/rules/cave';
import { cave } from '../src/rules/features/cave';
import { puzzle } from '../src/rules/features/puzzle';
import { allFences, fenceText, holds } from '../src/rules/features/puzzle-board';
import { gardensOf } from '../src/rules/features/puzzle-places';
import { beginStage } from '../src/rules/features/stages';
import { LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import { World } from '../src/rules/world';

it('comes up where its solved puzzle sank, and teaches once, inside', () => {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS.divided]()), { land } = world;
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
  }, false, true, true);
  const you = world.join('You', 0), wait = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } };
  beginStage(adventure, you, 'cave', wait);
  adventure.joined(you);
  const thing = () => caveOf(adventure.thingsOf('spirit_cave')), garden = adventure.thingsOf('garden').find(t => t.state.board === OPENED_BY.board)!, plan = gardensOf(land.map, true).find(g => g.id === OPENED_BY.board)!, { board } = plan;
  const taught = () => adventure.recall(`teaches:${OPENED_BY.place}`) === true, solve = () => puzzle.ask!(adventure, you, { garden: OPENED_BY.board, fence: [...allFences(board)].find(f => holds(board, f)), done: true });
  /** Every tenth of a tile from outside to the machine, down the middle of the doorway. */
  const wayIn = () => Array.from({ length: 27 }, (_, i) => fromCave(0, 3.6 - i / 10)).every(({ x, z }) => land.isFree(x, z));
  // Nobody can walk out through the walls either.
  const reached = () => { const seen = new Set<string>(), next = [[0, 1]]; for (let at = next.pop(); at; at = next.pop()) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const x = at[0]! + dx, z = at[1]! + dz, spot = fromCave(x / 10, z / 10 + 0.4); if (Math.abs(x) > 50 || Math.abs(z) > 50 || seen.has(`${x} ${z}`) || !land.isFree(spot.x, spot.z)) continue; seen.add(`${x} ${z}`); next.push([x, z]); } return seen; };
  expect([AT.x, AT.z]).toEqual([plan.x, plan.z]);

  // It sleeps until somebody at its sign wakes it, and can't be solved before.
  adventure.change(garden, { up: false, fence: fenceText([board.start]) });
  adventure.moveTo(you, garden.x + 2, garden.z - 2); solve();
  puzzle.ask!(adventure, you, { wake: OPENED_BY.board });
  expect([garden.state.up, garden.state.solved]).toEqual([false, false]);
  const sign = signOf(plan);
  adventure.moveTo(you, sign.x + 1, sign.z);
  expect(land.isFree(you.x, you.z)).toBe(true);
  puzzle.ask!(adventure, you, { wake: OPENED_BY.board });
  expect(garden.state.up).toBe(true);

  // Once everyone has left it goes back to sleep, and it does not while somebody is at its sign.
  wait(TIMES.leaves + 300);
  expect(garden.state.up).toBe(true);
  adventure.moveTo(you, sign.x + 9, sign.z + 9); wait(TIMES.leaves + 300);
  expect(garden.state.up).toBe(false);
  adventure.moveTo(you, sign.x + 1, sign.z);
  puzzle.ask!(adventure, you, { wake: OPENED_BY.board });
  expect(garden.state.up).toBe(true);

  // Solved, it sinks, and the cave comes up there. Whoever stands there is put beside it.
  adventure.moveTo(you, garden.x, garden.z); solve();
  wait(200);
  expect([garden.state.solved, garden.state.gone, thing(), taught()]).toEqual([true, false, null, false]);
  wait(TIMES.stays + TIMES.sinks + 400);
  expect([garden.state.gone, thing()?.state.open, isInside(you), land.isFree(you.x, you.z), wayIn()]).toEqual([true, false, false, true, false]);
  expect(reached().size).toBeGreaterThan(100);
  expect([...reached()].some(k => Math.abs(Number(k.split(' ')[0])) > 40)).toBe(false);
  wait(TIMES.rises + 200);
  expect([thing()?.state.open, wayIn()]).toEqual([true, true]);
  // From out here nobody learns it.
  cave.ask!(adventure, you, { read: true });
  expect(thing()?.state.read).toBe(false);

  const inside = fromCave(0, 0.9);
  adventure.moveTo(you, inside.x, inside.z);
  cave.ask!(adventure, you, { read: true });
  // The crystal whirls first.
  expect([thing()?.state.read, taught()]).toEqual([true, false]);
  wait(TIMES.whirls + 200);
  expect(taught()).toBe(true);
  // A world that starts again lays no new garden there, and no second cave.
  puzzle.open!(adventure); wait(12_000);
  expect(adventure.thingsOf('garden').filter(t => t.state.board === OPENED_BY.board).map(t => t.state.gone)).toEqual([true]);
  expect(adventure.thingsOf('spirit_cave')).toHaveLength(1);
}, 60_000);
