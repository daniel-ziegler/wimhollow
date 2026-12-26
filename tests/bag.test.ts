// The bar of nine items, the recipes people gather for, and what they have in hand.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { EMPTY_BAR, type Packed } from '../src/rules/features/bag';
import type { ItemId } from '../src/rules/items';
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
  const ask = (feature: 'bag' | 'testing', ask: Record<string, unknown>) => { line.message(JSON.stringify({ t: 'ask', feature, ask })); step(); };
  line.message(JSON.stringify({ t: 'hello', name }));
  const news = () => heard.flatMap(m => (m.t === 'news' && m.feature === 'bag' ? [m.news as unknown] : []));
  return {
    give: (...items: ItemId[]) => { for (const give of items) ask('testing', { give }); }, tool: (what: Record<string, unknown>) => ask('testing', what), ask: (what: Record<string, unknown>) => ask('bag', what),
    packed: () => news().findLast((n): n is Packed => 'bar' in (n as object)), hangUp: () => line.closed(), use: (id: number) => { line.message(JSON.stringify({ t: 'use', id })); step(); },
    bag: () => (heard.findLast(m => m.t === 'bag') as { bag: object } | undefined)?.bag,
  };
}
const bar = (...items: (ItemId | null)[]) => [...items, ...EMPTY_BAR].slice(0, 9);

describe('the bar in the world', () => {
  it('replaces a slot without losing the item, for one person only, and remembers it after a restart', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.give('stone', 'branch'); ben.give('spark');
    ada.ask({ item: 'branch', slot: 0 });
    expect(ada.packed()!.bar).toEqual(bar('branch'));
    expect(ada.bag()).toEqual({ stone: 1, branch: 1 });
    start();
    expect(join('ADA').packed()!.bar).toEqual(bar('branch'));
    expect(join('Ben').packed()!.bar).toEqual(bar('spark'));
  });
  it('gives a bag from before the bar existed its first slots', () => {
    db.run("INSERT INTO adventure_bags (player, item, count) VALUES ('ada', 'stone', 2), ('ada', 'branch', 3)");
    start();
    expect([...join('Ada').packed()!.bar].sort()).toEqual([...bar('stone', 'branch')].sort());
  });
});

describe('things dropped out of the bar', () => {
  it('still lie there after everyone left and the world started again, for someone else to take', () => {
    const ada = join('Ada');
    ada.give('branch', 'branch', 'branch');
    ada.ask({ drop: 'branch', x: 0, z: 0 });
    expect(ada.bag()).toEqual({}); expect(ada.packed()!.bar).toEqual(EMPTY_BAR);
    ada.hangUp(); start();
    const piles = () => new AdventureSave(db).load().things.filter(t => t.kind === 'loot');
    expect(piles().map(p => p.state)).toEqual([{ item: 'branch', count: 3, placed: true }]);
    const ben = join('Ben');
    ben.use(piles()[0]!.id); ben.use(piles()[0]?.id ?? 0);
    expect(ben.bag()).toEqual({ branch: 3 }); expect(piles()).toEqual([]);
  });
});
