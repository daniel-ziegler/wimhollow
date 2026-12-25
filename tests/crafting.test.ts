// Crafting at the workbench: any known recipe, any amount the bag has enough for, and nothing for anyone who cheats.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS, WALK_SPEED } from '../src/rules/config';
import { enoughFor, needsFor } from '../src/rules/features/crafting';
import { listItems, RECIPE_IDS, RECIPES, type ItemId } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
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
/** Where the tests' workbench stands: a few steps from where people arrive. */
const { spawn } = LANDS[WORLDS.prototype](), BENCH = { x: spawn.x - 2, z: spawn.z - 5 };
const putBench = (id = 9001) => new AdventureSave(db).thing({ id, kind: 'workbench', ...BENCH, state: {} });
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); putBench(); start(); });

function join(name: string) {
  const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
  const say = (message: ClientMessage) => line.message(JSON.stringify(message));
  say({ t: 'hello', name });
  const welcome = heard.find(m => m.t === 'welcome')!, bench = welcome.adventure!.things.find(t => t.kind === 'workbench')!;
  const tool = (what: Record<string, unknown>) => say({ t: 'ask', feature: 'testing', ask: what });
  return {
    bench, say, tool, at: welcome.players.at(-1)!,
    got: () => heard.flatMap(m => (m.t === 'news' && m.feature === 'bag' && 'got' in (m.news as object) ? [(m.news as { got: string }).got] : [])),
    craft: (make: unknown, count: unknown) => say({ t: 'ask', feature: 'crafting', ask: { make, count } }),
    give: (items: Partial<Record<ItemId, number>>) => { for (const [give, n] of listItems(items)) for (let i = 0; i < n; i++) tool({ give }); },
    bag: () => heard.findLast(m => m.t === 'bag')?.bag ?? {},
    news: () => heard.flatMap(m => (m.t === 'news' && m.feature === 'crafting' ? [m.news] : [])),
    /** Round the test lamp, which stands right between. */
    walkToBench() {
      let seq = 0, at = { ...welcome.players.at(-1)! };
      for (const to of [{ x: at.x - 3, z: at.z - 1 }, { x: bench.x, z: bench.z + 1.2 }]) {
        const far = Math.hypot(to.x - at.x, to.z - at.z), move = { dx: (to.x - at.x) / far, dz: (to.z - at.z) / far };
        for (let i = 0; i < far / (WALK_SPEED * STEP_MS / 1000); i++) { say({ t: 'walk', seq: ++seq, moves: [move] }); now += STEP_MS; room.step(); }
        at = { ...at, ...to };
      }
    },
  };
}

describe('the workbench', () => {
  it('comes to everyone once, when the group learns it and also to those who arrive later', () => {
    const ada = join('Ada'), ben = join('Ben');
    room.step();
    expect([ada.bag(), ben.bag()]).toEqual([{}, {}]);
    ada.tool({ learn: 'workbench' });
    for (let i = 0; i < 3; i++) room.step();
    expect([ada.bag(), ben.bag(), ada.got(), ben.got()]).toEqual([{ workbench: 1 }, { workbench: 1 }, ['workbench'], ['workbench']]);
    ada.tool({ empty: true });
    start();
    const again = join('Ada'), cy = join('Cy');
    room.step();
    expect([again.bag(), again.got(), cy.bag(), cy.got()]).toEqual([{}, [], { workbench: 1 }, ['workbench']]);
  });
  it('comes to those who opened the first chest before it held one, and takes away the one at the start only once', () => {
    sqlite = new DatabaseSync(':memory:');
    new Save(db); const save = new AdventureSave(db);
    save.recipe('builders_wand'); putBench();
    save.thing({ id: 9002, kind: 'workbench', x: BENCH.x - 20, z: BENCH.z, state: {} });
    start();
    const ada = join('Ada');
    room.step();
    expect([ada.bench.id, ada.bag().workbench]).toEqual([9002, 1]);
    putBench(99003); start();
    expect(sqlite.prepare("SELECT id FROM adventure_things WHERE kind = 'workbench' ORDER BY id").all()).toEqual([{ id: 9002 }, { id: 99003 }]);
  });
  it('goes on the ground where there is room, and stays in the bag where there is none', () => {
    const ada = join('Ada'), at = ada.at, benches = () => sqlite.prepare("SELECT x, z FROM adventure_things WHERE kind = 'workbench' AND id <> 9001").all() as { x: number; z: number }[];
    ada.give({ workbench: 1 });
    ada.say({ t: 'useItem', item: 'workbench', x: at.x, z: at.z + 0.4 }); // where people arrive
    expect([benches(), ada.bag()]).toEqual([[], { workbench: 1 }]);
    const to = [[2, 0], [0, 2], [-2, 0], [1.6, 1.6], [-1.6, 1.6]].map(([x, z]) => ({ x: at.x + x! * 1.1, z: at.z + z! * 1.1 }));
    for (const spot of to) if (!benches().length) ada.say({ t: 'useItem', item: 'workbench', ...spot });
    expect([benches().length, ada.bag()]).toEqual([1, {}]);
    expect(Math.hypot(benches()[0]!.x - spawn.x, benches()[0]!.z - spawn.z)).toBeGreaterThanOrEqual(2);
  });
  it('opens for the one who uses it, and only up close', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.say({ t: 'use', id: ada.bench.id });
    expect(ada.news()).toEqual([]);
    ada.walkToBench();
    ada.say({ t: 'use', id: ada.bench.id });
    expect([ada.news(), ben.news()]).toEqual([[{ open: ada.bench.id }], []]);
  });
});

