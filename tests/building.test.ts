// The builder's wand: walls, floors and doors.
import { BUILD_REACH } from '../src/rules/config';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { doorwayClear, planFor } from '../src/rules/features/building-plan';
import { isOn, offFlight, onFlight, sizeOf } from '../src/rules/flights';
import { floorParts, shownOf, withBelow } from '../src/rules/floor-parts';
import { lineOf, straighten } from '../src/rules/floor-lines';
import { Land } from '../src/rules/land';
import { floorAt, placeOf } from '../src/rules/spots';
import { formOf, isAcross } from '../src/rules/wall-forms';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import type { Thing, ThingKind } from '../src/rules/things';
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
  const land = new Land(openStart(LANDS[WORLDS.prototype]())), found: { x: number; z: number }[] = [];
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
    ada.ask({ build: 'wall', x: ada.me.x + BUILD_REACH + 4, z: ada.me.z });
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
    const wall = ada.last('thing')!.thing, ruin = ada.last('welcome')!.adventure!.things.find(t => t.kind === 'ruin')!;
    ada.ask({ take: ruin.id }); ada.ask({ take: wall.id }); ada.ask({ take: wall.id });
    expect(ada.heard.filter(m => m.t === 'thingGone')).toEqual([{ t: 'thingGone', id: wall.id }]);
    expect(ada.bag().branch).toBe(1);
  });
});

describe('where pieces fit', () => {
  it('makes rooms that nobody can leave except by an open door', () => { for (const size of [1, 2, 4]) {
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
  } });
});

it('has room for as much as ever, however many flowers and stones lie about', () => {
  const ada = join('Ada', 1), adventure = room['adventure']!, [spot] = freeTiles(ada);
  for (let i = 0; i < 1500; i++) adventure.add('pickup', 5, 5);
  ada.ask({ build: 'wall', ...spot!.near });
  expect(adventure.thingsOf('wall')).toHaveLength(1);
});

