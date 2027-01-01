// Runs the server's world in plain Node with Node's own SQLite. That also shows it doesn't depend on Cloudflare.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { LANDS } from '../src/rules/lands';
import { valley } from '../src/rules/map';
import { CLOSE, type ClientMessage, type ServerMessage } from '../src/rules/protocol';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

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

  it('says that everything is saved only once it is, and lets them out', () => {
    const ada = join('Ada'), ben = join('Ben'), from = last(ada, 'welcome')!.players[0]!.x, saved = () => new Save(database()).player('ada')!.x;
    ada.say(walk); steps(4);
    ada.say({ t: 'leave' });
    expect(last(ada, 'safe')).toEqual({ t: 'safe' });
    expect(saved()).toBeGreaterThan(from);
    expect(last(ben, 'left')!.id).toBe(last(ada, 'welcome')!.you);
    expect(ben.closed).toBe(0);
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
    // Steps are told to five digits, and the save has them all.
    expect(again.players[0]!.x).toBeCloseTo(x, 4); expect(again.players[0]!.z).toBeCloseTo(z, 4);
  });

  it('keeps felled trees and cleared brush after a restart, for everyone', () => {
    const startWild = () => { const wild = new WildSave(database(), 'forest-1'); room = new Room(LANDS[wild.land](), new Save(database()), () => now, wild); };
    startWild();
    const ada = join('Ada'), ben = join('Ben'), map = LANDS['forest-1'](), { x, z } = last(ada, 'welcome')!.players[0]!;
    const tree = map.scenery.filter(s => s.kind !== 'rock').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]!;
    expect(last(ada, 'welcome')!.wild).toEqual({ land: 'forest-1', felled: [], cleared: [] });
    for (let i = 1; Math.hypot(tree.x - x, tree.z - z) > 4.5 && i <= 20; i++) {
      const far = Math.hypot(tree.x - x, tree.z - z);
      ada.say({ t: 'walk', seq: i, moves: [{ dx: (tree.x - x) / far, dz: (tree.z - z) / far }] }); steps(1);
    }
    ada.say({ t: 'fell', id: tree.id }); ada.say({ t: 'fell', id: tree.id });
    expect(last(ben, 'felled')).toEqual({ t: 'felled', id: tree.id });
    expect(last(ada, 'refused')!.why).toBe('gone');
    const grass = [-2, -1, 0, 1, 2].flatMap(dz => [-2, -1, 0, 1, 2].map(dx => ({ x: Math.floor(x) + dx, z: Math.floor(z) + dz }))).find(t => map.tiles[t.z * map.size + t.x] === 'grass')!;
    ben.say({ t: 'clear', ...grass });
    const { chunks } = last(ada, 'cleared')!;
    ada.hangUp(); ben.hangUp();
    startWild();
    const { wild } = last(join('Cy'), 'welcome')!;
    expect(wild!.felled).toEqual([tree.id]);
    expect(wild!.cleared).toEqual([...chunks].sort((a, b) => a[0] - b[0]));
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
