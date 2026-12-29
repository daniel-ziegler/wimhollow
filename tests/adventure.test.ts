// The prototype's shared base: bags, recipes, things with a state, and the Use button.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS, USE_REACH } from '../src/rules/config';
import { FEATURES, type Feature } from '../src/rules/features';
import { LANDS, WORLDS } from '../src/rules/lands';
import { parseClientMessage, type ClientMessage, type ServerMessage } from '../src/rules/protocol';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';
import { openStart } from './open-start';

let sqlite: DatabaseSync, now: number, room: Room;
const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
const start = (testing = true) => {
  const wild = new WildSave(db, WORLDS.prototype);
  room = new Room(openStart(LANDS[wild.land]()), new Save(db), () => now, wild, { save: new AdventureSave(db), testing, random: () => 0.5 });
};
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); });

function join(name: string) {
  const heard: ServerMessage[] = [];
  let closed = 0;
  const line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: code => { closed = code; } });
  const say = (message: ClientMessage) => line.message(JSON.stringify(message));
  say({ t: 'hello', name });
  const last = <T extends ServerMessage['t']>(t: T) => heard.findLast(m => m.t === t) as Extract<ServerMessage, { t: T }> | undefined;
  return { heard, say, last, ask: (ask: Record<string, unknown>) => say({ t: 'ask', feature: 'testing', ask }), hangUp: () => line.closed(), get closed() { return closed; } };
}
const steps = (count: number, ms = STEP_MS) => { for (let i = 0; i < count; i++) { now += ms; room.step(); } };
/** Puts a lamp close enough to use it. */
function toLamp(guest: ReturnType<typeof join>) {
  guest.ask({ put: 'test_lamp' });
  return guest.last('thing')!.thing;
}

it('lets only the decorating tools take away trees and ground, not a changed browser', () => {
  const tree = (say: (m: ClientMessage) => void, last: ReturnType<typeof join>['last']) => {
    const { x, z } = last('welcome')!.players[0]!, near = LANDS[WORLDS.prototype]().scenery.filter(s => s.kind !== 'rock').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]!;
    room['world'].moveTo([...room['world'].players.values()][0]!, near.x + 1.2, near.z);
    say({ t: 'fell', id: near.id }); say({ t: 'clear', x: Math.floor(near.x) + 1, z: Math.floor(near.z) }); say({ t: 'place', kind: 'crate', x: Math.floor(near.x) + 2, z: Math.floor(near.z) });
  };
  start(false);
  const ada = join('Ada'); tree(ada.say, ada.last);
  expect([ada.last('felled'), ada.last('cleared'), ada.last('placed'), ada.closed]).toEqual([undefined, undefined, undefined, 0]);
  sqlite = new DatabaseSync(':memory:'); start(true);
  const ben = join('Ben'); tree(ben.say, ben.last);
  expect(ben.last('felled')).toBeDefined();
});

describe('bags and recipes', () => {
  it('gives each person their own bag, and keeps it and the shared recipes after a restart', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.ask({ give: 'branch' }); ada.ask({ give: 'branch' }); ada.ask({ give: 'gold' }); ben.ask({ give: 'stone' });
    ada.ask({ learn: 'builders_wand' }); ada.ask({ learn: 'builders_wand' });
    expect(ada.last('bag')!.bag).toEqual({ branch: 2 });
    expect(ben.last('bag')!.bag).toEqual({ stone: 1 });
    expect(ben.heard.filter(m => m.t === 'learned')).toEqual([{ t: 'learned', recipe: 'builders_wand' }]);
    start();
    expect(join('ADA').last('welcome')!.adventure).toMatchObject({ bag: { branch: 2 }, recipes: ['builders_wand', 'workbench', 'storage_chest'] });
    const again = join('Ben');
    expect(again.last('welcome')!.adventure!.bag).toEqual({ stone: 1 });
    again.ask({ empty: true });
    start();
    expect(join('Ben').last('welcome')!.adventure!.bag).toEqual({});
  });
  it('opens a save from before the wand took the place of the lantern, and keeps the rest of it', () => {
    db.run("INSERT INTO adventure_bags (player, item, count) VALUES ('ada', 'ember_lantern', 2), ('ada', 'branch', 3)");
    db.run("INSERT INTO adventure_recipes (recipe) VALUES ('ember_lantern'), ('thorn_sword')");
    db.run("INSERT INTO adventure_things (id, kind, x, z, state) VALUES (9000, 'ember_lantern', 20.5, 20.5, '{\"lit\":true}')");
    start();
    const { bag, recipes, things } = join('Ada').last('welcome')!.adventure!;
    expect([bag, recipes]).toEqual([{ branch: 3 }, ['thorn_sword']]);
    expect(things.find(t => t.id === 9000)).toBeUndefined();
    // Its row stays in the save, and its number isn't used again.
    expect(new AdventureSave(db).load().nextThing).toBeGreaterThan(9000);
  });
  it('gives back what an item that left the game was made of, once, and keeps the item in the save', () => {
    const land = WORLDS.gear, map = LANDS[land](), open = () => { room = new Room(map, new Save(db), () => now, new WildSave(db, land), { save: new AdventureSave(db), testing: false, gear: true, random: () => 0.5 }); };
    open();
    db.run("INSERT INTO adventure_bags (player, item, count) VALUES ('ada', 'pincushion', 2), ('ada', 'branch', 3), ('ada', 'root_knot', 1)");
    db.run("INSERT INTO adventure_things (id, kind, x, z, state) VALUES (90000, 'storage_chest', 60.5, 60.5, '{\"glow_lantern\":1,\"reed\":2}'), (90001, 'loot', 61.5, 60.5, '{\"item\":\"fiddlehead\",\"count\":1,\"placed\":true}')");
    const look = () => {
      open(); const ada = join('Ada'), { things } = ada.last('welcome')!.adventure!;
      steps(2);
      return { bag: ada.last('bag')?.bag ?? ada.last('welcome')!.adventure!.bag, chest: things.find(t => t.id === 90000)!.state, piles: things.filter(t => t.kind === 'loot').map(t => [t.state.item, t.state.count]).sort() };
    };
    for (let i = 0; i < 2; i++) {
      const { bag, chest, piles } = look();
      expect(bag).toMatchObject({ branch: 8, moon_moss: 2, thistle_tuft: 8, soft_fur: 4 });
      expect(chest).toMatchObject({ glow_gem: 3, reed: 5 });
      expect(piles).toEqual([['glow_gem', 2], ['moon_moss', 2], ['reed', 5]]);
    }
    expect(db.run("SELECT count FROM adventure_bags WHERE item = 'pincushion'")).toEqual([{ count: 2 }]);
  });
  it('takes everything or nothing', () => {
    let result: unknown[] = [];
    const feature = FEATURES.crafting as Feature, before = feature.ask;
    feature.ask = (a, p) => {
      a.give(p, { branch: 2, stone: 1 });
      result = [a.take(p, { branch: 2, stone: 2 }), a.bag(p), a.take(p, { branch: 2 }), a.bag(p), a.take(p, {}), () => a.give(p, { stone: 0.5 })];
    };
    try { join('Ada').say({ t: 'ask', feature: 'crafting', ask: {} }); } finally { if (before) feature.ask = before; else delete feature.ask; }
    expect(result.slice(0, 5)).toEqual([false, { branch: 2, stone: 1 }, true, { stone: 1 }, true]);
    expect(result[5]).toThrow();
  });
});

