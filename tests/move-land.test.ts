// Moving a saved world to newer land.
import { isBloom } from '../src/rules/blooms';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cairnsSpot } from '../src/rules/features/cairns';
import { HOLLOW_FIRST, hollowness, NEAR, spotAt } from '../src/rules/hollow';
import { FURTHER } from '../src/rules/hollow-further';
import { WIDER_FIRST } from '../src/rules/hollow-wide';
import { Land } from '../src/rules/land';
import { CAMPS_EVENLY, CAMP_SITES } from '../src/rules/camps-land';
import { LANDS, STAYED, WORLDS, type LandName } from '../src/rules/lands';
import { tileAt } from '../src/rules/map';
import type { ServerMessage } from '../src/rules/protocol';
import { isGrownAnew } from '../src/rules/solid-areas';
import { thingInfo, type Thing, type ThingKind, type ThingState } from '../src/rules/things';
import { AdventureSave } from '../src/server/adventure-save';
import { goesOn, mayFollow, moveLand } from '../src/server/move-land';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { bringBack, keepCopy } from '../src/server/start-over';
import { WildSave } from '../src/server/wild-save';

const NAMES = Object.keys(LANDS) as LandName[];
let sqlite: DatabaseSync, now: number;
const db: Database = {
  run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[],
  together: work => { sqlite.exec('BEGIN'); try { work(); sqlite.exec('COMMIT'); } catch (error) { sqlite.exec('ROLLBACK'); throw error; } },
};
/** Starts the world as host-cloudflare.ts does. */
function start(land: LandName) {
  const wild = new WildSave(db, land), save = new Save(db), adventure = new AdventureSave(db);
  moveLand(db, goesOn(wild.land, land), wild, save, adventure);
  return { wild, save, adventure, room: new Room(LANDS[wild.land](), save, () => now, wild, { save: adventure, testing: true, random: () => 0.5 }) };
}
function welcome(room: Room, name: string) {
  const heard: ServerMessage[] = [];
  room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} }).message(JSON.stringify({ t: 'hello', name }));
  return heard.find(m => m.t === 'welcome')! as Extract<ServerMessage, { t: 'welcome' }>;
}
const everything = () => Object.fromEntries(['wild_land', 'wild_felled', 'wild_cleared', 'players', 'objects', 'adventure_things', 'adventure_bags', 'adventure_recipes', 'adventure_notes'].map(t => [t, db.run(`SELECT * FROM ${t}`)]));
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; });

