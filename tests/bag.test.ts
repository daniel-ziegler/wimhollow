// The bar of nine items, the recipes people gather for, and what they have in hand.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { arrange, EMPTY_BAR, MOST_CHOSEN, type Packed } from '../src/rules/features/bag';
import { ITEM_IDS, RECIPE_IDS, type ItemId } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

let sqlite: DatabaseSync, now: number, room: Room;
const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
const start = () => {
  const wild = new WildSave(db, WORLDS.prototype);
  room = new Room(LANDS[wild.land](), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, random: () => 0.5 });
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
    packed: () => news().findLast((n): n is Packed => 'bar' in (n as object)), hands: () => news().filter(n => 'who' in (n as object)), hangUp: () => line.closed(), use: (id: number) => { line.message(JSON.stringify({ t: 'use', id })); step(); },
    bag: () => (heard.findLast(m => m.t === 'bag') as { bag: object } | undefined)?.bag,
  };
}
const bar = (...items: (ItemId | null)[]) => [...items, ...EMPTY_BAR].slice(0, 9);

describe('arranging the bar', () => {
  it('replaces what is there, never shows an item twice, and swaps two slots', () => {
    const three = bar('branch', 'stone', 'spark');
    expect(arrange(three, 'glowcap', 1)).toEqual(bar('branch', 'glowcap', 'spark'));
    expect(arrange(three, 'branch', 1)).toEqual(bar(null, 'branch', 'spark'));
    expect(arrange(three, 'branch', 1, true)).toEqual(bar('stone', 'branch', 'spark'));
    expect(arrange(three, null, 0)).toEqual(bar(null, 'stone', 'spark'));
    expect(three).toEqual(bar('branch', 'stone', 'spark'));
  });
});

describe('the bar in the world', () => {
  it('takes new items into empty slots only, and keeps the slot of one that ran out', () => {
    const ada = join('Ada');
    ada.give('stone', 'branch', 'stone');
    expect(ada.packed()!.bar).toEqual(bar('stone', 'branch'));
    ada.tool({ empty: true });
    expect(ada.packed()!.bar).toEqual(bar('stone', 'branch'));
    ada.give(...ITEM_IDS);
    const full = ada.packed()!.bar;
    expect(full.slice(0, 2)).toEqual(['stone', 'branch']);
    expect(full).not.toContain(null);
    expect(new Set(full).size).toBe(9);
  });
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
  it('ignores nonsense, and items you do not have', () => {
    const ada = join('Ada');
    ada.give('stone');
    const before = ada.packed();
    for (const ask of [{ item: 'spark', slot: 1 }, { item: 'stone', slot: 9 }, { item: 'stone', slot: -1 }, { item: 'stone', slot: 0.5 }, { item: 'gold', slot: 1 }, { slot: 1 }, { recipe: 'gold', on: true }, { recipe: 'thorn_sword', on: true }, { hand: 'spark' }]) ada.ask(ask);
    expect(ada.packed()).toEqual(before);
    expect(ada.hands()).toEqual([]);
  });
});

describe('recipes to gather for', () => {
  it('keeps the ones you choose, for you only', () => {
    const ada = join('Ada'), ben = join('Ben');
    for (const learn of RECIPE_IDS) ada.tool({ learn });
    ada.ask({ recipe: 'thorn_sword', on: true }); ada.ask({ recipe: 'builders_wand', on: true }); ada.ask({ recipe: 'thorn_sword', on: true }); ada.ask({ recipe: 'thorn_sword', on: false });
    expect(ada.packed()!.chosen).toEqual(['builders_wand']);
    expect(ben.packed()!.chosen).toEqual([]);
    start();
    expect(join('Ada').packed()!.chosen).toEqual(['builders_wand']);
  });
  it('allows three at most', () => {
    expect(MOST_CHOSEN).toBe(3);
    const ada = join('Ada');
    ada.tool({ learn: 'thorn_sword' });
    // There are only two recipes so far, so this saves three as if there were more.
    db.run("INSERT INTO adventure_notes (key, value) VALUES ('bag:ada', ?)", JSON.stringify({ bar: [], chosen: ['builders_wand', 'builders_wand', 'builders_wand'] }));
    start();
    const again = join('Ada');
    again.ask({ recipe: 'thorn_sword', on: true });
    expect(again.packed()!.chosen).not.toContain('thorn_sword');
  });
});

describe('in hand', () => {
  it('shows everyone what you hold, also those who come later, until it is gone or you leave', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.give('stone'); ada.ask({ hand: 'stone' });
    const [seen] = ben.hands() as { who: number; hand: string }[];
    expect(seen).toMatchObject({ hand: 'stone' });
    expect(join('Cy').hands()).toEqual([seen]);
    ada.tool({ empty: true });
    expect(ben.hands().at(-1)).toEqual({ who: seen!.who, hand: null });
    ada.give('stone'); ada.ask({ hand: 'stone' }); ada.hangUp();
    expect(ben.hands().at(-1)).toEqual({ who: seen!.who, hand: null });
  });
});

describe('new recipes', () => {
  it('stay new for each person until they looked at them, also after a restart', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.tool({ learn: 'thorn_sword' });
    ada.ask({ old: ['thorn_sword'] });
    expect(ada.packed()!.old).toEqual(['thorn_sword']);
    expect(ben.packed()!.old).toEqual([]);
    start();
    expect(join('Ada').packed()!.old).toEqual(['thorn_sword']);
    expect(join('Ben').packed()!.old).toEqual([]);
  });
  it('can’t be looked at before anyone knows them, and other nonsense changes nothing', () => {
    const ada = join('Ada');
    for (const old of [['thorn_sword'], 'thorn_sword', [null, 'constructor', 7], {}]) ada.ask({ old });
    expect(ada.packed()!.old).toEqual([]);
  });
  it('leaves the bar and the chosen recipes as they were', () => {
    const ada = join('Ada');
    ada.give('branch'); ada.tool({ learn: 'thorn_sword' });
    ada.ask({ recipe: 'thorn_sword', on: true }); ada.ask({ old: ['thorn_sword'] });
    expect(ada.packed()).toMatchObject({ bar: bar('branch'), chosen: ['thorn_sword'], old: ['thorn_sword'] });
  });
  it('doesn’t call recipes new that were known before bars kept track of it', () => {
    const ada = join('Ada');
    ada.give('branch'); ada.tool({ learn: 'thorn_sword' });
    const key = 'bag:ada', [row] = db.run('SELECT value FROM adventure_notes WHERE key = ?', key);
    db.run('UPDATE adventure_notes SET value = ? WHERE key = ?', JSON.stringify({ bar: (JSON.parse(String(row!.value)) as Packed).bar, chosen: [] }), key);
    start();
    const back = join('Ada');
    expect(back.packed()).toMatchObject({ bar: bar('branch'), chosen: [], old: ['thorn_sword'] });
    back.tool({ learn: 'builders_wand' });
    expect(back.packed()!.old).toEqual(['thorn_sword']);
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
