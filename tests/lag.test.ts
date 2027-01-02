// The browser's side against the server's side, with a slow and uneven connection between them.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { Game } from '../src/client/game';
import { valley } from '../src/rules/map';
import { Room } from '../src/server/room';
import { Save, type Row } from '../src/server/save';

it('keeps your own walking exact and others smooth with 80 to 200 ms of delay each way', () => {
  let now = 0;
  const sqlite = new DatabaseSync(':memory:');
  const room = new Room(valley(), new Save({ run: (sql, ...v) => sqlite.prepare(sql).all(...v) as Row[], together: work => work() }), () => now);
  const mail: { at: number; deliver: () => void }[] = [];
  let random = 1;
  const post = () => { // messages on one connection arrive in order
    let last = 0;
    return (deliver: () => void) => {
      random = (random * 16807) % 2147483647;
      last = Math.max(last, now + 80 + (random % 120));
      mail.push({ at: last, deliver });
    };
  };
  const join = (name: string) => {
    const up = post(), down = post();
    const game: Game = new Game('valley-1', message => { up(() => line.message(JSON.stringify(message))); return true; });
    const line = room.connect({ send: text => down(() => game.receive(JSON.parse(text), now)), close: () => { throw new Error('closed'); } });
    line.message(JSON.stringify({ t: 'hello', name }));
    return game;
  };
  const ada = join('Ada'), ben = join('Ben');
  let biggest = 0, before: { x: number; z: number } | null = null;
  for (let frame = 0; frame < 60 * 12; frame++) {
    now += 1000 / 60;
    mail.filter(m => m.at <= now).sort((a, b) => a.at - b.at).forEach(m => { m.deliver(); mail.splice(mail.indexOf(m), 1); });
    if (frame % 3 === 0) room.step();
    const seconds = now / 1000;
    // Ada walks a loop into trees and the pond's edge for 9 seconds, then stops.
    ada.advance(now, 1000 / 60, () => (seconds > 0.6 && seconds < 9 ? { dx: Math.round(Math.sin(seconds) * 1000) / 1000, dz: Math.round(Math.cos(seconds * 0.7) * 1000) / 1000 } : null));
    ben.advance(now, 1000 / 60, () => null);
    const seen = [...ben.people.values()].find(p => p.name === 'Ada')?.shown;
    if (seen && before) biggest = Math.max(biggest, Math.hypot(seen.x - before.x, seen.z - before.z));
    before = seen ? { ...seen } : null;
  }
  expect(ada.corrections).toBe(0);
  const seen = [...ben.people.values()].find(p => p.name === 'Ada')!.shown;
  expect(Math.hypot(ada.position.x - 20, ada.position.z - 22.2)).toBeGreaterThan(2);
  expect(seen.x).toBeCloseTo(ada.position.x, 5);
  expect(seen.z).toBeCloseTo(ada.position.z, 5);
  // Walking covers 0.073 tiles a frame. A jump would be several times that.
  expect(biggest).toBeLessThan(0.3);
});

it('shows friends at an even pace when their steps come two at once, and never on the way through a door', () => {
  const game = new Game('valley-1', () => true), person = (id: number, x: number) => ({ id, name: `${id}`, look: 0, x, z: 20, facing: 0 });
  game.receive({ t: 'welcome', you: 1, tick: 0, players: [person(1, 20), person(2, 20)], objects: [] } as never, 0);
  const friend = game.people.get(2)!, steps: number[] = []; let x = 20, was = 20;
  for (let now = 10; now < 4000; now += 10) {
    const tick = now / 50;
    // None in one tick, two in the next. Then the door, in the middle of the walk.
    if (tick % 2 === 0) { x += tick === 60 ? 30 : 0.44; game.receive({ t: 'tick', tick, moved: [[2, x, 20, 0]] } as never, now); }
    game.advance(now, 10, () => null);
    steps.push(friend.shown.x - was); was = friend.shown.x;
  }
  const walks = steps.slice(60, 290); expect(Math.min(...walks)).toBeGreaterThan(0.03); expect(Math.max(...walks)).toBeLessThan(0.06);
  // One leap, and nothing in between.
  expect(steps.filter(s => s > 0.1 && s < 29)).toEqual([]); expect(steps.filter(s => s >= 29)).toHaveLength(1);
});

it('lets a blow that throws you glide, though the server tells it step by step', () => {
  const game = new Game('valley-1', () => true);
  game.receive({ t: 'welcome', you: 1, tick: 0, players: [{ id: 1, name: '1', look: 0, x: 20, z: 22, facing: 0 }], objects: [] } as never, 0);
  const went: number[] = []; let was = 20, x = 20;
  for (let now = 10; now < 800; now += 10) {
    // Fast at first and then slower, as World.push does it.
    if (now % 50 === 0 && now <= 400) { x += 0.06 * (9 - now / 50); game.receive({ t: 'tick', tick: now / 50, moved: [[1, x, 22, 0]] } as never, now); }
    game.advance(now, 10, () => null); went.push(game.drawnAt.x - was); was = game.drawnAt.x;
  }
  expect(game.drawnAt.x).toBeCloseTo(x, 2); expect(Math.min(...went)).toBeGreaterThan(-1e-4);
  // Once at full speed it only gets slower, or nearly so: no jerk with each step.
  const top = went.indexOf(Math.max(...went)); for (let i = top + 1; i < went.length; i++) expect(went[i]! - went[i - 1]!).toBeLessThan(0.006);
});