describe('things and Use', () => {
  it('lights the lamp for everyone when used up close, saves it, and puts it out in time, also while nobody plays', () => {
    const ada = join('Ada'), ben = join('Ben'), lamp = toLamp(ada);
    ada.say({ t: 'use', id: lamp.id });
    expect(ben.last('thing')!.thing).toMatchObject({ id: lamp.id, state: { lit: true } });
    ada.hangUp(); ben.hangUp();
    start(); now += 30_000;
    const cy = join('Cy');
    expect(cy.last('welcome')!.adventure!.things.filter(t => t.kind === 'test_lamp')).toMatchObject([{ state: { lit: true } }]);
    steps(1);
    expect(cy.last('thing')).toBeUndefined();
    now += 31_000; steps(1);
    expect(cy.last('thing')!.thing.state.lit).toBe(false);
  });
  it('ignores Use from too far away, and items you do not have', () => {
    const ada = join('Ada'), { players, adventure } = ada.last('welcome')!, me = players[0]!, lamp = adventure!.things.find(t => t.kind === 'ruin')!;
    expect(Math.hypot(lamp.x - me.x, lamp.z - me.z)).toBeGreaterThan(USE_REACH);
    ada.say({ t: 'use', id: 999 }); ada.say({ t: 'useItem', item: 'gem_seed', x: me.x, z: me.z });
    expect(ada.last('thing')).toBeUndefined();
    expect(ada.last('say')).toBeUndefined();
    ada.ask({ give: 'gem_seed' }); ada.say({ t: 'useItem', item: 'gem_seed', x: me.x + 9, z: me.z });
    expect(ada.last('say')!.text).toContain('too far');
    expect(ada.last('bag')!.bag).toEqual({ gem_seed: 1 });
  });
  it('puts, saves and removes things, and gives older ones any state added since', () => {
    const ada = join('Ada');
    ada.ask({ put: 'chest' });
    const { thing } = ada.last('thing')!;
    expect(thing).toMatchObject({ kind: 'chest', state: { open: false } });
    sqlite.prepare("UPDATE adventure_things SET state = '{}' WHERE id = ?").run(thing.id);
    sqlite.prepare("INSERT INTO adventure_things VALUES (9000, 'from_the_future', 1, 1, '{}')").run();
    start();
    const ben = join('Ada'), { things } = ben.last('welcome')!.adventure!;
    expect(things.find(t => t.id === thing.id)).toEqual(thing);
    expect(things.some(t => t.id === 9000)).toBe(false);
    ben.ask({ put: 'floor' });
    ben.ask({ remove: true });
    expect(ben.last('thingGone')).toBeDefined();
    expect(sqlite.prepare('SELECT count(*) AS n FROM adventure_things WHERE id = 9000').get()).toEqual({ n: 1 });
  });
});

describe('features', () => {
  it('has one owner for each kind of thing and each item', () => {
    const all = Object.values<Feature>(FEATURES);
    for (const part of ['use', 'useItem'] as const) {
      const claimed = all.flatMap(f => Object.keys(f[part] ?? {}));
      expect(new Set(claimed).size).toBe(claimed.length);
    }
  });
  it('leaves the test tools out of worlds that are not for testing', () => {
    start(false);
    const ada = join('Ada');
    ada.ask({ give: 'branch' });
    expect(ada.last('bag')).toBeUndefined();
  });
  it('turns away messages that are not what they should be', () => {
    for (const wrong of ['{"t":"use","id":"1"}', '{"t":"useItem","item":"gold","x":1,"z":1}', '{"t":"useItem","item":"stone","x":null,"z":1}', '{"t":"useItem","item":"stone","x":1e9,"z":1}',
    '{"t":"ask","feature":"toString","ask":{}}', '{"t":"ask","feature":"combat","ask":[]}', '{"t":"ask","feature":"combat"}']) expect(parseClientMessage(wrong), wrong).toBeNull();
  });
});