describe('moving a saved world to the land with the Hollow', () => {
  const pool = spotAt(NEAR, -8.6, -2), vine = spotAt(NEAR, 4.4, 3.8), tree = LANDS['forest-2']().scenery.find(s => s.kind === 'hollowtree')!, oaks = LANDS['forest-1']().scenery.filter(s => s.kind === 'oak');
  const inside = oaks.find(s => hollowness(NEAR, s.x, s.z) === 1)!, outside = oaks.find(s => hollowness(NEAR, s.x, s.z) === 0)!;

  function lived() {
    const { wild, save, adventure } = start('forest-1'), put = (id: number, kind: ThingKind, x: number, z: number, state: ThingState = {}) => adventure.thing({ id, kind, x, z, state });
    wild.fell(inside.id); wild.fell(outside.id); wild.clear([[5, 255, 0]]);
    save.putPlayer('ada', { name: 'Ada', look: 2, ...pool, facing: 0 }, now); save.putPlayer('ben', { name: 'Ben', look: 3, x: 64, z: 64, facing: 0 }, now);
    save.addObject({ id: 1, kind: 'crate', x: Math.floor(tree.x), z: Math.floor(tree.z), by: 'Ada' }, now);
    put(5001, 'workbench', pool.x, pool.z); put(5002, 'pickup', vine.x, vine.z, { item: 'branch', gone: false, until: 0 }); put(5003, 'floor', Math.floor(pool.x) + 0.5, Math.floor(pool.z) + 0.5); put(5004, 'workbench', 66, 66);
    put(5005, 'workbench', outside.x + outside.radius + 0.1, outside.z);
    adventure.bag('ada', 'branch', 7); adventure.recipe('builders_wand'); adventure.note('gathering:stone', true);
  }

  it('can go back to the world from before the move, with a copy that is made only when it moves', () => {
    lived();
    const before = everything(), move = (land: LandName) => { const wild = new WildSave(db, land); moveLand(db, land, wild, new Save(db), new AdventureSave(db), undefined, () => keepCopy(db, now)); return wild.land; };
    expect(move('forest-1')).toBe('forest-1');
    expect(db.run("SELECT name FROM sqlite_master WHERE name = 'old_worlds'")).toEqual([]);
    expect(move('forest-2')).toBe('forest-2');
    expect(everything()).not.toEqual(before);
    expect(move('forest-2')).toBe('forest-2');
    expect(db.run('SELECT DISTINCT world FROM old_worlds')).toHaveLength(1);
    expect(bringBack(db, now)).toBeNull();
    expect(everything()).toEqual(before);
    expect(move('forest-1')).toBe('forest-1');
  });

  it('keeps bags, recipes, places, what was felled and everything people built', () => {
    lived();
    const before = everything(), { wild, room } = start('forest-2'), after = everything();
    expect(wild.land).toBe('forest-2');
    for (const table of ['players', 'objects'] as const) expect(after[table]).toEqual(before[table]);
    // Whoever knows the wand gets to know the workbench too.
    expect(after.adventure_recipes).toEqual([...before.adventure_recipes!, { recipe: 'storage_chest' }, { recipe: 'workbench' }]);
    // Glowcaps clear a little more ground around themselves.
    for (const { chunk, low, high } of before.wild_cleared!) { const now = after.wild_cleared!.find(r => r.chunk === chunk)!; expect([Number(now.low) & Number(low), Number(now.high) & Number(high)]).toEqual([Number(low) | 0, Number(high) | 0]); }
    expect(after.adventure_bags).toEqual(before.adventure_bags);
    expect(after.wild_felled).toEqual(expect.arrayContaining(before.wild_felled!));
    expect(after.adventure_notes).toEqual(expect.arrayContaining(before.adventure_notes!));
    const things = new Map(welcome(room, 'Ada').adventure!.things.map(t => [t.id, t]));
    for (const row of before.adventure_things!) expect(things.has(Number(row.id))).toBe(true);
    for (const [id, x, z] of [[5003, Math.floor(pool.x) + 0.5, Math.floor(pool.z) + 0.5], [5004, 66, 66], [5005, outside.x + outside.radius + 0.1, outside.z]] as const) expect(things.get(id)).toMatchObject({ x, z });
  });
  it('fells new trees where people built, and takes loose things out of the water and the vine', () => {
    lived();
    const { wild, adventure } = start('forest-2'), at = (id: number) => adventure.load().things.find(t => t.id === id) as Thing;
    expect(wild.changes().felled).toContain(tree.id);
    expect(tileAt(LANDS['forest-2'](), at(5001).x, at(5001).z)).not.toBe('water');
    expect(Math.hypot(at(5001).x - pool.x, at(5001).z - pool.z)).toBeLessThan(6);
    expect(Math.hypot(at(5002).x - vine.x, at(5002).z - vine.z)).toBeGreaterThan(0.4);
  });
  it('puts someone who stood where a pool is now on dry land, and grows glowcaps', () => {
    lived();
    const { players, adventure, wild } = welcome(start('forest-2').room, 'Ada');
    expect(wild!.land).toBe('forest-2');
    expect(tileAt(LANDS['forest-2'](), players[0]!.x, players[0]!.z)).not.toBe('water');
    expect(adventure!.things.filter(t => t.kind === 'pickup' && t.state.item === 'glowcap').length).toBeGreaterThan(8);
    expect(adventure!.bag).toEqual({ branch: 7 });
  });
  it('happens once, and stays with the new land when the code goes back', () => {
    lived();
    start('forest-2');
    const once = everything();
    start('forest-2');
    expect(everything()).toEqual(once);
    expect(start('forest-1').wild.land).toBe('forest-2');
    expect(everything()).toEqual(once);
  });
  it('leaves the save as it was when anything goes wrong', () => {
    lived();
    const before = everything(), wild = new WildSave(db, 'forest-2'), save = new Save(db), adventure = new AdventureSave(db), quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(adventure, 'thing').mockImplementation(() => { throw new Error('No room'); });
    moveLand(db, 'forest-2', wild, save, adventure);
    expect(quiet).toHaveBeenCalled(); quiet.mockRestore();
    expect(wild.land).toBe('forest-1');
    expect(everything()).toEqual(before);
  });
  it('moves to the wider forest with everything people made, and takes the Hollow along to where it is now', () => {
    const { save, adventure, wild } = start('forest-12'), before = LANDS['forest-12'](), map = LANDS['forest-13'](), old = new Map(before.scenery.map(s => [s.id, s])), land = new Land(map), by = FURTHER;
    const isMoved = ({ id }: { id: number }) => id >= HOLLOW_FIRST && id < 120_000;
    expect(new Set(map.scenery.map(s => s.id)).size).toBe(map.scenery.length);
    for (const s of map.scenery) { const was = old.get(s.id); if (was) expect(s).toMatchObject({ kind: was.kind, x: isMoved(s) ? expect.closeTo(was.x + by.x, 9) : was.x, z: isMoved(s) ? expect.closeTo(was.z + by.z, 9) : was.z, size: was.size }); else expect(isMoved(s) || s.id >= WIDER_FIRST || s.look === undefined).toBe(true); }
    expect(map.spawn).toEqual(before.spawn);
    const has = new Map(map.scenery.map(s => [s.id, s])), green = before.scenery.find(s => s.id >= 120_000 && s.id < 121_000 && has.has(s.id))!, purple = before.scenery.find(s => s.kind === 'hollowtree' && has.has(s.id))!;
    const tree = map.scenery.find(s => s.id >= WIDER_FIRST && s.kind === 'hollowtree' && s.x < before.size && s.z < before.size)!, pool = [[-14, -34], [-49, -4]].map(([right, up]) => spotAt(map.wild!.hollowWider!, right!, up!)).find(({ x, z }) => new Land(before).isFree(x, z))!;
    expect(tileAt(map, pool.x, pool.z)).toBe('water');
    save.putPlayer('ada', { name: 'Ada', look: 2, ...pool, facing: 0 }, now);
    adventure.thing({ id: 7001, kind: 'floor', x: Math.floor(tree.x) + 0.5, z: Math.floor(tree.z) + 0.5, state: {} });
    adventure.thing({ id: 7002, kind: 'loot', ...pool, state: { item: 'branch', count: 3 } });
    adventure.bag('ada', 'branch', 7);
    wild.fell(green.id); wild.fell(purple.id);
    const grows = (t: Thing) => t.kind === 'pickup' && (t.state.item === 'glowcap' || t.state.item === 'golden_acorn'), was = new AdventureSave(db).load().things, then = everything(), after = start('forest-13'), is = everything();
    expect(after.wild.land).toBe('forest-13');
    for (const table of ['players', 'objects', 'adventure_bags', 'adventure_recipes']) expect(is[table]).toEqual(then[table]);
    const things = after.adventure.load().things, byId = new Map(things.map(t => [t.id, t])), loot = byId.get(7002)!, cairns = cairnsSpot(map)!;
    const goes = (t: Thing) => t.kind === 'cairns' || t.kind === 'cairn_slab' || (t.kind === 'chest' && t.state.recipe === 'thorn_sword');
    expect(was.filter(goes).length).toBeGreaterThan(1);
    for (const t of was) if (goes(t)) { expect(byId.get(t.id)!.x).toBeCloseTo(t.x + by.x, 6); expect(byId.get(t.id)!.z).toBeCloseTo(t.z + by.z, 6); }
    expect(things.find(t => t.kind === 'cairns')).toMatchObject({ x: expect.closeTo(cairns.x, 6), z: expect.closeTo(cairns.z, 6) });
    // Something loose may have to make way for a tree or a pond. Nothing is lost.
    for (const t of was) if (!grows(t) && !goes(t) && t.id !== 7002) { const now = byId.get(t.id)!; expect(now.kind).toBe(t.kind); if (now.x !== t.x || now.z !== t.z) expect(new Land(map).isFree(t.x, t.z)).toBe(false); }
    const wild13 = map.wild!;
    for (const item of ['glowcap', 'golden_acorn']) { const all = things.filter(t => t.kind === 'pickup' && t.state.item === item && (item === 'glowcap' || wild13.hollow!(t.x, t.z) > 0)); expect(all.length).toBeGreaterThan(4); for (const t of all) expect(wild13.hollow!(t.x, t.z)).toBeGreaterThan(0.3); }
    expect(land.isFree(loot.x, loot.z)).toBe(true);
    const { felled } = after.wild.changes();
    expect([...felled]).toEqual(expect.arrayContaining([green.id, tree.id])); expect([...felled]).not.toContain(purple.id);
    const { you, players } = welcome(after.room, 'Ada') as unknown as { you: number; players: { id: number; x: number; z: number }[] }, ada = players.find(p => p.id === you)!;
    expect(land.isFree(ada.x, ada.z)).toBe(true);
  });
});

