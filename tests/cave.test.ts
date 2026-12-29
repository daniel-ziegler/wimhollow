// The cave that a puzzle opens keeps the puzzle's recipe until somebody reads it there, people get in and out, and nothing comes back afterwards.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { caveOf, fromCave, isInside, OPENED_BY } from '../src/rules/cave';
import { cave } from '../src/rules/features/cave';
import { puzzle } from '../src/rules/features/puzzle';
import { allFences, holds } from '../src/rules/features/puzzle-board';
import { gardensOf } from '../src/rules/features/puzzle-places';
import { beginStage } from '../src/rules/features/stages';
import { LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import { World } from '../src/rules/world';

it('teaches once, inside, and then the puzzle is gone', () => {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS.divided]()), { land } = world;
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
  }, false, true, true);
  const you = world.join('You', 0), wait = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } };
  beginStage(adventure, you, 'cave', wait);
  adventure.joined(you);
  const thing = () => caveOf(adventure.thingsOf('spirit_cave'))!, garden = adventure.thingsOf('garden').find(t => t.state.board === OPENED_BY.board)!, { board } = gardensOf(land.map, true).find(g => g.id === OPENED_BY.board)!;
  const taught = () => adventure.recall(`teaches:${OPENED_BY.place}`) === true;
  /** Every tenth of a tile from outside to the machine, down the middle of the doorway. */
  const wayIn = () => Array.from({ length: 27 }, (_, i) => fromCave(0, 3.6 - i / 10)).every(({ x, z }) => land.isFree(x, z));
  // Nobody can walk out through the walls either.
  const reached = () => { const seen = new Set<string>(), next = [[0, 1]]; for (let at = next.pop(); at; at = next.pop()) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const x = at[0]! + dx, z = at[1]! + dz, spot = fromCave(x / 10, z / 10 + 0.4); if (Math.abs(x) > 50 || Math.abs(z) > 50 || seen.has(`${x} ${z}`) || !land.isFree(spot.x, spot.z)) continue; seen.add(`${x} ${z}`); next.push([x, z]); } return seen; };
  expect(wayIn()).toBe(false);
  expect(reached().size).toBeGreaterThan(100);
  expect([...reached()].some(k => Math.abs(Number(k.split(' ')[0])) > 40)).toBe(false);

  adventure.moveTo(you, garden.x, garden.z + 3);
  puzzle.ask!(adventure, you, { garden: OPENED_BY.board, fence: [...allFences(board)].find(f => holds(board, f)), done: true });
  wait(200);
  expect([garden.state.solved, thing().state.open, taught(), wayIn()]).toEqual([true, true, false, true]);
  // From out here nobody learns it.
  cave.ask!(adventure, you, { read: true });
  expect(thing().state.read).toBe(false);

  const inside = fromCave(0, 0.9);
  adventure.moveTo(you, inside.x, inside.z);
  expect(isInside(you)).toBe(true);
  cave.ask!(adventure, you, { read: true });
  expect(taught()).toBe(true);
  wait(2000);
  expect(garden.state.gone).toBe(false);
  const out = fromCave(0, 3.6);
  adventure.moveTo(you, out.x, out.z);
  wait(1500);
  expect(garden.state.gone).toBe(true);
  // A world that starts again lays no new garden there.
  puzzle.open!(adventure); cave.open!(adventure);
  expect(adventure.thingsOf('garden').filter(t => t.state.board === OPENED_BY.board).map(t => t.state.gone)).toEqual([true]);
}, 60_000);
