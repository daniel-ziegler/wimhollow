// Runs the server's world in plain Node with Node's own SQLite. That also shows it doesn't depend on Cloudflare.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { valley } from '../src/rules/map';
import { CLOSE, type ClientMessage, type ServerMessage } from '../src/rules/protocol';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';

let sqlite: DatabaseSync, now: number, room: Room;
const database = (): Database => ({
  run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[],
  together(work) { sqlite.exec('BEGIN'); try { work(); sqlite.exec('COMMIT'); } catch (e) { sqlite.exec('ROLLBACK'); throw e; } },
});
const start = () => { room = new Room(valley(), new Save(database()), () => now); };
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); });

function join(name?: string) {
  const heard: ServerMessage[] = [], guest = { heard, closed: 0, say: (_: ClientMessage | object) => {}, hangUp: () => {} };
  const line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: code => { guest.closed = code; } });
  guest.say = message => line.message(JSON.stringify(message));
  guest.hangUp = () => line.closed();
  if (name) guest.say({ t: 'hello', name });
  return guest;
}
const steps = (count: number) => { for (let i = 0; i < count; i++) { now += STEP_MS; room.step(); } };
const last = <T extends ServerMessage['t']>(guest: { heard: ServerMessage[] }, t: T) => guest.heard.findLast(m => m.t === t) as Extract<ServerMessage, { t: T }> | undefined;
const walk = { t: 'walk', seq: 4, moves: Array(4).fill({ dx: 1, dz: 0 }) } as const;

describe('a room', () => {
  it('shows people to each other as they come, move and go', () => {
    const ada = join('Ada'), ben = join('Ben');
    expect(last(ben, 'welcome')!.players.map(p => p.name)).toEqual(['Ada', 'Ben']);
    expect(last(ada, 'joined')!.player.name).toBe('Ben');
    ada.say(walk); steps(4);
    expect(last(ada, 'tick')!.ack).toBe(4);
    expect(last(ben, 'tick')).toMatchObject({ moved: [[last(ada, 'welcome')!.you, expect.any(Number), expect.any(Number), expect.any(Number)]] });
    expect(last(ben, 'tick')).not.toHaveProperty('ack');
    ada.hangUp();
    expect(last(ben, 'left')!.id).toBe(last(ada, 'welcome')!.you);
  });

  it('keeps things and places after a restart', () => {
    const ada = join('Ada');
    ada.say(walk); steps(6);
    const [, x, z] = ada.heard.filter(m => m.t === 'tick').findLast(m => m.moved.length)!.moved[0]!;
    ada.say({ t: 'place', kind: 'lantern', x: 22, z: 23 }); ada.say({ t: 'place', kind: 'crate', x: 22, z: 24 });
    const [lantern, crate] = ada.heard.filter(m => m.t === 'placed').map(m => m.object);
    ada.say({ t: 'remove', id: crate!.id });
    ada.hangUp();
    start();
    const again = last(join('ada'), 'welcome')!;
    expect(again.objects).toEqual([lantern]);
    expect(again.players[0]).toMatchObject({ x, z });
  });

  it('gives a name to its newest connection', () => {
    const phone = join('Ada'), computer = join('ADA');
    expect(phone.closed).toBe(CLOSE.elsewhere);
    expect(last(computer, 'welcome')!.players).toHaveLength(1);
  });

  it('turns away strange behavior', () => {
    const early = join(); early.say(walk);
    expect(early.closed).toBe(CLOSE.badMessage);
    const twice = join('Ada'); twice.say({ t: 'hello', name: 'Ben' });
    expect(twice.closed).toBe(CLOSE.badMessage);
    const flood = join('Cy'); for (let i = 0; i < 200; i++) flood.say({ t: 'here' });
    expect(flood.closed).toBe(CLOSE.badMessage);
    const silent = join(); steps(300);
    expect(silent.closed).toBe(CLOSE.badMessage);
    expect(room.empty).toBe(true);
  });

  it('lets the world rest when people leave a tab open or vanish', () => {
    const idle = join('Ada'), gone = join('Ben');
    for (let i = 0; i < 46; i++) { idle.say({ t: 'here' }); steps(400); }
    expect(gone.closed).toBe(1001);
    expect(idle.closed).toBe(CLOSE.idle);
    expect(room.empty).toBe(true);
  });

  it('has room for the whole family but not for a crowd', () => {
    const all = Array.from({ length: 15 }, (_, i) => join(`P${i}`));
    expect(all.filter(g => g.closed === 0)).toHaveLength(14);
    expect(all.at(-1)!.closed).toBe(CLOSE.full);
  });
});
