// Moving a saved world to land with the Mushroom Hollow in it.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cairnsSpot } from '../src/rules/features/cairns';
import { FAR, HOLLOW_FIRST, hollowness, NEAR, placesIn, spotAt } from '../src/rules/hollow';
import { BEYOND_FIRST } from '../src/rules/hollow-beyond';
import { FURTHER } from '../src/rules/hollow-further';
import { WIDER_FIRST } from '../src/rules/hollow-wide';
import { Land } from '../src/rules/land';
import { GATE } from '../src/rules/mountain';
import { LANDS, type LandName } from '../src/rules/lands';
import { tileAt } from '../src/rules/map';
import type { ServerMessage } from '../src/rules/protocol';
import type { Thing, ThingKind, ThingState } from '../src/rules/things';
import { AdventureSave } from '../src/server/adventure-save';
import { moveLand } from '../src/server/move-land';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

let sqlite: DatabaseSync, now: number;
const db: Database = {
  run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[],
  together: work => { sqlite.exec('BEGIN'); try { work(); sqlite.exec('COMMIT'); } catch (error) { sqlite.exec('ROLLBACK'); throw error; } },
};
/** Starts the world as host-cloudflare.ts does. */
function start(land: LandName) {
  const wild = new WildSave(db, land), save = new Save(db), adventure = new AdventureSave(db);
  moveLand(db, land, wild, save, adventure);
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

  it('keeps bags, recipes, places, what was felled and everything people built', () => {
    lived();
    const before = everything(), { wild, room } = start('forest-2'), after = everything();
    expect(wild.land).toBe('forest-2');
    for (const table of ['players', 'objects'] as const) expect(after[table]).toEqual(before[table]);
    // Whoever knows the wand gets to know the workbench too.
    expect(after.adventure_recipes).toEqual([...before.adventure_recipes!, { recipe: 'workbench' }]);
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
  it.each(['forest-1', 'forest-2'] as const)('moves on from %s to the land with the clearing, and fells its oaks where people built', from => {
    const { save } = start(from), before = new Set(LANDS[from]().scenery.map(t => t.id)), oak = LANDS['forest-3']().scenery.find(t => t.kind === 'oak' && !before.has(t.id))!;
    save.addObject({ id: 1, kind: 'crate', x: Math.floor(oak.x), z: Math.floor(oak.z), by: 'Ada' }, now);
    const { wild } = start('forest-3');
    expect(wild.land).toBe('forest-3');
    expect(wild.changes().felled).toContain(oak.id);
  });
  it.each(['forest-2', 'forest-3'] as const)('takes the Hollow of %s along to its new place, and leaves what people built', from => {
    const first = start(from), things = () => new AdventureSave(db).load().things, one = (kind: ThingKind) => things().filter(t => t.kind === kind), stone = one('cairns')[0]!, slabs = one('cairn_slab').length;
    const near = placesIn(NEAR), there = cairnsSpot(LANDS['forest-4']())!, oak = LANDS['forest-1']().scenery.find(s => s.kind === 'oak' && hollowness(NEAR, s.x, s.z) === 1)!, felled = LANDS[from]().scenery.find(s => s.kind === 'hollowtree')!;
    first.adventure.thing({ ...stone, state: { ...stone.state, step: 1, moves: '012' } });
    first.adventure.thing({ id: 7001, kind: 'workbench', x: near.boss.x, z: near.boss.z, state: {} }); first.adventure.thing({ id: 7002, kind: 'workbench', x: oak.x, z: oak.z, state: {} });
    first.wild.fell(felled.id); first.adventure.bag('ada', 'glowcap', 3);
    const { wild } = start('forest-4');
    expect(wild.land).toBe('forest-4');
    expect(one('cairns')).toHaveLength(1);
    expect(one('cairns')[0]!.x).toBeCloseTo(there.x, 6); expect(one('cairns')[0]!.z).toBeCloseTo(there.z, 6);
    expect(one('cairns')[0]!.state).toMatchObject({ step: 1, moves: '012' });
    expect(one('cairn_slab')).toHaveLength(slabs);
    for (const slab of one('cairn_slab')) expect(Math.hypot(slab.x - there.x, slab.z - there.z)).toBeLessThan(4);
    const chests = one('chest').filter(t => t.state.recipe === 'thorn_sword'), chest = placesIn(FAR).chest;
    expect(chests).toHaveLength(1);
    expect(Math.hypot(chests[0]!.x - chest.x, chests[0]!.z - chest.z)).toBeLessThan(0.01);
    const caps = one('pickup').filter(t => t.state.item === 'glowcap');
    expect(caps.length).toBeGreaterThan(8);
    for (const cap of caps) expect(hollowness(FAR, cap.x, cap.z)).toBeGreaterThan(0.5);
    // No lake comes back where people may have built.
    const after = new Land(LANDS['forest-4'](), [], wild.changes()), was = LANDS[from]();
    was.tiles.forEach((tile, i) => { const x = (i % was.size) + 0.5, z = Math.floor(i / was.size) + 0.5; if (tile === 'grass' && hollowness(NEAR, x, z) > 0) expect(after.map.tiles[Math.floor(z) * after.map.size + Math.floor(x)]).not.toBe('water'); });
    // The forest grows back in the old place, but not where somebody built.
    for (const id of [7001, 7002]) expect(things().find(t => t.id === id)).toMatchObject(id === 7001 ? { x: near.boss.x, z: near.boss.z } : { x: oak.x, z: oak.z });
    expect(wild.changes().felled).toContain(oak.id);
    expect(wild.changes().felled.filter(id => id >= HOLLOW_FIRST)).toEqual([]);
    expect(db.run('SELECT count FROM adventure_bags')).toMatchObject([{ count: 3 }]);
  });
  it('adds the path to the Hollow without moving anything', () => {
    const { save, adventure, wild } = start('forest-4'), felled = LANDS['forest-4']().scenery.find(s => s.kind === 'hollowtree')!;
    save.addObject({ id: 1, kind: 'crate', x: 73, z: 80, by: 'Ada' }, now);
    adventure.thing({ id: 7001, kind: 'workbench', x: 91.6, z: 83.6, state: {} });
    wild.fell(felled.id);
    const before = new AdventureSave(db).load().things, changes = wild.changes(), after = start('forest-5');
    expect(after.wild.land).toBe('forest-5');
    expect(after.wild.changes()).toEqual(changes);
    expect(after.save.objects()).toMatchObject([{ x: 73, z: 80 }]);
    const things = new Map(after.adventure.load().things.map(t => [t.id, t]));
    for (const thing of before) expect(things.get(thing.id)).toMatchObject({ kind: thing.kind, x: thing.x, z: thing.z });
  });
  it('makes the Hollow bigger around what is there, with glowcaps in the new part too', () => {
    const { save, adventure, wild } = start('forest-5'), felled = LANDS['forest-5']().scenery.find(s => s.kind === 'hollowtree')!, tree = LANDS['forest-6']().scenery.find(s => s.id >= BEYOND_FIRST && s.kind === 'hollowtree')!;
    save.addObject({ id: 1, kind: 'crate', x: 73, z: 80, by: 'Ada' }, now);
    adventure.thing({ id: 7001, kind: 'workbench', x: tree.x, z: tree.z, state: {} });
    adventure.thing({ id: 7002, kind: 'pickup', x: 60, z: 70, state: { item: 'glowcap', gone: false, until: 0 } });
    wild.fell(felled.id); wild.clear([[5, 255, 0]]);
    const isCap = (t: Thing) => t.kind === 'pickup' && t.state.item === 'glowcap', before = new AdventureSave(db).load().things, cleared = wild.changes().cleared, after = start('forest-6');
    expect(after.wild.land).toBe('forest-6');
    expect(after.wild.changes().felled.toSorted()).toEqual([felled.id, tree.id].toSorted());
    expect(after.wild.changes().cleared).toEqual(expect.arrayContaining(cleared.filter(c => c[0] === 5)));
    const things = after.adventure.load().things, byId = new Map(things.map(t => [t.id, t]));
    for (const thing of before) if (!isCap(thing) || thing.id === 7002) expect(byId.get(thing.id)).toMatchObject({ kind: thing.kind, x: thing.x, z: thing.z });
    const caps = things.filter(isCap), was = before.filter(isCap);
    expect(caps.length).toBeGreaterThan(was.length + 8);
    expect(new Set(caps.map(c => `${c.x},${c.z}`)).size).toBe(caps.length);
  });
  it("opens up the Wartlock's arena without moving or losing anything", () => {
    const { save, adventure, wild } = start('forest-6'), before = LANDS['forest-6'](), map = LANDS['forest-7'](), arena = map.arena!, stays = new Map(map.scenery.map(s => [s.id, s]));
    const gone = before.scenery.filter(s => !stays.has(s.id)), known = new Set(before.scenery.map(s => s.id));
    expect(gone.length).toBeGreaterThan(4); expect(gone.length).toBeLessThan(12);
    for (const s of map.scenery) expect(known.has(s.id)).toBe(true);
    expect(map.tiles).toEqual(before.tiles);
    const x = Math.floor(arena.x), z = Math.floor(arena.z);
    save.addObject({ id: 1, kind: 'crate', x, z, by: 'Ada' }, now);
    adventure.thing({ id: 7001, kind: 'wall', x: x + 2.5, z: z + 1, state: { turn: 0 } });
    adventure.thing({ id: 7002, kind: 'workbench', x: x - 1.4, z: z + 0.6, state: {} });
    adventure.thing({ id: 7003, kind: 'loot', x: x + 0.3, z: z + 3.2, state: { item: 'branch', count: 2, placed: true } });
    adventure.bag('ada', 'branch', 7);
    // One tree that somebody felled and that is gone now, and one that stays.
    const kept = map.scenery.find(s => s.kind === 'hollowtree')!;
    wild.fell(gone.find(s => s.kind === 'hollowtree')!.id); wild.fell(kept.id);
    const was = everything(), after = start('forest-7'), is = everything();
    expect(after.wild.land).toBe('forest-7');
    for (const table of ['players', 'objects', 'adventure_things', 'adventure_bags', 'adventure_recipes', 'adventure_notes', 'wild_felled', 'wild_cleared']) expect(is[table]).toEqual(was[table]);
    expect(welcome(after.room, 'Ada').adventure!.things.map(t => t.id)).toEqual(expect.arrayContaining([7001, 7002, 7003]));
  });
  it('moves to the redrawn land with everything people made, and nothing loose ends up in a new pond', () => {
    const { save, adventure, wild } = start('forest-7'), before = LANDS['forest-7'](), map = LANDS['forest-8'](), old = new Map(before.scenery.map(s => [s.id, s])), land = new Land(map);
    for (const s of map.scenery) { const was = old.get(s.id); if (was) expect(s).toEqual(was); else expect(s.id).toBeGreaterThanOrEqual(120_000); }
    const added = map.scenery.find(s => s.id >= 120_000)!, was = new Land(before), pond = { x: 53, z: 75 };
    expect(was.isFree(pond.x, pond.z)).toBe(true); expect(tileAt(map, pond.x, pond.z)).toBe('water');
    save.putPlayer('ada', { name: 'Ada', look: 2, ...pond, facing: 0 }, now);
    save.addObject({ id: 1, kind: 'crate', x: 66, z: 70, by: 'Ada' }, now);
    adventure.thing({ id: 7001, kind: 'workbench', ...pond, state: {} });
    adventure.thing({ id: 7002, kind: 'floor', x: added.x, z: added.z, state: {} });
    adventure.thing({ id: 7003, kind: 'storage_chest', x: 66.5, z: 72.5, state: {} });
    adventure.bag('ada', 'branch', 7);
    const removed = before.scenery.find(s => s.kind === 'oak' && !map.scenery.some(t => t.id === s.id))!, kept = map.scenery.find(s => s.kind === 'oak' && old.has(s.id))!;
    wild.fell(removed.id); wild.fell(kept.id);
    const then = everything(), after = start('forest-8'), is = everything();
    expect(after.wild.land).toBe('forest-8');
    for (const table of ['players', 'objects', 'adventure_bags', 'adventure_recipes', 'adventure_notes']) expect(is[table]).toEqual(then[table]);
    const things = after.adventure.load().things, bench = things.find(t => t.id === 7001)!;
    expect(things.length).toBe(then.adventure_things!.length);
    expect(land.isFree(bench.x, bench.z)).toBe(true);
    expect(things.find(t => t.id === 7003)).toMatchObject({ x: 66.5, z: 72.5 });
    expect(after.wild.changes().felled).toEqual(expect.arrayContaining([kept.id, added.id]));
    const { you, players } = welcome(after.room, 'Ada') as unknown as { you: number; players: { id: number; x: number; z: number }[] }, ada = players.find(p => p.id === you)!;
    expect(tileAt(map, ada.x, ada.z)).not.toBe('water');
  });
  it('moves to the land with rocks by the water, and leaves out those where people built', () => {
    const { save, adventure } = start('forest-8'), before = LANDS['forest-8'](), map = LANDS['forest-9'](), rocks = map.scenery.filter(s => s.id >= 130_000), land = new Land(map);
    expect(map.scenery.filter(s => s.id < 130_000)).toEqual(before.scenery); expect(map.tiles).toEqual(before.tiles); expect(rocks.length).toBeGreaterThan(50);
    const was = new Land(before), [built, under] = rocks.filter(s => was.isFree(s.x, s.z)) as [typeof rocks[0], typeof rocks[0]];
    save.putPlayer('ada', { name: 'Ada', look: 2, x: under.x, z: under.z, facing: 0 }, now);
    adventure.thing({ id: 7001, kind: 'floor', x: Math.floor(built.x) + 0.5, z: Math.floor(built.z) + 0.5, state: {} });
    adventure.thing({ id: 7002, kind: 'loot', x: under.x, z: under.z, state: { item: 'branch', count: 3 } });
    const then = everything(), after = start('forest-9'), is = everything(), loot = after.adventure.load().things.find(t => t.id === 7002)!;
    expect(after.wild.land).toBe('forest-9');
    for (const table of ['players', 'objects', 'adventure_bags', 'adventure_recipes', 'adventure_notes']) expect(is[table]).toEqual(then[table]);
    expect(is.adventure_things!.length).toBe(then.adventure_things!.length);
    expect(after.wild.changes().felled).toContain(built.id); expect(after.wild.changes().felled).not.toContain(under.id);
    expect(land.isFree(loot.x, loot.z)).toBe(true);
    const { you, players } = welcome(after.room, 'Ada') as unknown as { you: number; players: { id: number; x: number; z: number }[] }, ada = players.find(p => p.id === you)!;
    expect(land.isFree(ada.x, ada.z)).toBe(true);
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
    const grows = (t: Thing) => t.kind === 'pickup' && (t.state.item === 'glowcap' || t.state.item === 'rose_truffle'), was = new AdventureSave(db).load().things, then = everything(), after = start('forest-13'), is = everything();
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
    for (const item of ['glowcap', 'rose_truffle']) { const all = things.filter(t => t.kind === 'pickup' && t.state.item === item); expect(all.length).toBeGreaterThan(4); for (const t of all) expect(wild13.hollow!(t.x, t.z)).toBeGreaterThan(0.3); }
    expect(land.isFree(loot.x, loot.z)).toBe(true);
    const { felled } = after.wild.changes();
    expect([...felled]).toEqual(expect.arrayContaining([green.id, tree.id])); expect([...felled]).not.toContain(purple.id);
    const { you, players } = welcome(after.room, 'Ada') as unknown as { you: number; players: { id: number; x: number; z: number }[] }, ada = players.find(p => p.id === you)!;
    expect(land.isFree(ada.x, ada.z)).toBe(true);
  });
  it('moves to the land with the glade of the Seamantis, where only trees, bushes and rocks go', () => {
    const { save, adventure, wild } = start('forest-13'), before = LANDS['forest-13'](), map = LANDS['gear-1'](), glade = map.mantis!, stays = new Set(map.scenery.map(s => s.id)), gone = before.scenery.filter(s => !stays.has(s.id));
    expect(gone.length).toBeGreaterThan(5); expect(gone.length).toBeLessThan(40);
    for (const s of gone) expect(Math.hypot(s.x - glade.x, s.z - glade.z)).toBeLessThan(glade.radius + 10);
    expect(map.scenery).toEqual(before.scenery.filter(s => stays.has(s.id)));
    save.putPlayer('ada', { name: 'Ada', look: 2, x: glade.x + 4, z: glade.z + 4, facing: 0 }, now);
    adventure.thing({ id: 7001, kind: 'floor', x: Math.floor(glade.x) + 5.5, z: Math.floor(glade.z) + 0.5, state: {} });
    adventure.bag('ada', 'branch', 7);
    wild.fell(gone[0]!.id); wild.fell(map.scenery.find(s => s.kind === 'oak')!.id);
    const then = everything(), after = start('gear-1'), is = everything();
    expect(after.wild.land).toBe('gear-1');
    for (const table of ['players', 'objects', 'wild_felled', 'wild_cleared', 'adventure_things', 'adventure_bags', 'adventure_recipes', 'adventure_notes']) expect(is[table]).toEqual(then[table]);
    expect(welcome(after.room, 'Ada').players.length).toBe(1);
  });
  it.each([['forest-13', 'forest-14'], ['gear-1', 'gear-2']] as const)('moves from %s to the land with the mountain, where only trees, bushes and rocks go', (from, to) => {
    const { save, adventure, wild } = start(from), before = LANDS[from](), map = LANDS[to](), stays = new Set(map.scenery.map(s => s.id)), gone = before.scenery.filter(s => !stays.has(s.id));
    expect(gone.length).toBeGreaterThan(5); expect(gone.length).toBeLessThan(60);
    for (const s of gone) expect(Math.hypot(s.x - GATE.x, s.z - GATE.z)).toBeLessThan(26);
    expect(map.scenery).toEqual(before.scenery.filter(s => stays.has(s.id)));
    save.putPlayer('ada', { name: 'Ada', look: 2, x: before.spawn.x + 1, z: before.spawn.z + 1, facing: 0 }, now);
    adventure.thing({ id: 7001, kind: 'floor', x: 60.5, z: 70.5, state: {} });
    adventure.bag('ada', 'branch', 7);
    wild.fell(gone[0]!.id); wild.fell(map.scenery.find(s => s.kind === 'oak')!.id);
    const then = everything(), after = start(to), is = everything();
    expect(after.wild.land).toBe(to);
    for (const table of ['players', 'objects', 'wild_felled', 'wild_cleared', 'adventure_things', 'adventure_bags', 'adventure_recipes', 'adventure_notes']) expect(is[table]).toEqual(then[table]);
    expect(welcome(after.room, 'Ada').players.length).toBe(1);
  });
});
