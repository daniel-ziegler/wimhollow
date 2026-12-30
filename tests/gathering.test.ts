// Items that lie in the world, are taken with Use, and come back.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { BACK_AFTER_MS } from '../src/rules/features/gathering';
import { toGrove } from '../src/rules/features/grove';
import { GARDENS, reachOf } from '../src/rules/features/puzzle-board';
import { Land } from '../src/rules/land';
import { LANDS, WORLDS } from '../src/rules/lands';
import { arrivalOn } from '../src/rules/waterfall';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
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
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); });
const step = (ms = STEP_MS) => { now += ms; room.step(); };

function join(name: string) {
  const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
  const say = (message: ClientMessage) => line.message(JSON.stringify(message));
  say({ t: 'hello', name });
  const last = <T extends ServerMessage['t']>(t: T) => heard.findLast(m => m.t === t) as Extract<ServerMessage, { t: T }> | undefined;
  const things = last('welcome')!.adventure!.things, lying = (item: string) => things.filter(t => t.kind === 'pickup' && t.state.item === item);
  return { heard, say, last, things, lying, hangUp: () => line.closed() };
}
/** Someone who last stood beside this thing. */
function joinBeside(name: string, { x, z }: { x: number; z: number }) {
  join(name).hangUp();
  db.run('UPDATE players SET x = ?, z = ? WHERE name = ?', x + 0.6, z, name);
  // The way there is open.
  db.run(`UPDATE adventure_things SET state = '{"board":"' || json_extract(state, '$.board') || '","fence":"","solved":true}' WHERE kind = 'garden'`);
  start();
  return join(name);
}

describe('gem seeds', () => {
  it('lie around the first chest and along the path to it, on open grass and out of the gardens', () => {
    const ada = join('Ada'), seeds = ada.lying('gem_seed'), chest = ada.things.find(t => t.kind === 'chest' && t.state.recipe === 'builders_wand')!, map = LANDS[WORLDS.prototype]();
    expect(seeds.length).toBeGreaterThanOrEqual(8);
    expect(seeds.filter(s => Math.hypot(s.x - chest.x, s.z - chest.z) < 7).length).toBeGreaterThanOrEqual(3);
    for (const s of seeds) {
      expect(toGrove(map, s)).toBeLessThan(-0.5);
      expect(map.tiles[Math.floor(s.z) * map.size + Math.floor(s.x)]).toBe('grass');
      for (const t of map.scenery) expect(Math.hypot(t.x - s.x, t.z - s.z)).toBeGreaterThan(t.radius + 0.5);
      for (const g of ada.things.filter(t => t.kind === 'garden')) expect(Math.hypot(g.x - s.x, g.z - s.z)).toBeGreaterThan(reachOf(GARDENS.find(({ id }) => id === g.state.board)!) + 0.5);
    }
  });
  it('go into the bag of whoever is first, are gone for everyone, and come back after a while, also after a restart', () => {
    // Others can appear in the meantime, because two people play.
    const about = (p: ReturnType<typeof join>) => (p.heard.findLast(m => m.t === 'thing' && m.thing.id === seed!.id) as Extract<ServerMessage, { t: 'thing' }>).thing;
    const [seed] = join('Zoe').lying('gem_seed'), ada = joinBeside('Ada', seed!), ben = join('Ben'), use = { t: 'use', id: seed!.id } as const;
    ada.say(use); ada.say(use);
    expect(ada.last('bag')!.bag).toEqual({ gem_seed: 1 });
    expect(about(ben)).toMatchObject({ id: seed!.id, state: { gone: true } });
    step(BACK_AFTER_MS.gem_seed! - 1000);
    expect(about(ben).state.gone).toBe(true);
    start();
    const cy = join('Cy');
    expect(cy.lying('gem_seed').find(s => s.id === seed!.id)!.state.gone).toBe(true);
    step(1000);
    expect(about(cy)).toMatchObject({ id: seed!.id, state: { gone: false } });
  });
  it('are added once to a world from before there were any, and never twice', () => {
    const count = join('Ada').lying('gem_seed').length;
    start();
    expect(join('Ada').lying('gem_seed').length).toBe(count);
    db.run("DELETE FROM adventure_things WHERE kind = 'pickup'"); db.run("DELETE FROM adventure_notes WHERE key LIKE 'gathering:%'");
    start();
    expect(join('Ada').lying('gem_seed').length).toBe(count);
  });
});

describe('branches and stones', () => {
  it('lie near the start: branches beside trees, stones by the water, all with room to stand', () => {
    const ada = join('Ada'), land = new Land(LANDS[WORLDS.prototype]()), { map } = land, near = (s: { x: number; z: number }, far: number) => Math.hypot(s.x - arrivalOn(map).x, s.z - arrivalOn(map).z) < far;
    const branches = ada.lying('branch'), stones = ada.lying('stone');
    // The first recipe needs 4 and 2.
    expect(branches.filter(s => near(s, 16)).length).toBeGreaterThanOrEqual(4);
    expect(stones.filter(s => near(s, 16)).length).toBeGreaterThanOrEqual(2);
    for (const s of branches) expect(map.scenery.some(t => t.kind === 'oak' && Math.hypot(t.x - s.x, t.z - s.z) < 2)).toBe(true);
    for (const s of stones) expect(map.wild!.shore(s.x, s.z)).toBeLessThan(1.5);
    for (const s of [...branches, ...stones]) {
      expect(land.isFree(s.x, s.z)).toBe(true);
      for (const g of GARDENS) expect(Math.hypot(g.x - s.x, g.z - s.z)).toBeGreaterThan(reachOf(g) + 0.7);
      // Never two items on one spot, or Use would pick the wrong one.
      for (const other of ada.things) if (other.kind === 'pickup' && other.id !== s.id) expect(Math.hypot(other.x - s.x, other.z - s.z)).toBeGreaterThan(0.8);
    }
  });
});

describe('extra sticks and stones for a group', () => {
  const extra = () => (db.run("SELECT state FROM adventure_things WHERE kind = 'pickup'") as { state: string }[]).map(r => JSON.parse(r.state)).filter(s => s.group > 1);
  const play = () => { for (let i = 0; i < 10; i++) step(2000); };
  it('come only while several people play, and never twice in one place', () => {
    join('Ada'); play();
    expect(extra()).toEqual([]);
    join('Ben'); play();
    const first = extra().length;
    expect(first).toBeGreaterThan(0);
    for (let i = 0; i < 4; i++) { start(); join('Ada'); join('Ben'); play(); }
    const all = extra(), places = new Set(all.map(s => `${s.of}:${s.group}`));
    expect(places.size).toBe(all.length);
    expect(all.every(s => s.group === 2)).toBe(true);
  });
  it('of stones go once the Seamantis was beaten, and nothing else goes with them', () => {
    const things = () => (db.run("SELECT id, kind, state FROM adventure_things") as { id: number; kind: string; state: string }[]).map(t => ({ ...t, state: JSON.parse(t.state) })), isExtra = (t: ReturnType<typeof things>[number]) => t.kind === 'pickup' && t.state.item === 'stone' && t.state.group > 1;
    join('Ada'); join('Ben'); play();
    room['adventure']!.add('loot', 1, 1, { item: 'stone', count: 5 });
    const before = things();
    expect(before.some(isExtra)).toBe(true);
    room['adventure']!.remember('seamantis:back', now);
    start();
    expect(things().map(t => t.id)).toEqual(before.filter(t => !isExtra(t)).map(t => t.id));
    join('Ada'); join('Ben'); play();
    expect(things().some(isExtra)).toBe(false);
  });
});
