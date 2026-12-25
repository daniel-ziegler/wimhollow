// Looking at the mouse: which way people look while they walk, stand, dash and punch, and how often others hear of it.
import { describe, expect, it } from 'vitest';
import { Game } from '../src/client/game';
import { DASH, STEP_MS } from '../src/rules/config';
import { ITEMS } from '../src/rules/items';
import type { Move } from '../src/rules/land';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { parseClientMessage, type ClientMessage } from '../src/rules/protocol';
import { World } from '../src/rules/world';

const SIZE = 40, MID = 20.5, EAST: Move = { dx: 1, dz: 0 }, WEST = -Math.PI / 2;
const meadow = (): WorldMap => ({ size: SIZE, scenery: [], spawn: { x: MID, z: MID }, tiles: Array.from({ length: SIZE * SIZE }, () => 'grass') });

describe('looking at the mouse', () => {
  it('turns people on the server, whichever way they walk, and everyone hears of it', () => {
    const world = new World(meadow()), ada = world.join('Ada', 0);
    world.receive(ada, 1, [EAST], WEST); world.step(STEP_MS);
    expect([ada.x > MID, ada.facing]).toEqual([true, WEST]);
    expect(world.step(STEP_MS)).toEqual([]);
    const { x } = ada;
    world.look(ada, 0.5);
    expect(world.step(STEP_MS)).toEqual([ada]);
    expect([ada.x, ada.facing]).toEqual([x, 0.5]);
  });
  it('looks where it goes in a dash, and without a mouse', () => {
    const world = new World(meadow()), ada = world.join('Ada', 0), { length } = DASH.steps;
    ada.boots = ITEMS.leather_boots.dash;
    world.receive(ada, length, DASH.steps.map((_, i) => ({ ...EAST, dash: i + 1 })), WEST);
    for (let i = 0; i < length; i++) world.step(STEP_MS);
    expect(ada.facing).toBeCloseTo(Math.PI / 2);
    world.receive(ada, length + 1, [EAST], WEST); world.step(STEP_MS);
    expect(ada.facing).toBe(WEST);
    world.receive(ada, length + 2, [EAST]); world.step(STEP_MS);
    expect(ada.facing).toBeCloseTo(Math.PI / 2);
  });
  it('lets through only real angles', () => {
    const read = (m: object) => parseClientMessage(JSON.stringify(m));
    expect(read({ t: 'walk', seq: 1, moves: [EAST], face: 1.5 })).toEqual({ t: 'walk', seq: 1, moves: [EAST], face: 1.5 });
    expect(read({ t: 'face', face: -3 })).toEqual({ t: 'face', face: -3 });
    for (const face of [99, 'east', null]) { expect(read({ t: 'face', face })).toBeNull(); expect(read({ t: 'walk', seq: 1, moves: [EAST], face })).toBeNull(); }
    expect(read({ t: 'face' })).toBeNull();
  });
  it('sends few messages: none of its own while walking, and at most four a second on the spot', () => {
    const sent: ClientMessage[] = [], game = new Game('forest-1', m => { sent.push(m); return true; }), { spawn } = LANDS['forest-1']();
    game.receive({ t: 'welcome', you: 1, tick: 0, players: [{ id: 1, name: 'Ada', look: 0, ...spawn, facing: 0 }], objects: [], wild: { land: 'forest-1', felled: [], cleared: [] } }, 0);
    let now = 1000;
    const run = (ms: number, move: Move | null, turning: number) => { sent.length = 0; for (let t = 0; t < ms; t += 16) { now += 16; game.face = (game.face ?? 0) + turning; game.advance(now, 16, () => move); } };
    run(1000, null, 0.05);
    expect(sent.length).toBeGreaterThan(2); expect(sent.length).toBeLessThanOrEqual(4);
    run(1000, null, 0); expect(sent.length).toBeLessThanOrEqual(1);
    run(1000, null, 0); expect(sent).toEqual([]);
    run(1000, EAST, 0.05);
    expect(sent.every(m => m.t === 'walk' && typeof m.face === 'number')).toBe(true);
    expect(sent.length).toBeLessThanOrEqual(11);
  });
  it('turns softly between the mouse and the way you walk', () => {
    const game = new Game('forest-1', () => true), { spawn } = LANDS['forest-1']();
    game.receive({ t: 'welcome', you: 1, tick: 0, players: [{ id: 1, name: 'Ada', look: 0, ...spawn, facing: 0 }], objects: [], wild: { land: 'forest-1', felled: [], cleared: [] } }, 0);
    let now = 1000, most = 0;
    const run = (ms: number) => { for (let t = 0; t < ms; t += 16) { const was = game.me!.shown.facing; now += 16; game.advance(now, 16, () => EAST); most = Math.max(most, Math.abs(game.me!.shown.facing - was)); } };
    game.face = 0; run(1500); most = 0;
    game.face = null; run(1200);
    expect(game.me!.shown.facing).toBeCloseTo(Math.PI / 2, 1); expect(most).toBeLessThan(0.13);
    most = 0; game.face = 0; run(1200);
    expect(game.me!.shown.facing).toBeCloseTo(0, 1); expect(most).toBeLessThan(0.13);
  });
});