// The live game moves over several lands at once, and test copies over fewer. A new land is tried here by itself.
const PLAYED = (Object.keys(LANDS) as LandName[]).filter(name => name === 'gear-1' || Number(name.split('-')[1]) >= 12), newest = (from: LandName) => (from.startsWith('gear') ? WORLDS.gear : WORLDS.prototype);
it.each(PLAYED.filter(from => mayFollow(from, newest(from))))('a world on %s moves to the newest land with everything people have', from => {
  const { save, adventure, wild } = start(from), before = LANDS[from](), { x, z } = before.spawn, old = new Land(before);
  const free = Array.from({ length: 900 }, (_, i) => ({ x: Math.floor(x) - 14.5 + (i % 30), z: Math.floor(z) - 14.5 + Math.floor(i / 30) })).filter(p => old.isFree(p.x, p.z, 0.7));
  expect(free.length).toBeGreaterThan(50);
  const kinds = ['workbench', 'floor', 'storage_chest', 'gem_plant'] as const;
  kinds.forEach((kind, i) => adventure.thing({ id: 50_001 + i, kind, ...free[i * 9]!, state: thingInfo(kind).state ?? {} }));
  adventure.thing({ id: 50_009, kind: 'loot', ...free.at(-1)!, state: { item: 'glow_gem', count: 3 } });
  save.putPlayer('ada', { name: 'Ada', look: 2, ...free[20]!, facing: 0 }, now); save.putPlayer('ben', { name: 'Ben', look: 3, ...before.boss!, facing: 0 }, now);
  save.addObject({ id: 1, kind: 'crate', x: Math.floor(free[40]!.x), z: Math.floor(free[40]!.z), by: 'Ada' }, now);
  adventure.bag('ada', 'branch', 7); adventure.recipe('thorn_sword'); adventure.note('puzzle:fence', '1 2 3');
  wild.fell(before.scenery.find(s => s.kind === 'oak')!.id);
  const then = everything(), after = start(newest(from)), is = everything(), things = new Map(after.adventure.load().things.map(t => [t.id, t]));
  expect(after.wild.land).toBe(newest(from));
  for (const table of ['players', 'objects', 'adventure_bags']) expect(is[table]).toEqual(then[table]);
  for (const table of ['adventure_recipes', 'wild_felled']) expect(is[table]).toEqual(expect.arrayContaining(then[table]!));
  expect(is.adventure_notes).toContainEqual({ key: 'puzzle:fence', value: '"1 2 3"' });
  kinds.forEach((kind, i) => expect(things.get(50_001 + i)).toMatchObject({ kind, ...free[i * 9]! }));
  expect(things.get(50_009)).toMatchObject({ kind: 'loot', state: { item: 'glow_gem', count: 3 } });
  const land = new Land(LANDS[newest(from)](), [], after.wild.changes());
  for (const name of ['Ada', 'Ben']) { const { you, players } = welcome(after.room, name), me = players.find(p => p.id === you)!; expect(land.isFree(me.x, me.z), name).toBe(true); }
});

