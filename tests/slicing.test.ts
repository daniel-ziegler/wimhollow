// Chopping at the cooking station: three star berries leave the bag, and a salad or the same berries come back, whatever happens in between.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { listItems, type ItemId } from '../src/rules/items';
import { Land } from '../src/rules/land';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import { arrivalOn } from '../src/rules/waterfall';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';
import { openStart } from './open-start';

let sqlite: DatabaseSync, now: number, luck: number, room: Room;
const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
const start = () => { const wild = new WildSave(db, WORLDS.gear); room = new Room(openStart(LANDS[wild.land]()), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, gear: true, random: () => luck }); };
const map = openStart(LANDS[WORLDS.gear]()), spawn = arrivalOn(map), land = new Land(map);
const SPOT = Array.from({ length: 24 }, (_, i) => i / 24 * Math.PI * 2).map(a => ({ x: spawn.x + Math.sin(a) * 2.5, z: spawn.z + Math.cos(a) * 2.5 })).find(p => land.isFree(p.x, p.z, 0.9))!;
const TABLE = 9001, FAR = 9002, FIRE = 9003;
beforeEach(() => {
  sqlite = new DatabaseSync(':memory:'); now = 1e12; luck = 0.5; start();
  const save = new AdventureSave(db);
  save.thing({ id: TABLE, kind: 'cooking_fire', ...SPOT, state: { step: 2 } });
  save.thing({ id: FAR, kind: 'cooking_fire', x: SPOT.x + 20, z: SPOT.z, state: { step: 2 } });
  save.thing({ id: FIRE, kind: 'cooking_fire', x: spawn.x, z: spawn.z, state: {} });
  start();
});

function join(name: string) {
  const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
  const say = (message: ClientMessage) => line.message(JSON.stringify(message)), ask = (feature: string, what: Record<string, unknown>) => { say({ t: 'ask', feature, ask: what } as ClientMessage); room.step(); };
  say({ t: 'hello', name });
  const news = (of: string) => heard.flatMap(m => (m.t === 'news' && m.feature === of ? [m.news as Record<string, unknown>] : []));
  return {
    chop: (what: Record<string, unknown>) => ask('slicing', what), cook: (what: Record<string, unknown>) => ask('cooking', what), news,
    give: (items: Partial<Record<ItemId, number>>) => { for (const [give, n] of listItems(items)) for (let i = 0; i < n; i++) { now += 50; ask('testing', { give }); } },
    has: (item: ItemId) => (heard.findLast(m => m.t === 'bag')?.bag as Partial<Record<ItemId, number>> | undefined)?.[item] ?? 0,
    leave: () => { line.closed(); room.step(); },
  };
}

describe('the chopping board', () => {
  it('turns three star berries into a salad, and writes it into the recipe book once', () => {
    const ada = join('Ada'); ada.give({ starberry: 7 });
    ada.chop({ begin: TABLE });
    expect([ada.has('starberry'), ada.has('star_salad')]).toEqual([4, 0]);
    now += 3000; ada.chop({ done: 'plain' });
    ada.chop({ begin: TABLE }); now += 3000; luck = 0.2; ada.chop({ done: 'fine' }); // Without the beat, this much luck is too little.
    expect([ada.has('starberry'), ada.has('star_salad'), ada.has('shining_star_salad')]).toEqual([1, 1, 1]);
    expect(ada.news('slicing').flatMap(n => (n.done ? [n.done] : []))).toEqual([{ table: TABLE, item: 'star_salad', dish: 'star_salad', first: true, xp: expect.any(Number) }, { table: TABLE, item: 'shining_star_salad', dish: 'star_salad', first: false, xp: 0 }]);
    expect(ada.news('cooking').findLast(n => n.book)).toMatchObject({ book: { made: ['star_salad'] } });
  });
  it('gives the berries back when someone stops, once, and when they leave and return', () => {
    const ada = join('Ada'); ada.give({ starberry: 3 });
    ada.chop({ begin: TABLE }); expect(ada.has('starberry')).toBe(0);
    ada.chop({ stop: true }); ada.chop({ stop: true }); expect(ada.has('starberry')).toBe(3);
    ada.chop({ begin: TABLE }); start();
    const again = join('Ada'); room.step(); expect(again.has('starberry')).toBe(3);
  });
  it('makes nothing from nothing: too few berries, too far away, twice at once, or done without a round or at once', () => {
    const ada = join('Ada'); ada.give({ starberry: 2 });
    ada.chop({ begin: TABLE }); ada.chop({ done: 'fine' }); expect([ada.has('starberry'), ada.has('star_salad')]).toEqual([2, 0]);
    ada.give({ starberry: 4 });
    ada.chop({ begin: FAR }); ada.chop({ begin: FIRE }); expect(ada.has('starberry')).toBe(6);
    ada.chop({ begin: TABLE }); ada.chop({ begin: TABLE }); expect(ada.has('starberry')).toBe(3);
    ada.chop({ done: 'fine' }); expect(ada.has('star_salad')).toBe(0);
    now += 1000; ada.chop({ done: 'anything' }); ada.chop({ done: 'fine' }); ada.chop({ done: 'fine' });
    expect([ada.has('starberry'), ada.has('star_salad')]).toEqual([3, 1]);
  });
  it('leaves star berries out of the pot', () => {
    const ada = join('Ada'); ada.give({ starberry: 3 });
    ada.cook({ fire: FIRE, mix: ['starberry', 'starberry', 'starberry'] });
    now += 60_000; room.step(); expect([ada.has('starberry'), ada.has('star_salad')]).toEqual([3, 0]);
  });
});
