// Looking at the mouse: which way people look while they walk, stand, dash and punch, and how often others hear of it.
import { describe, expect, it } from 'vitest';
import { Game } from '../src/client/game';
import type { Move } from '../src/rules/land';
import { LANDS } from '../src/rules/lands';
import type { ClientMessage } from '../src/rules/protocol';

const EAST: Move = { dx: 1, dz: 0 };

describe('looking at the mouse', () => {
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
});
