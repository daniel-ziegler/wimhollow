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
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); });

function join(name: string) {
  const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
  const say = (message: ClientMessage) => line.message(JSON.stringify(message));
  say({ t: 'hello', name });
  const welcome = heard.find(m => m.t === 'welcome')!, bench = welcome.adventure!.things.find(t => t.kind === 'workbench')!;
  const tool = (what: Record<string, unknown>) => say({ t: 'ask', feature: 'testing', ask: what });
  return {
    bench, say, tool,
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
  it('stands near where people arrive, once, also after a restart', () => {
    const { bench } = join('Ada');
    start();
    expect(join('Ben').bench).toEqual(bench);
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM adventure_things WHERE kind = 'workbench'").get()).toEqual({ n: 1 });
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
