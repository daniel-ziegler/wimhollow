// The bar of nine items, the recipes people gather for, and what they have in hand.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import type { Packed } from '../src/rules/features/bag';
import { GATHER_BAG_IDS, gatherSpacesIn, gatherSpacesUsed, isLoose, ITEM_IDS, listItems, roomFor, spacesIn, spacesUsed, stackOf, type ItemId, type Items } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { EMPTY_BAR, NO_SLOTS, rearrange, settle, stacksIn, type Slots } from '../src/rules/slots';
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
const step = () => { now += STEP_MS; room.step(); };
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); });

function join(name: string) {
  const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
  const ask = (feature: 'bag' | 'testing', ask: Record<string, unknown>) => { line.message(JSON.stringify({ t: 'ask', feature, ask })); step(); };
  line.message(JSON.stringify({ t: 'hello', name }));
  const news = () => heard.flatMap(m => (m.t === 'news' && m.feature === 'bag' ? [m.news as unknown] : []));
  return {
    give: (...items: ItemId[]) => { for (const give of items) ask('testing', { give }); }, tool: (what: Record<string, unknown>) => ask('testing', what), ask: (what: Record<string, unknown>) => ask('bag', what),
    packed: () => news().findLast((n): n is Packed => 'bar' in (n as object)), hangUp: () => line.closed(), use: (id: number) => { line.message(JSON.stringify({ t: 'use', id })); step(); },
    bag: () => (heard.findLast(m => m.t === 'bag') as { bag: object } | undefined)?.bag,
  };
}
const bar = (...items: (ItemId | null)[]) => [...items, ...EMPTY_BAR].slice(0, 9);

describe('the bar in the world', () => {
  it('replaces a slot without losing the item, for one person only, and remembers it after a restart', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.give('stone', 'branch'); ben.give('spark');
    ada.ask({ item: 'branch', slot: 0 });
    expect(ada.packed()!.bar).toEqual(bar('branch'));
    expect(ada.bag()).toEqual({ stone: 1, branch: 1 });
    start();
    expect(join('ADA').packed()!.bar).toEqual(bar('branch'));
    expect(join('Ben').packed()!.bar).toEqual(bar('spark'));
  });
  it('gives a bag from before the bar existed its first slots', () => {
    db.run("INSERT INTO adventure_bags (player, item, count) VALUES ('ada', 'stone', 2), ('ada', 'branch', 3)");
    start();
    expect([...join('Ada').packed()!.bar].sort()).toEqual([...bar('stone', 'branch')].sort());
  });
  it('empties the slots of what ran out in a bar saved before that, and moves nothing else', () => {
    db.run("INSERT INTO adventure_bags (player, item, count) VALUES ('ada', 'builders_wand', 1), ('ada', 'stone', 2)");
    db.run("INSERT INTO adventure_notes (key, value) VALUES ('bag:ada', ?)", JSON.stringify({ bar: bar('workbench', 'builders_wand', 'glow_gem', 'stone'), part: [3], old: [], fresh: null }));
    start();
    const ada = join('Ada');
    expect(ada.packed()!.bar).toEqual(bar(null, 'builders_wand', null, 'stone'));
    ada.give('glow_gem');
    expect(ada.packed()!.bar).toEqual(bar('glow_gem', 'builders_wand', null, 'stone'));
    expect(ada.bag()).toEqual({ builders_wand: 1, stone: 2, glow_gem: 1 });
  });
});

describe('with gear', () => {
  it('takes tools out of a bar saved before they had slots of their own, and leaves them in the bag', () => {
    const wild = new WildSave(db, WORLDS.gear), open = () => { room = new Room(openStart(LANDS[wild.land]()), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, gear: true, random: () => 0.5 }); };
    db.run("INSERT INTO adventure_bags (player, item, count) VALUES ('ada', 'axe_stone', 1), ('ada', 'pail', 1), ('ada', 'stone', 2)");
    db.run("INSERT INTO adventure_notes (key, value) VALUES ('bag:ada', ?)", JSON.stringify({ bar: bar('axe_stone', 'stone', 'pail'), found: [], fresh: null }));
    open();
    const ada = join('Ada');
    ada.give('stone');
    expect(ada.bag()).toMatchObject({ axe_stone: 1, pail: 1, stone: 3 });
    expect(ada.packed()!.bar).toEqual(EMPTY_BAR.map((_, i) => (i === 1 ? 'stone' : null)));
    ada.ask({ item: 'axe_stone', slot: 0 });
    expect(ada.packed()!.bar).not.toContain('axe_stone');
    ada.give('stone');
    expect(ada.bag()).toMatchObject({ axe_stone: 1 });
  });
});

