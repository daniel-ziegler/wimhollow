// The builder's wand: walls, floors and doors.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { doorwayClear, planFor } from '../src/rules/features/building-plan';
import { Land } from '../src/rules/land';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import type { Thing, ThingKind } from '../src/rules/things';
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
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); });

function join(name: string, branches = 0, wand = true) {
  const heard: ServerMessage[] = [];
  const line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
  const say = (message: ClientMessage) => line.message(JSON.stringify(message));
  const last = <T extends ServerMessage['t']>(t: T) => heard.findLast(m => m.t === t) as Extract<ServerMessage, { t: T }> | undefined;
  say({ t: 'hello', name });
  const give = (item: string) => say({ t: 'ask', feature: 'testing', ask: { give: item } });
  if (wand) give('builders_wand');
  for (let i = 0; i < branches; i++) give('branch');
  const { you, players } = last('welcome')!, me = players.find(p => p.id === you)!;
  let seq = 0;
  return {
    heard, say, last, me, bag: () => last('bag')?.bag ?? last('welcome')!.adventure!.bag,
    ask: (ask: Record<string, unknown>) => say({ t: 'ask', feature: 'building', ask }),
    built: () => heard.filter(m => m.t === 'thing').map(m => m.thing),
    walk: (dx: number, dz: number, count: number) => { for (let i = 0; i < count; i++) { say({ t: 'walk', seq: ++seq, moves: [{ dx, dz }] }); steps(1); } },
  };
}
const steps = (count: number) => { for (let i = 0; i < count; i++) { now += STEP_MS; room.step(); } };
/** Tiles near the start where every piece fits, nearest first. */
function freeTiles(from: { x: number; z: number }) {
  const land = new Land(LANDS[WORLDS.prototype]()), found: { x: number; z: number }[] = [];
  for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
    const x = Math.floor(from.x) + dx + 0.5, z = Math.floor(from.z) + dz + 0.5;
    if (Math.hypot(x - from.x, z - from.z) < 4.5 && planFor(land, [from], 'wall', x, z) && planFor(land, [from], 'floor', x, z) && Math.hypot(x - from.x + 1, z - from.z + 2.5) > 1) found.push({ x, z });
  }
  return found.sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
}
const field = (things: [ThingKind, number, number][] = []) => {
  const land = new Land({ size: 40, scenery: [], spawn: { x: 5, z: 5 }, tiles: Array(1600).fill('grass') });
  things.forEach(([kind, x, z], i) => land.putThing({ id: i + 1, kind, x, z, state: {} }));
  return land;
};

describe('the wand', () => {
  it('builds a piece for one branch, for everyone, and keeps it after a restart', () => {
    const ada = join('Ada', 3), ben = join('Ben'), [spot] = freeTiles(ada.me);
    ada.ask({ build: 'floor', ...spot }); ada.ask({ build: 'wall', ...spot, turn: 1 });
    expect(ada.bag()).toEqual({ builders_wand: 1, branch: 1 });
    expect(ben.built()).toMatchObject([{ kind: 'floor', ...spot }, { kind: 'wall', ...spot, state: { turn: 1 } }]);
    expect(ben.last('news')).toMatchObject({ feature: 'building', news: { ...spot, gone: false } });
    start();
    const { things, bag } = join('Ada', 0, false).last('welcome')!.adventure!;
    expect(things.filter(t => t.kind === 'floor' || t.kind === 'wall')).toMatchObject([spot, spot]);
    expect(bag.branch).toBe(1);
  });
  it('needs the wand, a branch, room and to be close, and takes nothing when it says no', () => {
    const ada = join('Ada', 1), ben = join('Ben', 1, false), [spot, other] = freeTiles(ada.me);
    ben.ask({ build: 'wall', ...spot });
    ada.ask({ build: 'wall', x: ada.me.x + 9, z: ada.me.z });
    for (const bad of [{ build: 'chest' }, { build: 'wall', x: null }, { build: 'wall', x: '1' }, { take: 1.5 }, { take: 'x' }, {}]) ada.ask({ ...spot, ...bad });
    expect(ben.built()).toEqual([]);
    expect(ada.bag()).toEqual({ builders_wand: 1, branch: 1 });
    ada.ask({ build: 'wall', ...spot }); ada.ask({ build: 'wall', ...other });
    expect(ben.built()).toHaveLength(1);
    ada.say({ t: 'ask', feature: 'testing', ask: { give: 'branch' } });
    ada.ask({ build: 'wall', ...spot });
    expect(ada.bag().branch).toBe(1);
  });
  it('takes a piece back and returns its branch, but nothing else in the world', () => {
    const ada = join('Ada', 1), [spot] = freeTiles(ada.me);
    ada.ask({ build: 'wall', ...spot });
    const wall = ada.last('thing')!.thing, lamp = ada.last('welcome')!.adventure!.things.find(t => t.kind === 'test_lamp')!;
    ada.ask({ take: lamp.id }); ada.ask({ take: wall.id }); ada.ask({ take: wall.id });
    expect(ada.heard.filter(m => m.t === 'thingGone')).toEqual([{ t: 'thingGone', id: wall.id }]);
    expect(ada.bag().branch).toBe(1);
  });
  it('puts a door where a wall was, for free, turned the same way', () => {
    const ada = join('Ada', 1), [spot] = freeTiles(ada.me);
    ada.ask({ build: 'wall', ...spot, turn: 1 });
    ada.ask({ build: 'door', ...spot });
    expect(ada.last('thing')!.thing).toMatchObject({ kind: 'door', ...spot, state: { turn: 1, open: false } });
    expect(ada.last('thingGone')).toBeDefined();
    expect(ada.bag().branch ?? 0).toBe(0);
  });
});

