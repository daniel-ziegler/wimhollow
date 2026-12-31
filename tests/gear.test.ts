// What people wear: the slots, what goes in them by itself, the first boots, and that it is all still there next time.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { ITEM_IDS, NOTHING_WORN, takesSpace, wearOf, type ItemId, type Items, type Worn } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';
import { openStart } from './open-start';

let sqlite: DatabaseSync, now: number, room: Room;
const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
const start = () => {
  const wild = new WildSave(db, WORLDS.prototype);
  room = new Room(openStart(LANDS[wild.land]()), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, random: () => 0.5 });
};
const step = () => { now += STEP_MS; room.step(); };
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); });

function join(name: string) {
  const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
  const send = (feature: string, ask: Record<string, unknown>) => { line.message(JSON.stringify({ t: 'ask', feature, ask })); step(); };
  line.message(JSON.stringify({ t: 'hello', name })); step();
  const news = (feature: string) => heard.flatMap(m => (m.t === 'news' && m.feature === feature ? [m.news as unknown] : []));
  return {
    last: () => (news('gear').findLast(n => 'last' in (n as object)) as { last: Worn }).last, give: (...items: ItemId[]) => { for (const give of items) send('testing', { give }); }, tool: (what: Record<string, unknown>) => send('testing', what), ask: (what: Record<string, unknown>) => send('gear', what),
    worn: () => (news('gear').findLast(n => 'worn' in (n as object)) as { worn: Worn }).worn, most: () => (news('combat').findLast(n => 'most' in (n as object)) as { most: number }).most,
    bag: () => heard.reduce<Items>((bag, m) => (m.t === 'bag' ? m.bag : m.t === 'welcome' ? m.adventure?.bag ?? {} : bag), {}), hangUp: () => { line.closed(); step(); },
  };
}

describe('what people wear', () => {
  it('goes on by itself when its slot is empty, and stays off once taken off', () => {
    const ada = join('Ada');
    expect(ada.worn()).toEqual(NOTHING_WORN);
    ada.give('stone', 'thorn_sword', 'leather_boots');
    expect(ada.worn()).toEqual({ weapon: 'thorn_sword', boots: 'leather_boots', pendant: null, offhand: null });
    ada.ask({ off: 'weapon' }); ada.give('branch');
    expect(ada.worn()).toEqual({ ...NOTHING_WORN, boots: 'leather_boots' });
    ada.hangUp(); start();
    const again = join('Ada');
    expect(again.worn()).toEqual({ ...NOTHING_WORN, boots: 'leather_boots' });
    // What a right click on the empty slot brings back.
    expect(again.last()).toEqual({ ...NOTHING_WORN, weapon: 'thorn_sword' });
    again.ask({ wear: 'thorn_sword' });
    expect(again.worn().weapon).toBe('thorn_sword');
  });
  it('leaves its slot with the item, and only takes what belongs there', () => {
    const ada = join('Ada');
    ada.give('thorn_sword');
    const armed = ada.most();
    ada.ask({ off: 'weapon' });
    expect(ada.most()).toBeLessThan(armed);
    for (const ask of [{ wear: 'leather_boots' }, { wear: 'gold' }, { off: 'hat' }, { wear: 7 }]) ada.ask(ask);
    ada.give('stone'); ada.ask({ wear: 'stone' });
    expect(ada.worn()).toEqual(NOTHING_WORN);
    ada.ask({ wear: 'thorn_sword' });
    expect([ada.most(), ada.worn().weapon]).toEqual([armed, 'thorn_sword']);
    ada.tool({ empty: true });
    expect(ada.worn()).toEqual(NOTHING_WORN);
  });
  it('is put on by people who had it before there were slots', () => {
    join('Ada').give('thorn_sword');
    db.run("DELETE FROM adventure_notes WHERE key LIKE 'gear:%'");
    start();
    expect(join('Ada').worn().weapon).toBe('thorn_sword');
  });
});


describe('spare gear in the inventory', () => {
  it('is never lost or made twice when people change in a full one, also in a save from before gear took slots', () => {
    const gear = ITEM_IDS.filter(id => wearOf(id)), other = ITEM_IDS.filter(id => takesSpace(id) && !wearOf(id)).slice(0, 24);
    // More than fits: that all stays, and nothing new comes in until there is room.
    for (const id of [...gear, ...other]) db.run("INSERT INTO adventure_bags (player, item, count) VALUES ('ada', ?, 1)", id);
    const wild = new WildSave(db, WORLDS.gear), all = () => Object.fromEntries(db.run("SELECT item, count FROM adventure_bags WHERE player = 'ada' AND count > 0 ORDER BY item").map(r => [r.item, r.count]));
    room = new Room(openStart(LANDS[wild.land]()), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, gear: true, random: () => 0.5 });
    const ada = join('Ada'), had = all();
    let seed = 5; const random = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    for (let i = 0; i < 150; i++) {
      const id = gear[random(gear.length)]!, worn = ada.worn();
      ada.ask(random(3) ? { wear: id } : { wear: worn.weapon ?? id, off: true });
      for (const item of Object.values(ada.worn())) if (item) expect(had[item]).toBe(1);
    }
    expect(all()).toEqual(had);
  });
});
