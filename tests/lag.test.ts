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
