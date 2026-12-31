// The Simmering Pot (rules/features/simmer.ts): a blow comes to exactly a quarter more, however often somebody hits, and in a run browser and server take the very same steps.
import { expect, it } from 'vitest';
import { Dash } from '../src/client/dash';
import { Game } from '../src/client/game';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { DASH, STEP_MS, WALK_SPEED } from '../src/rules/config';
import { spawnFoe, SWUNG } from '../src/rules/features/combat';
import { prepareBetween } from '../src/rules/features/between-try';
import { sewnBoard, type SewnId } from '../src/rules/features/feel-try';
import { lay, liftPockets } from '../src/rules/features/patchwork';
import { LANDS } from '../src/rules/lands';
import type { Move } from '../src/rules/land';
import { parseClientMessage, type ClientMessage } from '../src/rules/protocol';
import { World } from '../src/rules/world';

/** Someone on flat ground with one of the ready boards. */
function start(board: SewnId) {
  const valley = LANDS['valley-1'](), land = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] }, clock = { now: 1e12 };
  const world = new World(land), adventure = new Adventure(world, NEW_ADVENTURE, { now: () => clock.now, random: () => 0.5, cleared() {}, keep: { thing() {}, thingGone() {}, bag() {}, recipe() {}, note() {} }, tell() {} }, true, true);
  const you = world.join('Ada', 0, { x: 87.5, z: 93.5, facing: 0 });
  prepareBetween(adventure, you); adventure.joined(you); liftPockets(adventure, you, 14); lay(adventure, you, sewnBoard(board));
  const step = (each = () => {}) => { clock.now += STEP_MS; each(); world.step(STEP_MS); adventure.step(); };
  step();
  return { world, adventure, you, clock, step, land };
}

it('deals a quarter more than the same blows at once, and not a bit of it before its time', () => {
  const lost = (board: SewnId) => {
    const { adventure, you, clock, step } = start(board), foe = spawnFoe(adventure, 'cub', you.x, you.z + 1)!, came: number[] = []; let blows = 0;
    SWUNG.push((of) => { if (of === adventure) blows++; });
    for (let t = 0; t < 7000; t += STEP_MS) {
      step(() => { Object.assign(foe, { hp: 1e6, state: 'hurt', x: you.x, z: you.z + 1 }); if (t < 4000) adventure.receive(you, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: clock.now } }); });
      came.push(1e6 - foe.hp);
    }
    return { sum: came.reduce((a, b) => a + b, 0), blows, last: came.findLastIndex(n => n > 0) * STEP_MS };
  };
  const plain = lost('pot_none'), slow = lost('pot_sword');
  expect(plain.blows).toBeGreaterThan(4); expect(slow.blows).toBe(plain.blows);
  expect(slow.sum / plain.sum).toBeCloseTo(1.25, 1);
  expect(slow.last - plain.last).toBeGreaterThan(1400); expect(slow.last - plain.last).toBeLessThanOrEqual(2100);
});

it('runs a quarter of a dash further than somebody who dashes, in the same place in the browser and on the server', () => {
  const { world, you, step } = start('pot_boots'), from = { x: you.x, z: you.z }, east: Move = { dx: 1, dz: 0 };
  expect(you.boots?.runs).toBe(0.25);
  const sent: ClientMessage[] = [], game = new Game('valley-1', m => { sent.push(m); return true; });
  game.receive({ t: 'welcome', you: 1, tick: 0, players: [{ id: 1, name: 'Ada', look: 0, ...from, facing: 0 }], objects: [], wild: { land: 'valley-1', felled: [], cleared: [] } }, 0);
  // The same flat ground on both sides.
  Object.assign(game.land, { runs: new Map([[game.position, 0.25]]) }); game.land.walk = world.land.walk.bind(world.land); game.land.keepOut = () => false;
  const dash = new Dash({ worn: { ...game.worn, boots: 'leather_boots' } }); dash.given = you.boots;
  let now = 1000, read = 0;
  const go = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) {
    now += STEP_MS; dash.frame(STEP_MS);
    game.advance(now, STEP_MS, () => { dash.start(now, east, 0); return dash.running(now, east); }); game.hurry();
    for (const m of sent.slice(read)) if (m.t === 'walk') { const r = parseClientMessage(JSON.stringify(m)); if (r?.t === 'walk') world.receive(you, r.seq, r.moves); }
    read = sent.length; step();
  } };
  dash.want(now); go(2000);
  const far = DASH.steps.reduce((a, b) => a + b, 0), dashed = far + WALK_SPEED * (2 - DASH.steps.length * STEP_MS / 1000), ran = game.position.x - from.x, extra = far - WALK_SPEED * DASH.steps.length * STEP_MS / 1000;
  expect((ran - dashed) / extra).toBeGreaterThan(0.2); expect((ran - dashed) / far).toBeLessThan(0.3);
  expect(you.run.count).toBe(1); expect(you.dashes).toBe(0);
  // Again and again, for as long as the boots allow it.
  for (let i = 0; i < 6; i++) { dash.want(now); go(1300); }
  go(3000); for (let i = 0; i < 20; i++) step();
  expect(you.run.count).toBeGreaterThan(2);
  expect([you.x, you.z]).toEqual([game.position.x, game.position.z]);
});