describe('raised floors, windows and styles', () => {
  it('are reached by their stairs and from no other side', () => {
    const land = field();
    let id = 1;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) land.putThing({ id: id++, kind: 'floor', x: 20.5 + i, z: 20.5 + j, state: { up: true } });
    land.putThing({ id: id++, kind: 'stairs', x: 21.5, z: 23.5, state: { turn: 0 } });
    const goes = (x: number, z: number, dx: number, dz: number) => { const body = { x, z, facing: 0 }; for (let i = 0; i < 60; i++) land.walk(body, { dx, dz }); return body; };
    expect(goes(21.5, 25.5, 0, -1).z).toBeLessThan(21);
    for (const [x, z, dx, dz] of [[20.4, 25.5, 0, -1], [18, 21.5, 1, 0], [25, 21.5, -1, 0], [21.5, 18, 0, 1], [18, 23.2, 1, 0]] as const) { const at = goes(x, z, dx, dz); expect(at.x > 20 && at.x < 23 && at.z > 20 && at.z < 23, `from ${x}, ${z}`).toBe(false); }
    // And down again only there.
    expect(goes(21.5, 21.5, 0, 1).z).toBeGreaterThan(24.5);
    expect(goes(21.5, 21.5, 1, 0).x).toBeLessThan(23.1);
  });
  it('swap a whole roof at once, whichever way it is turned in hand, and give back all that it was made of', () => {
    const ann = join('Ann', 9), { x, z } = ann.me, at = { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 }, roofs = () => [...room['world'].land.ofKind('roof')];
    for (let i = 0; i < 20; i++) ann.say({ t: 'ask', feature: 'testing', ask: { give: 'stone' } });
    const before = ann.bag();
    for (const dx of [0, 1, 2]) ann.ask({ build: 'roof', x: at.x + dx, z: at.z, style: 'oak' });
    ann.ask({ build: 'roof', x: at.x, z: at.z, style: 'oak', cut: 'chimney', on: 0 });
    expect(roofs()).toHaveLength(3);
    ann.ask({ build: 'roof', over: roofs()[2]!.id, style: 'clay', turn: 1 });
    expect(roofs().map(t => `${t.state.style} ${t.state.turn} ${t.state.cut ?? ''}`).sort()).toEqual(['clay 0 ', 'clay 0 ', 'clay 0 chimney']);
    for (let i = 0; i < 4; i++) for (const t of roofs()) ann.ask({ take: t.id });
    expect(roofs()).toHaveLength(0);
    expect(ann.bag()).toEqual(before);
  });
  it('give back exactly what they took, also in place of another piece', () => {
    const ada = join('Ada', 5), [spot] = freeTiles(ada);
    ada.ask({ build: 'wall', ...spot!.edge, style: 'leaf' });
    expect(ada.built().filter(t => t.kind === 'wall')).toHaveLength(0); // that pack isn't theirs
    ada.ask({ build: 'wall', ...spot!.edge, pane: true });
    expect(ada.built().filter(t => t.kind === 'wall')).toHaveLength(0); // a window needs a wall
    ada.ask({ build: 'wall', ...spot!.edge }); ada.ask({ build: 'wall', ...spot!.edge, pane: true, cut: 'round', style: 'cream' });
    expect(ada.bag().branch).toBe(3);
    // The wall in another style keeps its window, and the window comes out before the wall.
    ada.ask({ build: 'wall', ...spot!.edge, style: 'oak' });
    expect(ada.built().at(-1)!.state).toMatchObject({ style: 'oak', pane: true, cut: 'round', frame: 'cream' });
    ada.ask({ take: ada.built().at(-1)!.id });
    expect(ada.built().at(-1)!.state).toMatchObject({ style: 'oak', pane: false });
    expect(ada.bag().branch).toBe(4);
    ada.ask({ build: 'wall', ...spot!.edge, pane: true }); ada.ask({ build: 'door', ...spot!.edge });
    expect(ada.bag().branch).toBe(4);
    ada.ask({ take: ada.built().at(-1)!.id });
    expect(ada.bag().branch).toBe(5);
  });
});