it('brings a base ashore in one piece where the land ends in the sea now, and leaves the others', () => {
  const { adventure } = start('wide-5'), put = (id: number, kind: ThingKind, x: number, z: number, state: ThingState = {}) => adventure.thing({ id, kind, x, z, state });
  put(9001, 'floor', 350.5, 40.5); put(9002, 'wall', 350, 40.5, { turn: 1 }); put(9003, 'storage_chest', 351.5, 40.5); put(9004, 'floor', 480.5, 90.5); put(9005, 'workbench', 354, 60);
  const next = start('wide-6'), at = (id: number) => next.adventure.load().things.find(t => t.id === id)!, { land } = LANDS['wide-6']().wild!.coast!;
  expect(land(350.5, 40.5)).toBeLessThan(0);
  const by = { x: at(9001).x - 350.5, z: at(9001).z - 40.5 };
  expect(at(9002)).toMatchObject({ x: 350 + by.x, z: 40.5 + by.z }); expect(at(9003)).toMatchObject({ x: 351.5 + by.x, z: 40.5 + by.z });
  expect(at(9004)).toMatchObject({ x: 480.5, z: 90.5 });
  for (const { x, z, kind } of next.adventure.load().things) if (x > 0 && z > 0) expect(land(x, z), kind).toBeGreaterThan(0);
}, 60_000);

