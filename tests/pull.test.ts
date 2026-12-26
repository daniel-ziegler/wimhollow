// The pull that comes with an attack: a little toward the enemy you aim at, and never without one.
import { describe, expect, it } from 'vitest';
import { fightOf } from '../src/client/fight';
import { Game } from '../src/client/game';
import { PULL, STEP_MS } from '../src/rules/config';
import { WEAPONS } from '../src/rules/features/combat';
import { Land, type Move } from '../src/rules/land';
import type { WorldMap } from '../src/rules/map';
import { parseClientMessage, type ClientMessage } from '../src/rules/protocol';
import { World } from '../src/rules/world';

const SIZE = 40, MID = 20.5;
const meadow = (water = false): WorldMap => ({ size: SIZE, scenery: [], spawn: { x: MID, z: MID }, tiles: Array.from({ length: SIZE * SIZE }, () => (water ? 'water' : 'grass')) });

/** Someone in their browser, with the boss's ground as the enemy, and what a server makes of their steps. */
function browser() {
  const sent: ClientMessage[] = [], game = new Game('forest-1', m => { sent.push(m); return true; }), at = game.land.map.spawn;
  game.receive({ t: 'welcome', you: 1, tick: 0, players: [{ id: 1, name: 'Ada', look: 0, ...at, facing: 0 }], objects: [], wild: { land: 'forest-1', felled: [], cleared: [] } }, 0);
  const fight = fightOf(game), start = { ...game.position };
  let now = 1000;
  const run = (ms: number, move: Move | null = null) => { for (let t = 0; t < ms; t += 16) { now += 16; game.advance(now, 16, () => move); } };
  run(100);
  const punch = (dir: number) => { fight.want(now); return fight.punch(now, { x: game.position.x + Math.sin(dir) * 3, z: game.position.z + Math.cos(dir) * 3 }); };
  return { sent, game, fight, start, run, punch, moved: () => Math.hypot(game.position.x - start.x, game.position.z - start.z) };
}

describe('the pull of an attack', () => {
  it('leaves you where you are with no enemy near your aim', () => {
    const b = browser();
    expect(b.punch(0)).not.toHaveProperty('pull'); b.run(600);
    expect(b.moved()).toBe(0);
    b.fight.boss = { name: 'wartlock', resting: false, x: b.start.x, z: b.start.z + 2, radius: 0.5 };
    expect(b.punch(Math.PI)).not.toHaveProperty('pull'); b.run(600);
    expect(b.moved()).toBe(0);
  });
  it('is minimal with fists, never goes into the enemy, and leaves alone who walks away', () => {
    const b = browser(), { pull } = WEAPONS.fists.moves[0];
    b.fight.boss = { name: 'wartlock', resting: false, x: b.start.x, z: b.start.z + 2, radius: 0.5 };
    expect(b.punch(0)).toHaveProperty('pull'); b.run(300);
    expect(b.moved()).toBeCloseTo(pull, 2);
    const close = browser();
    close.fight.boss = { name: 'wartlock', resting: false, x: close.start.x, z: close.start.z + 1.1, radius: 0.5 };
    close.punch(0); close.run(300);
    expect(close.moved()).toBeLessThan(0.06);
    const away = browser();
    away.fight.boss = { name: 'wartlock', resting: false, x: away.start.x, z: away.start.z + 2, radius: 0.5 };
    away.run(100, { dx: 0, dz: -1 });
    expect(away.punch(0)).not.toHaveProperty('pull');
  });
  it('ends in the same place on the server, and goes a little further with the sword', () => {
    for (const { fists, thorn_sword } of [WEAPONS]) fists.moves.forEach((m, i) => {
      expect(thorn_sword.moves[i]!.pull).toBeGreaterThan(m.pull);
      // Even the smash is a small step, and nothing like a dash.
      expect(thorn_sword.moves[i]!.pull).toBeLessThanOrEqual(0.25);
    });
    const b = browser(), world = new World(b.game.land.map), ada = world.join('Ada', 0, { ...b.start, facing: 0 });
    b.fight.boss = { name: 'wartlock', resting: false, x: b.start.x + 1.4, z: b.start.z + 1.4, radius: 0.5 };
    b.punch(Math.PI / 4); b.run(500);
    for (const m of b.sent) if (m.t === 'walk') { const read = parseClientMessage(JSON.stringify(m)); if (read?.t === 'walk') world.receive(ada, read.seq, read.moves); }
    for (let i = 0; i < 12; i++) world.step(STEP_MS);
    expect(ada.x).not.toBe(b.start.x);
    expect([ada.x, ada.z]).toEqual([b.game.position.x, b.game.position.z]);
  });
  it('is stopped by what is solid, and turns nobody', () => {
    const map = meadow(), free = new Land(map), body = { x: MID, z: MID, facing: 1 };
    free.walk(body, { dx: 0, dz: 0, pull: [0, 1] });
    expect(body.z).toBeCloseTo(MID + 1); expect(body.facing).toBe(1);
    const edge = { x: MID, z: SIZE - 1, facing: 1 };
    for (let i = 0; i < 5; i++) free.walk(edge, { dx: 0, dz: 0, pull: [0, 1] });
    expect(edge.z).toBeLessThan(SIZE);
  });
  it('has a limit on the server, in one step and over time', () => {
    const read = (pull: unknown) => parseClientMessage(JSON.stringify({ t: 'walk', seq: 1, moves: [{ dx: 0, dz: 0, pull }] }));
    expect(read([0.1, 0.2])).toEqual({ t: 'walk', seq: 1, moves: [{ dx: 0, dz: 0, pull: [0.1, 0.2] }] });
    for (const pull of [[PULL.step, 1], [1], 'far', [null, 0], [0, 0, 0]]) expect(read(pull)).toBeNull();
    const world = new World(meadow()), ada = world.join('Ada', 0), steps = 40;
    for (let i = 1; i <= steps; i++) { world.receive(ada, i, [{ dx: 0, dz: 0, pull: [0, 1] }]); world.step(STEP_MS); }
    expect(ada.z - MID).toBeLessThanOrEqual(PULL.most + PULL.back * steps * STEP_MS / 1000);
  });
});
