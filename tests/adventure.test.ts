// The prototype's shared base: bags, recipes, things with a state, and the Use button.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS, USE_REACH } from '../src/rules/config';
import { FEATURES, type Feature } from '../src/rules/features';
import { isItemId, RECIPES } from '../src/rules/items';
import { Land } from '../src/rules/land';
import { ADVENTURES, LANDS, WORLDS } from '../src/rules/lands';
import { parseClientMessage, type ClientMessage, type ServerMessage } from '../src/rules/protocol';
import { thingInfo, THINGS, type Thing, type ThingKind } from '../src/rules/things';
import { whyNotPlace } from '../src/rules/world';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

let sqlite: DatabaseSync, now: number, room: Room;
const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
const start = (testing = true) => {
  const wild = new WildSave(db, WORLDS.prototype);
  room = new Room(LANDS[wild.land](), new Save(db), () => now, wild, { save: new AdventureSave(db), testing, random: () => 0.5 });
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
const lampIn = (things: Thing[]) => things.find(t => t.kind === 'test_lamp')!;
/** Walks close enough to the lamp to use it. */
function toLamp(guest: ReturnType<typeof join>) {
  const { players, adventure } = guest.last('welcome')!, me = players.at(-1)!, lamp = lampIn(adventure!.things);
  const far = Math.hypot(lamp.x - me.x, lamp.z - me.z), move = { dx: (lamp.x - me.x) / far, dz: (lamp.z - me.z) / far };
  for (let seq = 1; seq <= 6; seq++) { guest.say({ t: 'walk', seq, moves: [move] }); steps(1); }
  return lamp;
}

describe('bags and recipes', () => {
  it('gives each person their own bag, and keeps it and the shared recipes after a restart', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.ask({ give: 'branch' }); ada.ask({ give: 'branch' }); ada.ask({ give: 'gold' }); ben.ask({ give: 'stone' });
    ada.ask({ learn: 'builders_wand' }); ada.ask({ learn: 'builders_wand' });
    expect(ada.last('bag')!.bag).toEqual({ branch: 2 });
    expect(ben.last('bag')!.bag).toEqual({ stone: 1 });
    expect(ben.heard.filter(m => m.t === 'learned')).toEqual([{ t: 'learned', recipe: 'builders_wand' }]);
    start();
    expect(join('ADA').last('welcome')!.adventure).toMatchObject({ bag: { branch: 2 }, recipes: ['builders_wand', 'workbench'] });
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
  it('has only recipes that can be made', () => {
    for (const { makes, needs } of Object.values(RECIPES)) expect([makes, ...Object.keys(needs)].every(isItemId)).toBe(true);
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
    const ada = join('Ada'), { players, adventure } = ada.last('welcome')!, me = players[0]!, lamp = lampIn(adventure!.things);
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
  it('lets solid things stop people, and open doors let them through', () => {
    const map = { size: 20, scenery: [], spawn: { x: 10, z: 10 }, tiles: Array(400).fill('grass') }, land = new Land(map);
    const door: Thing = { id: 1, kind: 'door', x: 12, z: 10.5, state: { turn: 1, open: false } };
    land.putThing(door);
    for (const z of [8.5, 9.5, 11.5, 12.5]) land.putThing({ id: z * 10, kind: 'wall', x: 12, z, state: { turn: 1 } });
    const walk = () => { const body = { x: 10.5, z: 10.5, facing: 0 }; for (let i = 0; i < 30; i++) land.walk(body, { dx: 1, dz: 0 }); return body.x; };
    expect(walk()).toBeLessThan(12);
    expect(whyNotPlace(land, { x: 11, z: 10, facing: 0 }, 'crate', 12, 10, [])).toBeNull();
    land.putThing({ id: 500, kind: 'wall', x: 13.5, z: 12.5, state: { turn: 0 } });
    expect(whyNotPlace(land, { x: 11, z: 12, facing: 0 }, 'crate', 13, 12, [])).toBe('taken');
    land.putThing({ ...door, state: { open: true } });
    expect(walk()).toBeGreaterThan(14);
    land.putThing(door); land.deleteThing(1);
    expect(walk()).toBeGreaterThan(14);
  });
  it('keeps floors on the tiles and walls and doors on their edges, one to a place', () => {
    const ada = join('Ada'), put = (kind: string) => { ada.ask({ put: kind }); };
    for (let i = 0; i < 3; i++) for (const kind of ['floor', 'wall', 'door']) put(kind);
    const built = ada.heard.filter(m => m.t === 'thing').map(m => m.thing);
    expect(built.map(t => t.kind)).toEqual(['floor', 'wall']);
    const [floor, wall] = built as [Thing, Thing];
    expect([floor.x % 1, floor.z % 1]).toEqual([0.5, 0.5]);
    expect([wall.x % 1, wall.z % 1]).toEqual(wall.state.turn ? [0, 0.5] : [0.5, 0]);
    expect(Math.hypot(wall.x - floor.x, wall.z - floor.z)).toBe(0.5);
    // A step to the side is still the same tile or the next one, never a bit of both.
    ada.say({ t: 'walk', seq: 1, moves: [{ dx: 1, dz: 0 }] }); steps(1);
    put('floor'); put('floor');
    const floors = ada.heard.filter(m => m.t === 'thing').map(m => m.thing).filter(t => t.kind === 'floor').map(t => `${t.x},${t.z}`);
    expect(floors.length).toBe(2);
    expect(new Set(floors).size).toBe(2);
  });
  it('starts every kind with a small flat state that its own functions accept', () => {
    for (const kind of Object.keys(THINGS) as ThingKind[]) {
      const { state, use, radius } = thingInfo(kind);
      expect([null, undefined, expect.any(String)]).toContainEqual(use?.(state));
      const solid = typeof radius === 'number' ? radius : radius(state);
      expect(solid).toBeGreaterThanOrEqual(0); expect(solid).toBeLessThanOrEqual(1);
    }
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
  it('moves someone at once, and tells their own browser and everyone else', () => {
    const feature = FEATURES.combat as Feature, before = feature.ask;
    feature.ask = (a, p) => { a.moveTo(p, 70, 64); a.news('combat', { hearts: 4 }, p); a.remember('combat:test', [1, { a: 2 }]); };
    const ada = join('Ada'), ben = join('Ben');
    try {
      ada.say({ t: 'walk', seq: 3, moves: Array(3).fill({ dx: 1, dz: 0 }) });
      ada.say({ t: 'ask', feature: 'combat', ask: {} });
      steps(1);
    } finally { if (before) feature.ask = before; else delete feature.ask; }
    const id = ada.last('welcome')!.you, [moved] = ben.last('tick')!.moved;
    expect(moved![0]).toBe(id);
    expect(Math.hypot(moved![1] - 70, moved![2] - 64)).toBeLessThan(3);
    expect(ada.last('tick')!.ack).toBe(3);
    const sent = { t: 'news', feature: 'combat', news: { hearts: 4 } };
    expect(ada.heard).toContainEqual(sent);
    expect(ben.heard).not.toContainEqual(sent);
    expect(new AdventureSave(db).load().notes).toContainEqual(['combat:test', [1, { a: 2 }]]);
  });
  it('leaves the test tools out of worlds that are not for testing', () => {
    start(false);
    const ada = join('Ada');
    ada.ask({ give: 'branch' });
    expect(ada.last('bag')).toBeUndefined();
  });
  it('is not in the first valley, which gets no new tables and ignores its messages', () => {
    expect(ADVENTURES).not.toHaveProperty('main');
    sqlite = new DatabaseSync(':memory:');
    room = new Room(LANDS['valley-1'](), new Save(db), () => now);
    const ada = join('Ada');
    ada.ask({ give: 'branch' }); ada.say({ t: 'use', id: 1 });
    expect(ada.closed).toBe(0);
    expect(ada.heard.map(m => m.t)).toEqual(['welcome']);
    expect(ada.last('welcome')).not.toHaveProperty('adventure');
    expect(db.run("SELECT name FROM sqlite_master WHERE name LIKE 'adventure%'")).toEqual([]);
  });
  it.each(['{"t":"use","id":"1"}', '{"t":"useItem","item":"gold","x":1,"z":1}', '{"t":"useItem","item":"stone","x":null,"z":1}', '{"t":"useItem","item":"stone","x":1e9,"z":1}',
    '{"t":"ask","feature":"toString","ask":{}}', '{"t":"ask","feature":"combat","ask":[]}', '{"t":"ask","feature":"combat"}'])('turns away %s', text => expect(parseClientMessage(text)).toBeNull());
});