describe('crafting', () => {
  it.each(RECIPE_IDS)('makes three of %s at once, and leaves what is over', recipe => {
    const ada = join('Ada');
    ada.walkToBench();
    ada.tool({ learn: recipe }); ada.give(needsFor(recipe, 3)); ada.give({ spark: 1 });
    ada.craft(recipe, 3);
    expect(ada.bag()).toEqual({ spark: 1, [RECIPES[recipe].makes]: 3 });
    expect(ada.news()).toEqual([{ made: recipe, count: 3 }]);
  });
  it('changes only the bag of the one who crafts, and keeps it after a restart', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.walkToBench();
    ada.tool({ learn: 'thorn_sword' });
    for (const one of [ada, ben]) one.give(needsFor('thorn_sword', 1));
    ada.craft('thorn_sword', 1);
    expect([ada.bag(), ben.bag()]).toEqual([{ thorn_sword: 1 }, needsFor('thorn_sword', 1)]);
    start();
    const again = join('Ada');
    again.tool({ give: 'stone' });
    expect(again.bag()).toEqual({ thorn_sword: 1, stone: 1 });
  });
  it('makes nothing and takes nothing when short, too far, or not known', () => {
    const ada = join('Ada'), all = needsFor('thorn_sword', 1);
    ada.give(all);
    ada.craft('thorn_sword', 1); // not known
    ada.tool({ learn: 'thorn_sword' });
    ada.craft('thorn_sword', 1); // too far
    ada.walkToBench();
    ada.craft('thorn_sword', 2); // short
    ada.craft('thorn_sword', Number.MAX_SAFE_INTEGER);
    expect(ada.bag()).toEqual(all);
    expect(ada.news().every(n => (n as { made: unknown }).made === null)).toBe(true);
    ada.craft('thorn_sword', 1);
    expect(ada.bag()).toEqual({ thorn_sword: 1 });
  });
  it('ignores amounts and recipes that make no sense', () => {
    const ada = join('Ada'), all = needsFor('thorn_sword', 2);
    ada.walkToBench(); ada.tool({ learn: 'thorn_sword' }); ada.give(all);
    for (const count of [0, -1, 1.5, '1', null, undefined, 1e300]) ada.craft('thorn_sword', count);
    for (const make of ['toString', 'branch', 7, null]) ada.craft(make, 1);
    expect([ada.bag(), ada.news()]).toEqual([all, []]);
  });
  it('knows how many the bag is enough for', () => {
    expect(enoughFor({}, 'builders_wand')).toBe(0);
    expect(enoughFor({ glow_gem: 11, thistle_tuft: 4, branch: 14, stone: 9 }, 'builders_wand')).toBe(3);
    expect(enoughFor({ ...needsFor('builders_wand', 5), stone: 1 }, 'builders_wand')).toBe(0);
  });
});