it('a world from before the camps got land of their own stays as it is, with what people built where they are in new ones', () => {
  expect(NAMES.filter(n => n.startsWith('divided-')).map(n => goesOn(n, WORLDS.divided))).toEqual(NAMES.filter(n => n.startsWith('divided-')).map(() => STAYED));
  expect(goesOn(WORLDS.divided, WORLDS.divided)).toBe(WORLDS.divided);
  const site = CAMP_SITES[0]!, first = start(STAYED);
  first.adventure.thing({ id: 90_001, kind: 'workbench', x: site.x, z: site.z, state: {} });
  const land = db.run('SELECT * FROM wild_land'), things = db.run('SELECT * FROM adventure_things ORDER BY 1');
  const { wild } = start(WORLDS.divided);
  expect(wild.land).toBe(STAYED); expect(db.run('SELECT * FROM wild_land')).toEqual(land);
  const after = db.run('SELECT * FROM adventure_things ORDER BY 1');
  for (const thing of things) expect(after).toContainEqual(thing);
  expect(after).toHaveLength(things.length);
}, 120_000);
it('a world with camps stays on its own land, with what people built where newer ones have a camp', () => {
  const site = CAMP_SITES.find(s => s.id === 'beds')!;
  for (const name of ['camped-2', 'camped-3', 'camped-4', 'camped-7'] as const) expect(goesOn(name, WORLDS.divided)).toBe(name);
  const first = start('camped-4');
  first.adventure.thing({ id: 90_001, kind: 'storage_chest', x: site.x, z: site.z, state: {} });
  const next = start(goesOn('camped-4', WORLDS.divided));
  expect(next.wild.land).toBe('camped-4'); expect(next.adventure.load().things.find(t => t.id === 90_001)).toMatchObject({ x: site.x, z: site.z });
  // Each still has its own camps, and people get in.
  for (const [name, camps] of [['camped-3', 11], ['camped-4', 15]] as const) { const map = LANDS[name](); expect(map.camps).toHaveLength(camps); if (name === 'camped-4') expect(map.camps!.find(s => s.id === 'beds')!.x).toBe(519); }
}, 120_000);
it.each([['divided-13', 'divided-16'], ['camped-10', 'camped-35']] as const)('a world on %s goes to %s, and nothing large grows into what people built there', (from, to) => {
  expect(goesOn(from, WORLDS.divided)).toBe(to);
  const first = { wild: new WildSave(db, from), save: new Save(db), adventure: new AdventureSave(db) }, old = new Land(LANDS[from]()), fresh = LANDS[to]().scenery.filter(s => s.kind === 'grand' && isGrownAnew(s) && old.isFree(s.x, s.z, 0.7)).slice(0, 40);
  expect(fresh.length).toBeGreaterThan(20);
  fresh.forEach(({ x, z }, i) => first.adventure.thing({ id: 90_001 + i, kind: 'workbench', x, z, state: {} }));
  const next = start(goesOn(from, WORLDS.divided)), { things } = next.adventure.load(), land = new Land(LANDS[to](), [], next.wild.changes());
  expect(next.wild.land).toBe(to);
  expect(fresh.filter(({ x, z }, i) => { const t = things.find(t => t.id === 90_001 + i); return t?.x !== x || t.z !== z || !land.isFree(x, z); })).toEqual([]);
}, 120_000);
it('takes a camp along that stands elsewhere now, and leaves what people built where it goes and where it was', () => {
  for (const from of ['camped-10', 'camped-12', 'camped-20', 'camped-23', 'camped-32', 'camped-34'] as const) expect(goesOn(from, WORLDS.divided)).toBe('camped-35');
  // The homelands are only for new worlds.
  expect(goesOn('camped-35', WORLDS.divided)).toBe('camped-35');
  // Its homes of enemies are elsewhere on the newest land, so a world there stays.
  expect(goesOn('camped-40', WORLDS.divided)).toBe('camped-40');
  const old = LANDS['camped-34'](), was = old.camps!.find(s => s.id === 'quiet')!, is = CAMPS_EVENLY.find(s => s.id === 'quiet')!, first = { wild: new WildSave(db, 'camped-34'), save: new Save(db), adventure: new AdventureSave(db) };
  const begun = new Room(old, first.save, () => now, first.wild, { save: first.adventure, testing: true, gear: true, intro: true, random: () => 0.5 }), ofCamp = (things: readonly Thing[], id: string) => things.filter(t => t.state.camp === id);
  expect(begun).toBeDefined();
  const before = first.adventure.load().things, stood = ofCamp(before, 'quiet');
  expect(stood.length).toBeGreaterThan(20);
  const mine = [{ id: 990_001, x: is.x + 2.5, z: is.z + 1.5 }, { id: 990_002, x: was.x + 1.5, z: was.z - 1.5 }];
  for (const t of mine) first.adventure.thing({ ...t, kind: 'storage_chest', state: {} });
  const rock = old.scenery.find(s => s.id >= 2_000_000 && s.id < 2_001_000 && s.shape !== undefined)!;
  first.wild.fell(rock.id);
  const { wild, save, adventure } = start(WORLDS.divided);
  expect(wild.land).toBe('camped-35'); expect(wild.changes().felled).not.toContain(rock.id);
  expect(ofCamp(adventure.load().things, 'quiet')).toEqual([]);
  expect(new Room(LANDS['camped-35'](), save, () => now, wild, { save: adventure, testing: true, gear: true, intro: true, random: () => 0.5 })).toBeDefined();
  const after = adventure.load().things, moved = ofCamp(after, 'quiet');
  expect(moved).toHaveLength(stood.length);
  expect(moved.every(t => Math.hypot(t.x - is.x, t.z - is.z) < 40)).toBe(true);
  for (const t of mine) expect(after.find(a => a.id === t.id)).toMatchObject({ kind: 'storage_chest', x: t.x, z: t.z });
  // The other camps stay as they were.
  expect(ofCamp(after, 'beds')).toEqual(ofCamp(before, 'beds'));
}, 120_000);
it.each([['divided-14', 'divided-16'], ['camped-20', 'camped-35'], ['camped-23', 'camped-35']] as const)('a base on %s where the Boulder Brook now comes in from the sea goes beside it in one piece', (from, to) => {
  new WildSave(db, from); new Save(db); const before = new AdventureSave(db), put = (id: number, kind: ThingKind, x: number, z: number, state: ThingState = {}) => before.thing({ id, kind, x, z, state });
  put(90_001, 'floor', 337.5, 672.5); put(90_002, 'wall', 337, 672.5, { turn: 1 }); put(90_003, 'storage_chest', 338.5, 673.5); put(90_004, 'floor', 480.5, 90.5);
  const next = start(goesOn(from, WORLDS.divided)), { things } = next.adventure.load(), at = (id: number) => things.find(t => t.id === id)!, map = LANDS[to](), by = { x: at(90_001).x - 337.5, z: at(90_001).z - 672.5 };
  expect(next.wild.land).toBe(to); expect(map.wild!.shore(337.5, 672.5)).toBeLessThan(0);
  expect(at(90_002)).toMatchObject({ x: 337 + by.x, z: 672.5 + by.z }); expect(at(90_003)).toMatchObject({ x: 338.5 + by.x, z: 673.5 + by.z }); expect(at(90_004)).toMatchObject({ x: 480.5, z: 90.5 });
  for (const id of [90_001, 90_002, 90_003]) expect(map.wild!.shore(at(id).x, at(id).z)).toBeGreaterThan(0);
}, 120_000);
it('takes bases, puzzles, people and their homes along where the start plateau grew, and leaves what is elsewhere', () => {
  const { adventure, save } = start('divided-8'), put = (id: number, kind: ThingKind, x: number, z: number, state: ThingState = {}) => adventure.thing({ id, kind, x, z, state });
  put(90_001, 'floor', 60.5, 162.5); put(90_002, 'wall', 60, 162.5, { turn: 1 }); put(90_003, 'storage_chest', 62.5, 163.5); put(90_004, 'floor', 480.5, 90.5);
  save.putPlayer('ada', { name: 'Ada', look: 2, x: 60.5, z: 161.5, facing: 0 }, now); adventure.note('home:ada', { x: 60, z: 160 });
  const next = start('divided-9'), { things, notes } = next.adventure.load(), at = (id: number) => things.find(t => t.id === id)!, map = LANDS['divided-9'](), by = { x: at(90_001).x - 60.5, z: at(90_001).z - 162.5 };
  expect(Math.hypot(by.x, by.z)).toBeGreaterThan(20); expect([by.x % 1, by.z % 1].map(Math.abs)).toEqual([0, 0]);
  expect(at(90_002)).toMatchObject({ x: 60 + by.x, z: 162.5 + by.z }); expect(at(90_003)).toMatchObject({ x: 62.5 + by.x, z: 163.5 + by.z }); expect(at(90_004)).toMatchObject({ x: 480.5, z: 90.5 });
  const ada = next.save.player('ada')!, home = notes.find(([key]) => key === 'home:ada')![1] as { x: number; z: number };
  for (const spot of [ada, home]) { expect(Math.hypot(spot.x - at(90_001).x, spot.z - at(90_001).z)).toBeLessThan(5); expect(map.wild!.coast!.land(spot.x, spot.z)).toBeGreaterThan(0); }
}, 60_000);

it('lets no wide flower grow into what people built between the tall ones, and leaves all of it where it was', () => {
  const map = LANDS['divided-10'](), wide = map.scenery.find(s => isBloom(s) && s.id === 998_000)!, x = Math.floor(wide.x) + 0.5, z = Math.floor(wide.z) + 0.5;
  const { adventure } = start('divided-9'), put = (id: number, kind: ThingKind, x: number, z: number) => adventure.thing({ id, kind, x, z, state: {} });
  put(90_001, 'floor', x, z); put(90_002, 'storage_chest', x + 1, z);
  const next = start('divided-10'), things = next.adventure.load().things, land = new Land(map, [], next.wild.changes());
  expect(things.find(t => t.id === 90_001)).toMatchObject({ x, z }); expect(things.find(t => t.id === 90_002)).toMatchObject({ x: x + 1, z });
  expect(land.isFree(x, z)).toBe(true);
  expect(map.scenery.filter(s => isBloom(s) && land.felled.has(s.id)).length).toBeLessThan(5);
}, 60_000);
