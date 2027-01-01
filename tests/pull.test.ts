// The pull that comes with an attack: the swing takes you along, never before it, and not into an enemy.
import { describe, expect, it } from 'vitest';
import { fightOf } from '../src/client/fight';
import { Game } from '../src/client/game';
import { PULL, STEP_MS } from '../src/rules/config';
import { isWeapon, WEAPONS } from '../src/rules/features/combat';
import { PULL_SHAPES, pullShape } from '../src/rules/features/swing-pull';
import { isItemId } from '../src/rules/items';
import type { Move } from '../src/rules/land';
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
  const punch = (dir: number, held = false) => { fight.want(now, held); return fight.punch(now, { x: game.position.x + Math.sin(dir) * 3, z: game.position.z + Math.cos(dir) * 3 }); };
  return { sent, game, fight, start, run, punch, moved: () => Math.hypot(game.position.x - start.x, game.position.z - start.z) };
}

describe('the pull of an attack', () => {
  it('ends in the same place on the server', () => {
    const b = browser(), world = new World(b.game.land.map), ada = world.join('Ada', 0, { ...b.start, facing: 0 });
    b.fight.boss = { name: 'wartlock', resting: false, x: b.start.x + 1.4, z: b.start.z + 1.4, radius: 0.5 };
    b.punch(Math.PI / 4); b.run(500);
    for (const m of b.sent) if (m.t === 'walk') { const read = parseClientMessage(JSON.stringify(m)); if (read?.t === 'walk') world.receive(ada, read.seq, read.moves); }
    for (let i = 0; i < 12; i++) world.step(STEP_MS);
    expect(ada.x).not.toBe(b.start.x);
    expect([ada.x, ada.z]).toEqual([b.game.position.x, b.game.position.z]);
  });
  it('never comes before the swing, stops before an enemy, and ends in the same place on the server however often', () => {
    const b = browser(), world = new World(b.game.land.map), ada = world.join('Ada', 0, { ...b.start, facing: 0 });
    let read = 0;
    for (const weapon of Object.keys(PULL_SHAPES).filter(isWeapon)) for (let i = 0; i < WEAPONS[weapon].moves.length; i++) {
      b.game.worn = { ...b.game.worn, weapon: isItemId(weapon) ? weapon : null };
      // The combo of the one before is over.
      if (!i) b.run(500);
      // Always another one, on the other side, and now and then right in front of them.
      const side = i % 2 ? -1 : 1, { reach, moves } = WEAPONS[weapon], { contact, time } = moves[i]!, { x, z } = b.game.position, gap = i % 3 ? reach + 0.5 : 0.7;
      b.fight.boss = { name: 'wartlock', resting: false, x: x + side * (0.5 + gap), z, radius: 0.5 };
      b.punch(side * Math.PI / 2, i > 0);
      // Whole frames of `run` only, and never one too many, or this would look into the beginning of the pull.
      const still = Math.floor((contact - pullShape(weapon, i).before - STEP_MS) / 16) * 16;
      b.run(still);
      expect([b.game.position.x, b.game.position.z], `${weapon} ${i}`).toEqual([x, z]);
      b.run(time - still);
      expect(Math.abs(b.fight.boss.x - b.game.position.x) - 0.5).toBeGreaterThan(0.5);
      // The last small step may still wait to be sent.
      b.game.hurry();
      for (const m of b.sent.slice(read)) if (m.t === 'walk') { const r = parseClientMessage(JSON.stringify(m)); if (r?.t === 'walk') world.receive(ada, r.seq, r.moves); }
      read = b.sent.length;
      for (let n = 0; n < 40; n++) world.step(STEP_MS);
      expect([ada.x, ada.z]).toEqual([b.game.position.x, b.game.position.z]);
    }
  });
  it('stays with the enemy you fight when the mouse only twitches, and changes when it clearly moves', () => {
    const b = browser(), { x, z } = b.game.position, ways: number[] = [];
    b.fight.boss = { name: 'wartlock', resting: false, x: x + 1.2, z, radius: 0.5 };
    let now = 2000;
    // On the enemy, a twitch away from it, and then far away from it.
    for (const [side, hand] of [[1, 0.6], [-1, 0.56], [-1, 0.2]] as const) { now += 600; b.fight.want(now); ways.push(b.fight.punch(now, { x: b.game.position.x + side * 3, z }, { x: hand, y: 0.5 })!.punch); }
    expect(ways[0]).toBeCloseTo(Math.PI / 2, 1); expect(ways[1]).toBeCloseTo(Math.PI / 2, 1); expect(ways[2]).toBeCloseTo(-Math.PI / 2, 1);
  });
  it('lets people jump only where a feature allows it, and both sides agree on where they were', () => {
    const b = browser(), world = new World(b.game.land.map), ada = world.join('Ada', 0, { ...b.start, facing: 0 }), { x, z } = b.start, to = { x: x + 1, z: z + 0.5, story: 0 };
    let read = 0; const hears = () => { for (const m of b.sent.slice(read)) if (m.t === 'walk') { const r = parseClientMessage(JSON.stringify(m)); if (r?.t === 'walk') world.receive(ada, r.seq, r.moves); } read = b.sent.length; };
    b.game.jump({ x: x + 9, z: z + 9, story: 0 }); hears(); for (let i = 0; i < 5; i++) world.step(STEP_MS);
    expect([ada.x, ada.z]).toEqual([b.start.x, b.start.z]);
    b.game.receive({ t: 'tick', tick: 5, moved: [[1, ada.x, ada.z, 0]], ack: ada.ack } as never, 1000);
    expect(b.game.position.x).toBeCloseTo(x, 3);
    b.run(200, { dx: 1, dz: 0 }); const from = { ...b.game.position }; let left = { x: 0, z: 0 };
    b.game.hurry(); world.mayJump(ada, to, was => { left = was; }); b.game.jump(to); b.run(200, { dx: 0, dz: 1 }); b.game.hurry(); hears(); for (let i = 0; i < 10; i++) world.step(STEP_MS);
    expect(Math.hypot(left.x - from.x, left.z - from.z)).toBeLessThan(0.01);
    expect(Math.hypot(ada.x - b.game.position.x, ada.z - b.game.position.z)).toBeLessThan(0.01);
    expect(b.game.position.z).toBeGreaterThan(to.z + 0.3);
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
