// The builder's wand: walls, floors and doors.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { doorwayClear, planFor } from '../src/rules/features/building-plan';
import { edgeAt } from '../src/rules/spots';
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
/** Tiles near the start where a floor fits, and a wall or door on the edges toward -z and -x, nearest first. */
function freeTiles({ me: from, last }: ReturnType<typeof join>) {
  const land = new Land(LANDS[WORLDS.prototype]()), found: { x: number; z: number }[] = [];
  for (const thing of last('welcome')!.adventure!.things) land.putThing(thing);
  for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
    const x = Math.floor(from.x) + dx + 0.5, z = Math.floor(from.z) + dz + 0.5;
    if (Math.hypot(x - from.x, z - from.z) < 4.5 && planFor(land, [from], 'wall', x, z - 0.4) && planFor(land, [from], 'wall', x - 0.4, z) && planFor(land, [from], 'floor', x, z) && Math.hypot(x - from.x + 1, z - from.z + 2.5) > 1) found.push({ x, z });
  }
  found.sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
  return found.map(({ x, z }) => ({ tile: { x, z }, near: { x, z: z - 0.4 }, edge: { x, z: z - 0.5 } }));
}
const field = (things: [ThingKind, number, number][] = []) => {
  const land = new Land({ size: 40, scenery: [], spawn: { x: 5, z: 5 }, tiles: Array(1600).fill('grass') });
  things.forEach(([kind, x, z], i) => land.putThing({ id: i + 1, kind, x, z, state: kind === 'garden' ? { board: 'grove' } : {} }));
  return land;
};

describe('the wand', () => {
  it('builds a piece for one branch, for everyone, and keeps it after a restart', () => {
    const ada = join('Ada', 3), ben = join('Ben'), [spot] = freeTiles(ada);
    ada.ask({ build: 'floor', ...spot!.near }); ada.ask({ build: 'wall', ...spot!.near });
    expect(ada.bag()).toEqual({ builders_wand: 1, branch: 1 });
    expect(ben.built()).toMatchObject([{ kind: 'floor', ...spot!.tile }, { kind: 'wall', ...spot!.edge, state: { turn: 0 } }]);
    expect(ben.last('news')).toMatchObject({ feature: 'building', news: { ...spot!.edge, gone: false } });
    start();
    const { things, bag } = join('Ada', 0, false).last('welcome')!.adventure!;
    expect(things.filter(t => t.kind === 'floor' || t.kind === 'wall')).toMatchObject([spot!.tile, spot!.edge]);
    expect(bag.branch).toBe(1);
  });
  it('needs the wand, a branch, room and to be close, and takes nothing when it says no', () => {
    const ada = join('Ada', 1), ben = join('Ben', 1, false), [spot, other] = freeTiles(ada);
    ben.ask({ build: 'wall', ...spot!.near });
    ada.ask({ build: 'wall', x: ada.me.x + 9, z: ada.me.z });
    for (const bad of [{ build: 'chest' }, { build: 'wall', x: null }, { build: 'wall', x: '1' }, { take: 1.5 }, { take: 'x' }, {}, { build: 'wall', x: 1e300 }]) ada.ask({ ...spot!.near, ...bad });
    expect(ben.built()).toEqual([]);
    expect(ada.bag()).toEqual({ builders_wand: 1, branch: 1 });
    ada.ask({ build: 'wall', ...spot!.near }); ada.ask({ build: 'wall', ...other!.near });
    expect(ben.built()).toHaveLength(1);
    ada.say({ t: 'ask', feature: 'testing', ask: { give: 'branch' } });
    ada.ask({ build: 'wall', ...spot!.near });
    expect(ada.bag().branch).toBe(1);
  });
  it('takes a piece back and returns its branch, but nothing else in the world', () => {
    const ada = join('Ada', 1), [spot] = freeTiles(ada);
    ada.ask({ build: 'wall', ...spot!.near });
    const wall = ada.last('thing')!.thing, lamp = ada.last('welcome')!.adventure!.things.find(t => t.kind === 'wim_lantern')!;
    ada.ask({ take: lamp.id }); ada.ask({ take: wall.id }); ada.ask({ take: wall.id });
    expect(ada.heard.filter(m => m.t === 'thingGone')).toEqual([{ t: 'thingGone', id: wall.id }]);
    expect(ada.bag().branch).toBe(1);
  });
  it('puts a door where a wall was, for free, turned the same way', () => {
    const ada = join('Ada', 1), [spot] = freeTiles(ada);
    ada.ask({ build: 'wall', x: spot!.tile.x - 0.4, z: spot!.tile.z });
    ada.ask({ build: 'door', x: spot!.tile.x - 0.4, z: spot!.tile.z });
    expect(ada.last('thing')!.thing).toMatchObject({ kind: 'door', x: spot!.tile.x - 0.5, z: spot!.tile.z, state: { turn: 1, open: false } });
    expect(ada.last('thingGone')).toBeDefined();
    expect(ada.bag().branch ?? 0).toBe(0);
  });
});

