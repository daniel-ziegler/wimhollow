// The world everyone plays in, moved from the shorter first trail to the longer one with everything people have.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { isCalmed } from '../src/rules/features/gathering-more';
import { GUIDE_NOTE, guideStep } from '../src/rules/features/guide-steps';
import { LANDS, WORLDS, type LandName } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import type { ServerMessage } from '../src/rules/protocol';
import type { Thing } from '../src/rules/things';
import { AdventureSave } from '../src/server/adventure-save';
import { moveLand } from '../src/server/move-land';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

function saved() {
  const sqlite = new DatabaseSync(':memory:');
  const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => { sqlite.exec('BEGIN'); try { work(); sqlite.exec('COMMIT'); } catch (error) { sqlite.exec('ROLLBACK'); throw error; } } };
  let now = 1e12;
  /** Opens it as host-cloudflare.ts does, before the longer trail came or since. */
  return (land: LandName, intro: boolean) => {
    const wild = new WildSave(db, land), save = new Save(db), adventureSave = new AdventureSave(db);
    moveLand(db, land, wild, save, adventureSave);
    const room = new Room(LANDS[wild.land](), save, () => now, wild, { save: adventureSave, testing: true, gear: true, intro, random: seeded(1) });
    const wait = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; room.step(); } };
    const join = (name: string) => {
      const heard: ServerMessage[] = [];
      room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} }).message(JSON.stringify({ t: 'hello', name }));
      return { me: [...room['adventure']!.players.values()].find(p => p.name === name)!, heard };
    };
    return { land: wild.land, adventure: room['adventure']!, wait, join };
  };
}

it.each(['done', 'seed', 'bench'] as const)('keeps everything of a world that stood at %s on the shorter trail, and sends nobody back to the start', step => {
  const open = saved(), before = open('wide-10', false), { me: ada } = before.join('Ada'), { adventure } = before;
  for (const thing of adventure.thingsOf('garden')) if (['dawn', 'first', 'pen'].includes(String(thing.state.board))) adventure.change(thing, { solved: true });
  adventure.remember(GUIDE_NOTE, step); before.wait(1000);
  const built = [adventure.add('workbench', 80, 90), adventure.add('storage_chest', 84, 92), adventure.add('floor', 86.5, 92.5), adventure.add('planter', 79, 93)];
  adventure.give(ada, { thorn_sword: 1, moonsliver: 1, branch: 9, bramble_thorn: 2 }); adventure.remember('teaches:garden2', true);
  adventure.remember('levels:xp:ada', 900); adventure.remember('levels:used:ada', ['meadow1']);
  before.wait(1000);
  const bag = { ...adventure.bag(ada) }, things = [...adventure.things.values()].map(t => ({ ...t, state: { ...t.state } })), recipes = ['thorn_sword', 'pail', 'planter', 'axe_stone', 'pick_stone', 'fire_patch', 'moonsliver'].filter(r => adventure.knows(r as 'pail'));
  const after = open(WORLDS.wide, true), { me, heard } = after.join('Ada');
  after.wait(1000);
  expect(after.land).toBe(WORLDS.wide);
  expect(guideStep(after.adventure)).toBe('done');
  for (const [item, count] of Object.entries(bag)) expect(after.adventure.bag(me)[item as 'branch'], item).toBeGreaterThanOrEqual(count);
  for (const { id, kind, x, z } of built) expect(after.adventure.things.get(id)).toMatchObject({ kind, x, z });
  expect(recipes.filter(r => !after.adventure.knows(r as 'pail'))).toEqual([]);
  expect(after.adventure.recall('levels:used:ada')).toEqual(['meadow1']);
  const count = (kind: string, all: Iterable<Thing>) => [...all].filter(t => t.kind === kind && !(kind === 'pickup' && isCalmed(after.adventure, t))).length;
  // Only the roses go, the one puzzle in the glade, and the sticks and stones around the start that are too many once the Seamantis is beaten (`calmDown`).
  for (const kind of new Set(things.map(t => t.kind))) if (kind !== 'bramble') expect(count(kind, after.adventure.things.values()), kind).toBeGreaterThanOrEqual(count(kind, things) - (kind === 'garden' ? 1 : 0));
  for (const t of things) if (t.kind === 'garden' && t.state.solved && t.state.board !== 'first') expect(after.adventure.thingsOf('garden').find(g => g.state.board === t.state.board)?.state.solved, String(t.state.board)).toBe(true);
  // The Golden Thimble came from that puzzle.
  expect(after.adventure.bag(me).golden_thimble).toBe(1);
  expect(heard.some(m => m.t === 'welcome')).toBe(true);
  // Once is enough.
  const again = open(WORLDS.wide, true); again.join('Ada'); again.wait(1000);
  expect(guideStep(again.adventure)).toBe('done');
}, 120_000);

it('begins the longer trail in a world where nobody had done anything yet', () => {
  const open = saved(), before = open('wide-10', false); before.join('Ada'); before.wait(1000);
  const after = open(WORLDS.wide, true); after.join('Ada'); after.wait(1000);
  expect(guideStep(after.adventure)).toBe('puzzle');
  expect(after.adventure.thingsOf('bramble')).toEqual([]);
  expect(after.adventure.thingsOf('garden').find(g => g.state.board === 'dawn')).toMatchObject({ x: 73.2, z: 70.6 });
}, 120_000);
