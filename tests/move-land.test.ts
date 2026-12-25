// Moving a saved world to land with the Mushroom Hollow in it.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hollowness, spotAt } from '../src/rules/hollow';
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
  const pool = spotAt(-8.6, -2), vine = spotAt(4.4, 3.8), tree = LANDS['forest-2']().scenery.find(s => s.kind === 'hollowtree')!, oaks = LANDS['forest-1']().scenery.filter(s => s.kind === 'oak');
  const inside = oaks.find(s => hollowness(s.x, s.z) === 1)!, outside = oaks.find(s => hollowness(s.x, s.z) === 0)!;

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
    for (const table of ['players', 'objects', 'adventure_recipes'] as const) expect(after[table]).toEqual(before[table]);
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
});
