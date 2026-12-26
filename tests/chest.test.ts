// The key that the last imp drops, and the chest that it opens.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { DEFENDED } from '../src/rules/features/waves';
import { Land } from '../src/rules/land';
import { LANDS, WORLDS } from '../src/rules/lands';
import { arrivalOn } from '../src/rules/waterfall';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import { useWord } from '../src/rules/things';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

const land = new Land(LANDS[WORLDS.prototype]()), spawn = arrivalOn(land.map), CHEST = land.nearestFree(spawn.x + 1, spawn.z + 1.5), FELL = { x: spawn.x - 1, z: spawn.z + 1 };
let sqlite: DatabaseSync, now: number, room: Room;
const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
const start = (keyChest: { x: number; z: number } | undefined = CHEST) => {
  const wild = new WildSave(db, WORLDS.prototype);
  room = new Room({ ...LANDS[wild.land](), keyChest }, new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, random: () => 0.5 });
};
const step = () => { now += STEP_MS; room.step(); };
/** As the raid leaves it when the last imp falls, see waves.ts. */
const defend = () => { new AdventureSave(db).note(DEFENDED, FELL); start(); };
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); });

function join(name: string) {
  const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
  const say = (message: ClientMessage) => line.message(JSON.stringify(message));
  say({ t: 'hello', name });
  const { adventure } = heard.find(m => m.t === 'welcome') as Extract<ServerMessage, { t: 'welcome' }>;
  const things = new Map(adventure!.things.map(t => [t.id, t]));
  const see = () => { for (const m of heard) if (m.t === 'thing') things.set(m.thing.id, m.thing); else if (m.t === 'thingGone') things.delete(m.id); return [...things.values()]; };
  const bag = () => (heard.findLast(m => m.t === 'bag') as Extract<ServerMessage, { t: 'bag' }> | undefined)?.bag ?? adventure!.bag;
  const chest = () => see().find(t => t.kind === 'chest' && t.state.recipe === 'thorn_sword')!, key = () => see().find(t => t.kind === 'pickup' && t.state.item === 'chest_key');
  const news = () => heard.flatMap(m => (m.t === 'news' && m.feature === 'chest' ? [m.news] : []));
  const learned = () => heard.filter(m => m.t === 'learned').map(m => m.recipe);
  return { say, bag, chest, key, news, learned, recipes: adventure!.recipes, use: (thing: { id: number }) => say({ t: 'use', id: thing.id }), hangUp: () => line.closed() };
}

describe('the chest that needs the key', () => {
  it('stands only on land that has a place for it, and only once', () => {
    expect(join('Ada').chest()).toMatchObject({ ...CHEST, state: { open: false, lock: 'key' } });
    start(); start();
    expect(db.run("SELECT id FROM adventure_things WHERE kind = 'chest' AND state LIKE '%thorn_sword%'").length).toBe(1);
    sqlite = new DatabaseSync(':memory:');
    const wild = new WildSave(db, 'forest-1');
    room = new Room(LANDS[wild.land](), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, random: () => 0.5 });
    expect(join('Ada').chest()).toBeUndefined();
  });
  it('can be tried without the key, but stays shut and teaches nothing', () => {
    const ada = join('Ada'), chest = ada.chest();
    expect(useWord(chest)).toBe('Open');
    ada.use(chest);
    expect(ada.chest().state).toMatchObject({ open: false, lock: 'key' });
    expect(ada.news()).toEqual([{ shut: chest.id }]);
    expect(ada.learned()).toEqual([]);
  });
  it('opens with the key, teaches everyone the Thorn Sword for good, and uses up every key', () => {
    defend();
    const ada = join('Ada'), ben = join('Ben'); step();
    ada.use(ada.key()!);
    ben.use(ben.chest());
    for (const p of [ada, ben]) {
      expect(p.chest().state).toMatchObject({ open: true, lock: '' });
      expect(p.learned()).toEqual(['thorn_sword']);
      expect(p.bag()).toEqual({});
    }
    start();
    const cy = join('Cy'); step();
    expect(cy.recipes).toContain('thorn_sword');
    expect(cy.chest().state.open).toBe(true);
    expect(useWord(cy.chest())).toBeNull();
    expect(cy.key()).toBeUndefined();
    expect(cy.bag()).toEqual({});
  });
});

describe('the key', () => {
  it('lies where the last imp fell once the base is defended, and only once', () => {
    const early = join('Ada'); step();
    expect(early.key()).toBeUndefined();
    defend();
    const ada = join('Ada'); step(); step();
    expect(Math.hypot(ada.key()!.x - FELL.x, ada.key()!.z - FELL.z)).toBeLessThan(1);
    start(); const ben = join('Ben'); step();
    expect(ben.key()!.id).toBe(ada.key()!.id);
    ben.use(ben.key()!); start(); const cy = join('Cy'); step();
    expect(cy.key()).toBeUndefined();
  });
  it('is for the whole group: everyone gets one, also who comes later, and nobody two', () => {
    defend();
    const ada = join('Ada'), ben = join('Ben'); step();
    ada.use(ada.key()!);
    expect([ada.bag(), ben.bag()]).toEqual([{ chest_key: 1 }, { chest_key: 1 }]);
    expect(ada.news()).toEqual(ben.news());
    expect((ben.news()[0] as { found: number[] }).found.length).toBe(2);
    const cy = join('Cy');
    expect(cy.bag()).toEqual({ chest_key: 1 });
    expect((cy.news()[0] as { found: number[] }).found.length).toBe(1);
    cy.hangUp(); start();
    const again = join('Cy');
    expect(again.bag()).toEqual({ chest_key: 1 });
    expect(again.news()).toEqual([]);
  });
  it('is taken back from someone who was away when the chest was opened', () => {
    defend();
    const ada = join('Ada'), ben = join('Ben'); step();
    ada.use(ada.key()!); ben.hangUp(); ada.use(ada.chest());
    expect(join('Ben').bag()).toEqual({});
  });
  it('comes back if something cleared it away before anyone took it', () => {
    defend(); const ada = join('Ada'); step();
    db.run('DELETE FROM adventure_things WHERE id = ?', ada.key()!.id);
    start();
    expect(join('Ada').key()).toBeDefined();
  });
});
