// The test tools' reset of the whole world, on a save as host-cloudflare.ts opens it.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, expect, it } from 'vitest';
import { RESET_WORD, RETURN_WORD, WAS_RESET, WAS_RETURNED } from '../src/rules/features/testing';
import { LANDS } from '../src/rules/lands';
import { CLOSE, type ServerMessage } from '../src/rules/protocol';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { bringBack, startOver } from '../src/server/start-over';
import { WildSave } from '../src/server/wild-save';

let sqlite: DatabaseSync, now: number, room: Room;
const db: Database = {
  run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[],
  together: work => { sqlite.exec('BEGIN'); try { work(); sqlite.exec('COMMIT'); } catch (error) { sqlite.exec('ROLLBACK'); throw error; } },
};
const open = (testing: boolean): Room => {
  const wild = new WildSave(db, 'forest-4'), save = new Save(db);
  return new Room(LANDS[wild.land](), save, () => now, wild, { save: new AdventureSave(db), testing, random: () => 0.5, startOver: () => { startOver(db, now); again(testing, WAS_RESET); }, bringBack: no => { const why = bringBack(db, now); if (why) no(why); else again(testing, WAS_RETURNED); } });
};
const again = (testing: boolean, said: string) => { const old = room; room = open(testing); old.end(said); };
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; room = open(true); });

function join(name: string) {
  const heard: ServerMessage[] = [], guest = { closed: 0, say: (_: object) => {}, hangUp: () => {}, welcome: undefined as unknown as Extract<ServerMessage, { t: 'welcome' }> };
  const line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: code => { guest.closed = code; } });
  guest.say = message => line.message(JSON.stringify(message));
  guest.hangUp = () => line.closed();
  guest.say({ t: 'hello', name });
  guest.welcome = heard.find(m => m.t === 'welcome')! as typeof guest.welcome;
  return guest;
}
const reset = { t: 'ask', feature: 'testing', ask: { world: RESET_WORD } };
const back = { t: 'ask', feature: 'testing', ask: { world: RETURN_WORD } };
const TABLES = ['players', 'objects', 'wild_land', 'wild_felled', 'wild_cleared', 'adventure_things', 'adventure_bags', 'adventure_recipes', 'adventure_notes', 'save_version'];
const everything = () => Object.fromEntries(TABLES.map(name => [name, db.run(`SELECT * FROM ${name}`)]));
const copy = (world: number) => Object.fromEntries(TABLES.map(name => [name, db.run('SELECT content FROM old_worlds WHERE world = ? AND name = ? ORDER BY part', world, name).flatMap(row => JSON.parse(String(row.content)))]));

it('makes a lived-in world new for everyone, and keeps a copy of the old one', () => {
  const fresh = join('Ada'), begin = fresh.welcome;
  fresh.hangUp();
  // A save on older land, so that the reset has to bring the newest.
  db.run("UPDATE wild_land SET name = 'forest-3'"); room = open(true);
  const ada = join('Ada'), ben = join('Ben');
  ada.say({ t: 'ask', feature: 'testing', ask: { all: true } }); ada.say({ t: 'ask', feature: 'testing', ask: { put: 'workbench' } });
  ada.say({ t: 'place', kind: 'lantern', x: Math.floor(begin.players[0]!.x) + 1, z: Math.floor(begin.players[0]!.z) });
  new WildSave(db, 'forest-4').fell(LANDS['forest-3']().scenery[0]!.id);
  ben.say({ t: 'walk', seq: 4, moves: Array(4).fill({ dx: 1, dz: 0 }) }); now += 50; room.step();
  const before = everything();
  expect(before.adventure_recipes!.length).toBeGreaterThan(2);
  expect(before.objects).toHaveLength(1);

  ada.say(reset);
  expect([ada.closed, ben.closed]).toEqual([CLOSE.fresh, CLOSE.fresh]);
  expect(copy(1)).toEqual(before);
  expect(before.adventure_things!.length).toBeGreaterThan(0);
  // What the old connections still send, and their end, reaches nothing.
  ben.say({ t: 'ask', feature: 'testing', ask: { give: 'branch' } }); ben.hangUp(); ada.hangUp();
  expect(db.run('SELECT * FROM players')).toEqual([]);
  expect(db.run('SELECT * FROM adventure_bags')).toEqual([]);

  const again = join('Ada').welcome;
  expect(again.wild!.land).toBe('forest-4');
  expect(again).toMatchObject({ objects: [], adventure: { bag: {}, recipes: [] }, wild: { felled: begin.wild!.felled } });
  expect(again.players).toEqual(begin.players);
  const kinds = (w: typeof begin) => w.adventure!.things.map(t => `${t.kind} ${t.x} ${t.z} ${JSON.stringify(t.state)}`).sort();
  expect(kinds(again)).toEqual(kinds(begin));
});

it('needs the right word, and the test tools', () => {
  const ada = join('Ada');
  ada.say({ t: 'ask', feature: 'testing', ask: { world: true } });
  expect(ada.closed).toBe(0);
  ada.hangUp(); room = open(false);
  const ben = join('Ben');
  ben.say(reset);
  expect(ben.closed).toBe(0);
  expect(db.run("SELECT name FROM sqlite_master WHERE name = 'old_worlds'")).toEqual([]);
});

it('brings back the world from before the last reset, and swaps again', () => {
  const ada = join('Ada');
  ada.say(back); // Nothing was ever reset.
  expect(ada.closed).toBe(0);
  ada.say({ t: 'ask', feature: 'testing', ask: { all: true } }); ada.say({ t: 'ask', feature: 'testing', ask: { put: 'workbench' } });
  const lived = everything();
  ada.say(reset);
  const ben = join('Ben');
  ben.say({ t: 'ask', feature: 'testing', ask: { give: 'branch' } });
  const between = everything();
  ben.say(back);
  expect(ben.closed).toBe(CLOSE.fresh);
  expect(everything()).toEqual(lived);
  const again = join('Ada');
  expect(Object.keys(again.welcome.adventure!.bag).length).toBeGreaterThan(5);
  expect(again.welcome.adventure!.things.some(t => t.kind === 'workbench')).toBe(true);
  again.say(back);
  expect(everything()).toEqual(between);
  // It takes the test tools, like the reset.
  room = open(false);
  join('Ben').say(back);
  expect(everything().adventure_bags).toEqual(between.adventure_bags);
});

it('leaves the world alone when the earlier one comes from another version, or bringing it back fails', () => {
  join('Ada').say(reset);
  join('Ada').say({ t: 'ask', feature: 'testing', ask: { give: 'branch' } });
  const before = everything(), broken: Database = { ...db, run: (sql, ...values) => { if (sql.startsWith('INSERT INTO "adventure_things"')) throw new Error('Full'); return db.run(sql, ...values); } };
  expect(() => bringBack(broken, now)).toThrow('Full');
  expect(everything()).toEqual(before);
  db.run('INSERT INTO save_version (version) VALUES (2)');
  expect(bringBack(db, now)).toMatch('another version');
});

it('keeps the last 10 worlds, and changes nothing when copying fails', () => {
  for (let i = 0; i < 12; i++) { join('Ada').say(reset); }
  expect(db.run('SELECT DISTINCT world FROM old_worlds ORDER BY world').map(row => row.world)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  join('Ada');
  const before = everything(), broken: Database = { ...db, run: (sql, ...values) => { if (sql.startsWith('DELETE FROM "players"')) throw new Error('Full'); return db.run(sql, ...values); } };
  expect(() => startOver(broken, now)).toThrow('Full');
  expect(everything()).toEqual(before);
});