describe('where pieces fit', () => {
  it('keeps clear of people, plants, puzzles and the start, but floors may go under people', () => {
    const land = field([['gem_plant', 20.5, 20.5], ['garden', 30, 30], ['wall', 12.5, 12.5], ['floor', 13.5, 12.5]]), me = [{ x: 16, z: 16.5 }];
    const fits = (piece: 'wall' | 'floor' | 'door', x: number, z: number) => planFor(land, me, piece, x, z) !== null;
    expect([fits('wall', 16.5, 16.5), fits('floor', 16.5, 16.5), fits('wall', 18.5, 16.5)]).toEqual([false, true, true]);
    expect([fits('wall', 20.5, 20.5), fits('floor', 20.1, 20.9), fits('floor', 28.5, 30.5), fits('wall', 5.5, 5.5), fits('floor', 5.5, 5.5)]).toEqual([false, false, false, false, true]);
    expect([fits('wall', 12.5, 12.5), fits('floor', 12.5, 12.5), fits('wall', 13.5, 12.5), fits('floor', 13.5, 12.5)]).toEqual([false, true, true, false]);
    expect(planFor(land, me, 'door', 12.1, 12.9)).toMatchObject({ x: 12.5, z: 12.5, instead: { kind: 'wall' } });
    expect(fits('wall', -1, 3)).toBe(false);
  });
  it('makes rooms that nobody can leave except by an open door', () => {
    const ring: [ThingKind, number, number][] = [];
    for (let i = 10; i <= 14; i++) for (let j = 10; j <= 14; j++) if (i === 10 || i === 14 || j === 10 || j === 14) ring.push([i === 14 && j === 12 ? 'door' : 'wall', i + 0.5, j + 0.5]);
    const land = field(ring), escapes = (degrees: number) => {
      const body = { x: 12.5, z: 12.5, facing: 0 }, a = degrees * Math.PI / 180;
      for (let i = 0; i < 80; i++) land.walk(body, { dx: Math.cos(a), dz: Math.sin(a) });
      return Math.max(Math.abs(body.x - 12.5), Math.abs(body.z - 12.5)) > 2.5;
    };
    for (let d = 0; d < 360; d += 5) expect(escapes(d), `${d} degrees`).toBe(false);
    const door = [...land.things.values()].find(t => t.kind === 'door')!;
    land.putThing({ ...door, state: { open: true } });
    expect(escapes(0)).toBe(true);
  });
});

describe('doors', () => {
  it('open and shut for anyone, and wait for people to step out before they shut', () => {
    const ada = join('Ada', 1), ben = join('Ben', 0, false);
    // The nearest tile straight to one side, so that walking there needs no way around.
    const spot = freeTiles(ada.me).map(s => ({ ...s, dx: s.x - ada.me.x, dz: s.z - ada.me.z })).find(s => Math.min(Math.abs(s.dx), Math.abs(s.dz)) < 0.6)!;
    const far = Math.hypot(spot.dx, spot.dz), to = { dx: spot.dx / far, dz: spot.dz / far };
    ada.ask({ build: 'door', x: spot.x, z: spot.z });
    const door = (): Thing => ben.last('thing')!.thing, { id } = door(), use = () => ada.say({ t: 'use', id });
    ada.walk(to.dx, to.dz, 12);
    use();
    expect(door().state.open).toBe(true);
    ada.walk(to.dx, to.dz, 3);
    const at = () => { const m = ada.heard.findLast(m => m.t === 'tick' && m.moved.some(p => p[0] === ada.me.id)) as Extract<ServerMessage, { t: 'tick' }>; const [, x, z] = m.moved.find(p => p[0] === ada.me.id)!; return { x, z }; };
    expect(doorwayClear(door(), [at()])).toBe(false);
    use(); steps(3);
    expect(door().state.open).toBe(true);
    ada.walk(-to.dx, -to.dz, 6); steps(1);
    expect(door().state.open).toBe(false);
    expect(doorwayClear(door(), [at()])).toBe(true);
  });
});