describe('where pieces fit', () => {
  it('snaps a wall to the nearest edge of the tile', () => {
    expect([edgeAt(3.5, 7.1), edgeAt(3.5, 7.9), edgeAt(3.1, 7.5), edgeAt(3.9, 7.5)]).toEqual([{ x: 3.5, z: 7, turn: 0 }, { x: 3.5, z: 8, turn: 0 }, { x: 3, z: 7.5, turn: 1 }, { x: 4, z: 7.5, turn: 1 }]);
  });
  it('keeps clear of people, plants, puzzles and the start, but floors may go under people', () => {
    const land = field([['gem_plant', 20.5, 20.1], ['garden', 30, 30], ['wall', 12.5, 12], ['floor', 13.5, 12.5]]), me = [{ x: 16.5, z: 16.2 }];
    const fits = (piece: 'wall' | 'floor' | 'door', x: number, z: number) => planFor(land, me, piece, x, z) !== null;
    expect([fits('wall', 16.5, 16.1), fits('wall', 16.5, 16.9), fits('floor', 16.5, 16.5)]).toEqual([false, true, true]);
    expect([fits('wall', 20.5, 20.1), fits('wall', 20.5, 20.9), fits('floor', 20.1, 20.9), fits('floor', 28.5, 30.5), fits('wall', 5.5, 5.1), fits('floor', 5.5, 5.5)]).toEqual([false, true, false, false, false, true]);
    // The same edge, from the tile on either side.
    expect([fits('wall', 12.5, 12.1), fits('wall', 12.5, 11.9), fits('wall', 12.1, 12.5), fits('floor', 12.5, 12.5), fits('floor', 13.5, 12.5)]).toEqual([false, false, true, true, false]);
    expect(planFor(land, me, 'door', 12.4, 11.8)).toMatchObject({ x: 12.5, z: 12, turn: 0, instead: { kind: 'wall' } });
    expect(land.edge(12, 12, 0, -1)).toBe(land.edge(12, 11, 0, 1));
    expect([land.edge(12, 12, 0, -1)?.kind, land.edge(12, 12, 1, 0)]).toEqual(['wall', undefined]);
    expect(fits('wall', -1, 3)).toBe(false);
  });
  it.each([1, 2, 4])('makes rooms of %i by as many tiles that nobody can leave except by an open door', size => {
    const land = field(), at = 10, middle = at + size / 2;
    let id = 1;
    for (let i = 0; i < size; i++) for (const [x, z, turn] of [[at + i + 0.5, at, 0], [at + i + 0.5, at + size, 0], [at, at + i + 0.5, 1], [at + size, at + i + 0.5, 1]] as const)
      land.putThing({ id: id++, kind: turn && x > at && i === 0 ? 'door' : 'wall', x, z, state: { turn } });
    const leaves = (degrees: number, x = middle, z = middle) => {
      const body = { x, z, facing: 0 }, a = degrees * Math.PI / 180;
      for (let i = 0; i < 80; i++) land.walk(body, { dx: Math.cos(a), dz: Math.sin(a) });
      return Math.max(Math.abs(body.x - middle), Math.abs(body.z - middle)) > size / 2;
    };
    for (let d = 0; d < 360; d += 5) expect(leaves(d), `${d} degrees`).toBe(false);
    const door = [...land.things.values()].find(t => t.kind === 'door')!;
    land.putThing({ ...door, state: { ...door.state, open: true } });
    // Also at a slant and a little from the side, because the keys walk at about 45 degrees to the walls.
    for (const aside of [-0.1, 0, 0.1]) for (const d of [-48, -42, -20, 0, 20, 42, 48]) expect(leaves(d, door.x - 0.4, door.z + aside), `${d} degrees, ${aside}`).toBe(true);
  });
});

describe('doors', () => {
  it('let someone through who slides along the wall into them', () => {
    const land = field();
    for (let i = 0; i < 9; i++) land.putThing({ id: i + 1, kind: i === 4 ? 'door' : 'wall', x: 20, z: 16.5 + i, state: { turn: 1, open: true } });
    for (const d of [30, 42, 48, 60, -30, -42, -48, -60]) for (let far = 0.3; far < 2.3; far += 0.05) {
      const body = { x: 19.3, z: 20.5 - Math.sign(d) * far, facing: 0 }, a = d * Math.PI / 180;
      for (let i = 0; i < 70; i++) land.walk(body, { dx: Math.cos(a), dz: Math.sin(a) });
      expect(body.x, `${d} degrees from ${far.toFixed(2)}`).toBeGreaterThan(20.3);
    }
  });
  it('open and shut for anyone, and wait for people to step out before they shut', () => {
    const ada = join('Ada', 1), ben = join('Ben', 0, false);
    // A door right across the way, two tiles off, along x or z.
    const land = new Land(LANDS[WORLDS.prototype]()), { x: mx, z: mz } = ada.me, ways = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
    const [dx, dz] = ways.find(([x, z]) => planFor(land, [], 'door', mx + x * 2.05, mz + z * 2.05)?.turn === Math.abs(x) && [0.5, 1, 1.5, 2, 2.5].every(f => land.isFree(mx + x * f, mz + z * f)))!, to = { dx, dz };
    ada.ask({ build: 'door', x: mx + dx * 2.05, z: mz + dz * 2.05 });
    const door = (): Thing => ben.last('thing')!.thing, { id } = door(), use = () => ada.say({ t: 'use', id });
    const at = () => { const m = ada.heard.findLast(m => m.t === 'tick' && m.moved.some(p => p[0] === ada.me.id)) as Extract<ServerMessage, { t: 'tick' }>; const [, x, z] = m.moved.find(p => p[0] === ada.me.id)!; return { x, z }; };
    ada.walk(to.dx, to.dz, 12); // stops at the door
    use();
    expect(door().state.open).toBe(true);
    for (let i = 0; i < 9 && doorwayClear(door(), [at()]); i++) ada.walk(to.dx, to.dz, 1);
    expect(doorwayClear(door(), [at()])).toBe(false);
    use(); steps(3);
    expect(door().state.open).toBe(true);
    ada.walk(-to.dx, -to.dz, 6); steps(1);
    expect(door().state.open).toBe(false);
    expect(doorwayClear(door(), [at()])).toBe(true);
  });
});