describe('the seed bag', () => {
  it('takes the seeds out of a bar saved before there was one, once, and none is lost', () => {
    const wild = new WildSave(db, WORLDS.gear), open = () => { room = new Room(openStart(LANDS[wild.land]()), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, gear: true, random: () => 0.5 }); };
    db.run("INSERT INTO adventure_bags (player, item, count) VALUES ('ada', 'dewberry_seed', 14), ('ada', 'stone', 2)");
    db.run("INSERT INTO adventure_notes (key, value) VALUES ('bag:ada', ?)", JSON.stringify({ bar: bar('dewberry_seed', 'stone'), part: [0, 1], old: [], fresh: null }));
    open();
    const ada = join('Ada');
    ada.give('bellsquash_seed');
    expect(ada.bag()).toEqual({ dewberry_seed: 14, stone: 2, bellsquash_seed: 1 });
    expect(ada.packed()!.bar).toEqual(bar(null, 'stone'));
    ada.ask({ item: 'dewberry_seed', slot: 0 }); ada.hangUp(); open();
    expect(join('Ada').packed()!.bar).toEqual(bar('dewberry_seed', 'stone'));
  });
});

describe('more than one stack', () => {
  it('gives each a slot, also in a bar from before that, and drops only the one that was dragged', () => {
    db.run("INSERT INTO adventure_bags (player, item, count) VALUES ('ada', 'branch', 135), ('ada', 'stone', 2)");
    db.run("INSERT INTO adventure_notes (key, value) VALUES ('bag:ada', ?)", JSON.stringify({ bar: bar('branch', 'stone'), old: [], fresh: null }));
    start();
    const ada = join('Ada'), slots = () => ada.packed()!, has = { branch: 135, stone: 2 };
    expect(slots().bar).toEqual(bar('branch', 'stone', 'branch', 'branch'));
    expect(stacksIn(has, slots(), 'branch').map(s => s.count)).toEqual([60, 60, 15]);
    ada.ask({ drop: 'branch', count: 60, from: 0, x: 0, z: 0 });
    expect(ada.bag()).toEqual({ branch: 75, stone: 2 });
    expect(slots().bar).toEqual(bar(null, 'stone', 'branch', 'branch'));
    expect(stacksIn({ branch: 75 }, slots(), 'branch').map(s => s.count)).toEqual([60, 15]);
  });
});

describe('a full bag', () => {
  const loose = ITEM_IDS.filter(isLoose);
  const counts = (bag: Items, slots: Slots, item: ItemId) => stacksIn(bag, slots, item).map(stack => stack.count).sort((a, b) => b - a);
  it('takes something new for as long as a slot of the bar is free, and every slot and space holds one stack at most', () => {
    let seed = 7; const random = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    for (let round = 0; round < 60; round++) {
      // Every other one with a gatherer's bag, and some with backpacks too.
      let bag: Items = round % 2 ? { [GATHER_BAG_IDS[round % 3]!]: 1, deeper_backpack: round % 4 } : {}, now = NO_SLOTS;
      for (let i = 0; i < 120; i++) {
        const item = loose[random(loose.length)]!, has = bag[item] ?? 0, room = roomFor(bag, item, now.bar), before = bag;
        if (!has && now.bar.includes(null)) expect(room).toBeGreaterThan(0);
        if (random(4)) {
          const some = Math.min(1 + random(75), room);
          if (some) { bag = { ...bag, [item]: has + some }; now = settle(bag, now, before); }
        } else if (random(2)) { bag = { ...bag, [item]: Math.max(0, has - 1 - random(75)) }; now = settle(bag, now, before, undefined, random(9)); }
        else {
          // A stack stays the same one wherever it goes.
          const stack = stacksIn(bag, now, item)[random(3)], slot = random(9), next = rearrange(bag, now, stack ? item : null, slot, { swap: random(2) > 0, from: stack?.slot ?? null, started: stack?.started }) ?? now;
          if (stack && next !== now && now.bar[slot] !== item) expect(stacksIn(bag, next, item).find(s => s.slot === slot)?.count).toBe(stack.count);
          now = next;
        }
        expect(spacesUsed(bag, now.bar)).toBeLessThanOrEqual(spacesIn(bag)); expect(gatherSpacesUsed(bag, now.bar)).toBeLessThanOrEqual(gatherSpacesIn(bag));
        for (const id of now.bar) if (id) expect(bag[id]).toBeGreaterThan(0);
        for (const [id, all] of listItems(bag)) {
          const each = counts(bag, now, id);
          expect(each.reduce((sum, n) => sum + n, 0)).toBe(all); expect(Math.max(...each)).toBeLessThanOrEqual(stackOf(id));
        }
      }
    }
  });
});

describe('things dropped out of the bar', () => {
  it('still lie there after everyone left and the world started again, for someone else to take', () => {
    const ada = join('Ada');
    ada.give('branch', 'branch', 'branch');
    ada.ask({ drop: 'branch', x: 0, z: 0 });
    expect(ada.bag()).toEqual({}); expect(ada.packed()!.bar).toEqual(EMPTY_BAR);
    ada.hangUp(); start();
    const piles = () => new AdventureSave(db).load().things.filter(t => t.kind === 'loot');
    expect(piles().map(p => p.state)).toEqual([{ item: 'branch', count: 3, placed: true }]);
    const ben = join('Ben');
    ben.use(piles()[0]!.id); ben.use(piles()[0]?.id ?? 0);
    expect(ben.bag()).toEqual({ branch: 3 }); expect(piles()).toEqual([]);
  });
});