describe('an upper story', () => {
  /** Stairs in every direction, straight and slanting, with a floor at their upper end. */
  it.each([0, 1, 2, 3].flatMap(turn => [[turn, 0], [turn, 1]] as const))('is reached by its stairs, turn %i, form %i', (turn, form) => {
    const land = field(), stairs: Thing = { id: 1, kind: 'stairs', x: 20.5, z: 20.5, state: { turn, form, tall: true } }, { long } = sizeOf(stairs), at = (u: number, v = 0) => offFlight(stairs, u, v), top = at(long + (form ? Math.SQRT1_2 : 0.5));
    land.putThing(stairs);
    // Nothing hangs in the air: it takes a floor below.
    expect(planFor(land.on(1), [], 'floor', top.x, top.z, form as 0 | 1)).toBeNull();
    const low = placeOf('floor', top.x, top.z, form as 0 | 1);
    land.putThing({ id: 3, kind: 'floor', x: low.x, z: low.z, state: { form } });
    const place = planFor(land.on(1), [], 'floor', top.x, top.z, form as 0 | 1)!;
    expect(place).not.toBeNull();
    land.putThing({ id: 2, kind: 'floor', x: place.x, z: place.z, state: { story: 1, form } });
    // A wall stands on the floor's edge, and none in the air.
    if (!form) { expect([0.5, -0.5].filter(d => planFor(land.on(1), [], 'wall', top.x + d, top.z, 0, 1)).length, 'walls').toBe(2); expect(planFor(land.on(1), [], 'wall', top.x + 3.5, top.z + 3, 0, 1)).toBeNull(); }
    const goes = (from: { x: number; z: number }, to: { x: number; z: number }, story = 0) => { const body = { ...from, facing: 0, story }, dx = to.x - from.x, dz = to.z - from.z, far = Math.hypot(dx, dz); for (let i = 0; i < 60; i++) land.stride(body, { dx: dx / far, dz: dz / far }); return body; };
    // Up, also a little beside their middle, and nobody walks off the floor.
    for (const v of [-0.2, 0, 0.2]) { const up = goes(at(-1.5, v), at(long, v)); expect(up.story, `from ${v}`).toBe(1); expect(land.on(1).canWalk(up.x, up.z)).toBe(true); expect(Math.hypot(up.x - top.x, up.z - top.z)).toBeLessThan(1.1); }
    // Down again.
    expect(goes(top, at(0), 1).story).toBe(0); expect(onFlight(stairs, goes(top, at(0), 1)).u).toBeLessThan(0);
    // From below, nobody gets in from the sides or the upper end.
    for (const [from, to] of [[at(1.5, 2.5), at(1.5, 0)], [at(1.5, -2.5), at(1.5, 0)], [at(long + 2), at(long)]] as const) { const end = goes(from, to); expect(end.story).toBe(0); expect(isOn(stairs, end)).toBe(false); }
    // An enemy has no story, and stays below.
    const imp = { ...at(-1.5), facing: 0 }; for (let i = 0; i < 60; i++) land.walk(imp, { dx: at(1).x - at(0).x, dz: at(1).z - at(0).z }); expect('story' in imp).toBe(false);
  });
  it.each([0, 1, 2, 3].flatMap(turn => [[turn, 0], [turn, 1]] as const))('goes on all around slanting stairs, also where they lie half a tile off from its floor, turn %i, line %i', (turn, line) => {
    const land = field(), stairs: Thing = { id: 1, kind: 'stairs', x: 20.5, z: 20.5, state: { turn, form: 1, tall: true } }, { long, wide } = sizeOf(stairs), at = (u: number, v = 0) => offFlight(stairs, u, v), up = land.on(1);
    let id = 2;
    land.putThing(stairs);
    const tiles = [...Array(13 * 13).keys()].map(i => ({ x: 14 + (i % 13), z: 14 + Math.floor(i / 13) })).filter(({ x, z }) => (x + z) % 2 === line);
    for (const { x, z } of tiles) land.putThing({ id: id++, kind: 'floor', x, z, state: { form: 1 } });
    // As people lay them: one after another, wherever there is room.
    for (let more = true; more;) { more = false; for (const { x, z } of tiles) if (planFor(up, [], 'floor', x, z, 1)) { land.putThing({ id: id++, kind: 'floor', x, z, state: { form: 1, story: 1 } }); more = true; } }
    const half = wide / 2;
    for (const [u, v] of [[long + 0.4, 0], [long + 0.4, half], [long - 0.4, half + 0.4], [long - 0.4, -half - 0.4], [1, half + 0.4], [1, -half - 0.4], [-0.5, 0]] as const) expect(up.canWalk(at(u, v).x, at(u, v).z), `${u}, ${v}`).toBe(true);
    const goes = (body: { x: number; z: number; facing: number; story: number }, to: { x: number; z: number }) => { for (let i = 0; i < 90 && Math.hypot(to.x - body.x, to.z - body.z) > 0.1; i++) { const far = Math.hypot(to.x - body.x, to.z - body.z); land.stride(body, { dx: (to.x - body.x) / far, dz: (to.z - body.z) / far }); } return body; };
    // Up, off the landing to either side, all the way around the opening, and nobody falls in.
    for (const side of [1, -1]) {
      const body = { ...at(-1), facing: 0, story: 0 };
      for (const [u, v] of [[long - 0.4, 0], [long - 0.4, side * (half + 0.5)], [-0.6, side * (half + 0.5)], [-0.6, 0]] as const) { goes(body, at(u, v)); expect(body.story).toBe(1); expect(Math.hypot(body.x - at(u, v).x, body.z - at(u, v).z), `${u}, ${v}`).toBeLessThan(0.15); }
      goes(body, at(1.5)); expect(body.story).toBe(1); expect(isOn(stairs, body)).toBe(false);
    }
    // What lies over the steps isn't drawn: two whole tiles of it, in quarters or as tiles that are left out.
    const shown = shownOf(withBelow(land.things.values())), over = [...up.ofKind('floor')].filter(t => t.state.story === 1), gone = over.reduce((n, t) => n + [...(shown.get(t.id) ?? '')].filter(d => d === '0').length, 0);
    expect(gone).toBe(over.some(t => shown.has(t.id)) ? 16 : 0);
  });
  it('has floors to the edge of the house below and never past it, whatever stands on them', () => {
    // A room of 4 by 4 with a slanting corner, open at one side, and a slanting wall in the middle of the story above.
    const things: Thing[] = [], add = (kind: ThingKind, x: number, z: number, state: Thing['state'] = {}) => { const t = { id: things.length + 1, kind, x, z, state }; things.push(t); return t; };
    for (let i = 0; i < 4; i++) { add('wall', 20.5 + i, 20, { turn: 0 }); add('wall', 20, 20.5 + i, { turn: 1 }); for (let j = 0; j < 4; j++) { add('floor', 20.5 + i, 20.5 + j); add('floor', 20.5 + i, 20.5 + j, { story: 1 }); } }
    const corner = add('wall', 23.5, 23.5, { form: 1, turn: 0 }); add('wall', 21.5, 21.5, { form: 1, turn: 1, story: 1 });
    const upstairs = floorParts(withBelow(things)).filter(p => p.wall.state.story === 1);
    expect(upstairs.map(p => [p.x, p.z, p.wall.id])).toEqual([[23, 23, corner.id]]);
    const land = field(); for (const t of things) land.putThing(t);
    for (const [x, z] of [[24.5, 21.5], [19.5, 21.5], [21.5, 19.5]] as const) expect(planFor(land.on(1), [], 'floor', x, z), `${x}, ${z}`).toBeNull();
    expect(planFor(land.on(1), [], 'floor', 21.5, 21.5, 0, 0, { style: 'oak', pane: false, up: false, gable: false, cut: '' })).not.toBeNull();
    expect([land.on(1).canWalk(23.3, 23.3), land.on(1).canWalk(23.8, 23.8), land.on(1).canWalk(21.1, 22.8)]).toEqual([true, false, true]);
  });
  it('ends at round walls below, also where a whole tile lies across one', () => {
    // A turned house whose four corners are small curves of 45 degrees, with straight floors on three stories. Without its first wall it isn't closed yet.
    const walls = [[3.5, -2.5, 4, 2], [0.5, 0.5, 4, 3], [1.5, -0.5, 1, 0], [2.5, -1.5, 1, 0], [4.5, -1.5, 1, 1], [5.5, -0.5, 1, 1], [6.5, 0.5, 4, 1], [5.5, 1.5, 1, 0], [4.5, 2.5, 1, 0], [3.5, 3.5, 4, 0], [2.5, 2.5, 1, 1], [1.5, 1.5, 1, 1]] as const;
    for (const open of [0, 1]) {
      const things: Thing[] = [], add = (kind: ThingKind, x: number, z: number, state: Thing['state']) => things.push({ id: things.length + 1, kind, x: x + 20, z: z + 20, state });
      for (const story of [0, 1, 2]) {
        if (story < 2) for (const [x, z, form, turn] of walls.slice(open)) add('wall', x, z, { form, turn, ...(story && { story }) });
        for (let x = 0.5; x < 7; x++) for (let z = -2.5; z < 4; z++) if (Math.abs(x - 3.5) + Math.abs(z - 0.5) < 3.1) add('floor', x, z, story ? { story } : {});
      }
      const parts = floorParts(withBelow(things)).filter(p => p.wall.state.story || !open);
      expect(parts).toHaveLength((12 - open) * (open ? 2 : 3));
      // Each fills the side where the middle of the house is.
      for (const { wall, across, x, z } of parts) expect(across, `${x}, ${z}`).toBe(formOf(wall.state) === 1 && isAcross(wall, { x: 23.5, z: 20.5 }));
    }
  });
  it('lays turned floors that are half a tile off in line, so that all stays covered and nobody gains by it', () => {
    join('Ada', 5);
    const adventure = room['adventure']!, me = [...adventure.players.values()][0]!, { land } = adventure, state = { form: 1, turn: 0 };
    // Two by two in one line, and two in the other that lie over their edge.
    const around = [...Array(900).keys()].map(i => ({ x: Math.round(me.x) + (i % 30) - 15, z: Math.round(me.z) + Math.floor(i / 30) - 15 })), cells = [[0, 0], [1, 1], [1, -1], [2, 0], [3, 0], [4, 1]] as const;
    const at = around.find(({ x, z }) => [-1, 0, 1, 2, 3, 4, 5].every(dx => [-2, -1, 0, 1, 2].every(dz => planFor(land, [], 'floor', x + dx, z + dz, 1))))!;
    for (const [x, z] of cells) adventure.add('floor', at.x + x, at.z + z, state);
    const spots = [...Array(400).keys()].map(i => ({ x: at.x - 2 + (i % 20) * 0.4 + 0.01, z: at.z - 3 + Math.floor(i / 20) * 0.3 + 0.02 })).filter(p => floorAt(land, p));
    straighten(adventure);
    const floors = adventure.thingsOf('floor');
    expect(new Set(floors.map(lineOf)).size).toBe(1);
    expect(spots.filter(p => !floorAt(land, p))).toEqual([]);
    expect(floors.filter(f => !f.state.spare).length).toBeLessThanOrEqual(cells.length);
    const ids = floors.map(f => f.id); straighten(adventure);
    expect(adventure.thingsOf('floor').map(f => f.id)).toEqual(ids);
  });
  it('is built by whoever stands on it, and stays while someone is up there', () => {
    const ada = join('Ada', 12), adventure = room['adventure']!, player = [...adventure.players.values()][0]!;
    for (let i = 0; i < 2; i++) ada.say({ t: 'ask', feature: 'testing', ask: { give: 'stone' } });
    const land = adventure.land, spot = [...Array(200).keys()].map(i => ({ x: player.x + (i % 20) * 0.5 - 5, z: player.z + Math.floor(i / 20) - 5 })).find(s => Math.hypot(s.x - player.x, s.z - player.z) < 4 && [0, 1, 2, 3].some(turn => planFor(land, [player], 'stairs', s.x, s.z, 0, turn)))!, turn = [0, 1, 2, 3].find(t => planFor(land, [player], 'stairs', spot.x, spot.z, 0, t))!;
    ada.ask({ build: 'stairs', ...spot, turn });
    const stairs = adventure.thingsOf('stairs')[0]!, top = offFlight(stairs, 3.5, 0);
    expect(stairs.state.tall).toBe(true);
    ada.ask({ build: 'wall', ...offFlight(stairs, 4, 0) }); // on the ground, and the floor above ends there
    Object.assign(player, offFlight(stairs, 2.7, 0), { story: 1 });
    ada.ask({ build: 'floor', ...top }); expect(adventure.thingsOf('floor')).toHaveLength(0);
    const low = adventure.add('floor', Math.floor(top.x) + 0.5, Math.floor(top.z) + 0.5);
    ada.ask({ build: 'floor', ...top }); ada.ask({ take: stairs.id });
    expect(adventure.thingsOf('floor').map(f => f.state.story)).toEqual([undefined, 1]);
    expect(adventure.thingsOf('stairs')).toHaveLength(1);
    // A floor far from everything has nothing to lie on.
    expect(planFor(land.on(1), [], 'floor', top.x + 3, top.z + 3)).toBeNull();
    const floor = adventure.thingsOf('floor')[1]!; ada.ask({ take: floor.id }); adventure.remove(low); Object.assign(player, { story: 0 }, offFlight(stairs, -0.5, 0)); ada.ask({ take: stairs.id });
    expect([adventure.thingsOf('floor').length, adventure.thingsOf('stairs').length]).toEqual([0, 0]);
    expect(ada.bag()).toMatchObject({ branch: 11, stone: 2 });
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
    const land = new Land(openStart(LANDS[WORLDS.prototype]())), { x: mx, z: mz } = ada.me, ways = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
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

describe('a wall in between', () => {
  const wall = (id: number, x: number, z: number, state = {}, kind: ThingKind = 'wall') => ({ id, kind, x, z, state: { turn: 0, form: 0, ...state } }) as Thing;
  it('keeps people from everything behind it, and from nothing beside it, whichever way it goes', () => {
    const land = field([['workbench', 10.5, 10.9], ['storage_chest', 13.5, 10.6]]), [bench, chest] = [land.things.get(1)!, land.things.get(2)!];
    const behind = { x: 10.5, z: 9.6 }, before = { x: 10.5, z: 12.2 };
    expect(land.reaches(behind, bench)).toBe(true);
    for (let i = 0; i < 6; i++) land.putThing(wall(20 + i, 8.5 + i, 10));
    expect([land.reaches(behind, bench), land.reaches(before, bench), land.reaches({ x: 13.5, z: 9.5 }, chest), land.reaches({ x: 13.5, z: 11.5 }, chest)]).toEqual([false, true, false, true]);
    land.putThing(wall(22, 10.5, 10, { open: false }, 'door'));
    const door = land.things.get(22)!;
    // The door itself works from both sides, also at a slant, but not around the corner of another wall.
    expect([land.reaches(behind, door), land.reaches({ x: 11.8, z: 10.4 }, door), land.reaches(behind, bench)]).toEqual([true, true, false]);
    land.putThing(wall(30, 11, 10.5, { turn: 1 }));
    expect(land.reaches({ x: 11.8, z: 10.4 }, door)).toBe(false);
    land.putThing({ ...door, state: { ...door.state, open: true } });
    expect(land.reaches(behind, bench)).toBe(true);
    for (const form of [1, 2]) {
      const slant = field([['storage_chest', 11.2, 11.2]]), one = slant.things.get(1)!;
      slant.putThing(wall(5, 10.5, 10.5, { form }));
      expect([slant.reaches({ x: 9.8, z: 9.8 }, one), slant.reaches({ x: 12, z: 12 }, one)]).toEqual([false, true]);
    }
  });
  it('is asked by the server too', () => {
    const { x, z } = join('Ana').me, put = (thing: Thing) => new AdventureSave(db).thing(thing);
    // A chest within reach of where she stands, and a wall right between them.
    const line = { x: Math.floor(x) + 0.5, z: Math.floor(z) + 1 }, chest = { x: line.x, z: line.z + 0.55 };
    for (const shut of [false, true]) {
      sqlite = new DatabaseSync(':memory:'); start(); put({ id: 9001, kind: 'storage_chest', ...chest, state: { stone: 1 } });
      if (shut) for (const dx of [-1, 0, 1]) put(wall(9010 + dx, line.x + dx, line.z));
      start();
      const bo = join('Bo', 0, false);
      bo.say({ t: 'use', id: 9001 }); bo.say({ t: 'ask', feature: 'storage', ask: { chest: 9001, take: 'stone', count: 1 } });
      expect(bo.bag().stone ?? 0).toBe(shut ? 0 : 1);
      expect(bo.heard.some(m => m.t === 'news' && m.feature === 'storage')).toBe(!shut);
    }
  });
});
