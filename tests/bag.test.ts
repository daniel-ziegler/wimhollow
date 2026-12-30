// The hotbar of five slots, the recipes people gather for, and what they have in hand.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import type { Packed } from '../src/rules/features/bag';
import { bySlot, carriedOf, isGathered, ITEM_IDS, listItems, NOTHING_WORN, roomFor, slotItem, SPACES, spacesIn, spacesUsed, stackOf, takesSpace, type ItemId, type Items } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { EMPTY_BAR, keep, NO_SLOTS, openTo, rearrange, settle, stacksIn, type Slots } from '../src/rules/slots';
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
    bag: () => (heard.findLast(m => m.t === 'bag') as { bag: object } | undefined)?.bag, begins: () => (heard.find(m => m.t === 'welcome') as unknown as { adventure: { bag: Items } }).adventure.bag,
  };
}
const bar = (...items: (ItemId | null)[]) => [...items, ...EMPTY_BAR].slice(0, EMPTY_BAR.length);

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
  const loose = ITEM_IDS.filter(id => takesSpace(id) && slotItem(id) === id);
  const counts = (bag: Items, slots: Slots, item: ItemId) => stacksIn(bag, slots, item).map(stack => stack.count).sort((a, b) => b - a);
  it('takes something new for as long as a slot of the bar is free, and every slot and space holds one stack at most', () => {
    let seed = 7; const random = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    for (let round = 0; round < 60; round++) {
      let bag: Items = round % 2 ? { deeper_backpack: round % 4 } : {}, now = NO_SLOTS;
      for (let i = 0; i < 120; i++) {
        const item = loose[random(loose.length)]!, has = bag[item] ?? 0, room = roomFor(bag, item, now.bar), before = bag;
        if (!has && now.bar.includes(null)) expect(room).toBeGreaterThan(0);
        if (random(4)) {
          const some = Math.min(1 + random(75), room);
          if (some) { bag = { ...bag, [item]: has + some }; now = settle(bag, now, before); }
        } else if (random(2)) { bag = { ...bag, [item]: Math.max(0, has - 1 - random(75)) }; now = settle(bag, now, before, undefined, random(EMPTY_BAR.length)); }
        else {
          // A stack stays the same one wherever it goes.
          const stack = stacksIn(bag, now, item)[random(3)], slot = random(EMPTY_BAR.length), next = rearrange(bag, now, stack ? item : null, slot, { swap: random(2) > 0, from: stack?.slot ?? null, started: stack?.started }) ?? now;
          if (stack && next !== now && now.bar[slot] !== item) expect(stacksIn(bag, next, item).find(s => s.slot === slot)?.count).toBe(stack.count);
          now = next;
        }
        expect(spacesUsed(bag, now.bar)).toBeLessThanOrEqual(spacesIn(bag));
        for (const id of now.bar) if (id) expect(bag[id]).toBeGreaterThan(0);
        for (const [id, all] of listItems(bag)) {
          const each = counts(bag, now, id);
          expect(each.reduce((sum, n) => sum + n, 0)).toBe(all); expect(Math.max(...each)).toBeLessThanOrEqual(stackOf(id));
        }
      }
    }
  });
});

describe('larger stacks', () => {
  it('lose nothing when they grow or get smaller again, wherever things lie, and a bag that is too full then only gets emptier', () => {
    let seed = 11; const random = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    const items = [...ITEM_IDS.filter(isGathered), 'cog', 'thistle_tuft'].filter((id): id is ItemId => (ITEM_IDS as readonly string[]).includes(id) && takesSpace(id as ItemId));
    for (let round = 0; round < 40; round++) {
      let bag = carriedOf({}, NOTHING_WORN, 1 + random(16) / 15), now = NO_SLOTS;
      for (let i = 0; i < 150; i++) {
        const before = bag, item = items[random(items.length)]!, has = bag[item] ?? 0, over = Math.max(0, spacesUsed(bag, now.bar) - spacesIn(bag)), what = random(5);
        if (!what) bag = carriedOf({ ...Object.fromEntries(listItems(bag)) }, NOTHING_WORN, (1 + random(16) / 15) * (1 + random(2)));
        else if (what > 2) { const room = roomFor(bag, item, now.bar), some = Math.min(1 + random(260), room); if (some <= 0) continue; bag = { ...bag, [item]: has + some }; }
        else bag = { ...bag, [item]: Math.max(0, has - 1 - random(90)) };
        now = settle(bag, now, before, undefined, random(EMPTY_BAR.length));
        // Only smaller stacks may need more slots than there are.
        if (what) expect(spacesUsed(bag, now.bar) - spacesIn(bag)).toBeLessThanOrEqual(over);
        for (const [id, all] of listItems(bag)) {
          const each = stacksIn(bag, now, id).map(stack => stack.count);
          expect(each.reduce((sum, n) => sum + n, 0)).toBe(all); expect(Math.min(...each)).toBeGreaterThan(0); expect(Math.max(...each)).toBeLessThanOrEqual(stackOf(id, bag));
        }
      }
    }
  });
});

describe('a plain and a boosted dish', () => {
  it('share one slot and one stack, and the plain ones go first, without losing any', () => {
    const wild = new WildSave(db, WORLDS.gear), open = () => { room = new Room(openStart(LANDS[wild.land]()), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, gear: true, random: () => 0.5 }); };
    for (const [id, n] of [['three_berry_pie', 3], ['shining_three_berry_pie', 4], ['stone', 2]]) db.run("INSERT INTO adventure_bags (player, item, count) VALUES ('ada', ?, ?)", id!, n!);
    db.run("INSERT INTO adventure_notes (key, value) VALUES ('bag:ada', ?)", JSON.stringify({ bar: ['shining_three_berry_pie', 'stone', 'three_berry_pie', null, null, null, null, null, null], part: [0, 1, 2], old: [], placed: [], taken: true, fresh: null, seedBag: true }));
    open();
    const ada = join('Ada'), view = () => bySlot(ada.bag() as Items);
    expect(ada.packed()!.bar.filter(item => item === 'three_berry_pie')).toHaveLength(1); expect(ada.packed()!.bar).not.toContain('shining_three_berry_pie');
    const slot = ada.packed()!.bar.indexOf('three_berry_pie');
    ada.ask({ drop: 'three_berry_pie', count: 5, from: slot, x: 0, z: 0 });
    expect(ada.bag()).toEqual({ shining_three_berry_pie: 2, stone: 2 }); expect(view()).toEqual({ three_berry_pie: 2, stone: 2 });
    expect(ada.packed()!.bar[slot]).toBe('three_berry_pie');
    ada.ask({ drop: 'three_berry_pie', count: 2, from: slot, x: 0, z: 0 });
    expect(ada.packed()!.bar[slot]).toBeNull();
    ada.hangUp(); open();
    const lie = new AdventureSave(db).load().things.filter(t => t.kind === 'loot').map(t => [t.state.item, t.state.count]);
    expect(lie.sort()).toEqual([['shining_three_berry_pie', 2], ['shining_three_berry_pie', 2], ['three_berry_pie', 3]].sort());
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

describe('a slot kept for one item', () => {
  const kept = (bag: Items): Slots => keep(settle(bag, NO_SLOTS, {}), 0, true);
  it('stays empty for everything else when its item runs out, and takes the item back first, after a restart too', () => {
    const ada = join('Ada');
    ada.give('stone', 'branch'); ada.ask({ keeps: 0, on: true });
    expect(ada.packed()!.keeps).toEqual(bar('stone'));
    ada.ask({ item: 'branch', slot: 0, from: 1, swap: true });
    expect(ada.packed()!.bar).toEqual(bar('stone', 'branch'));
    ada.ask({ drop: 'stone', from: 0, x: 10, z: 10 });
    ada.give('glowcap');
    expect(ada.packed()!.bar[0]).toBe(ada.bag()!.hasOwnProperty('stone') ? 'stone' : null);
    start();
    const again = join('Ada');
    expect(again.packed()!.keeps).toEqual(bar('stone'));
    again.give('stone');
    expect(again.packed()!.bar[0]).toBe('stone');
    again.ask({ keeps: 0, on: false });
    expect(again.packed()!.keeps).toBeUndefined();
  });
  it('counts no room there for anything else, and never loses a stack', () => {
    const items = ITEM_IDS.filter(id => takesSpace(id) && stackOf(id) > 1), first = items[0]!, had: Items = { [first]: 1 };
    let slots = kept(had), bag: Items = {};
    slots = settle(bag, slots, had);
    expect(slots.bar[0]).toBeNull();
    const fits = SPACES + EMPTY_BAR.length - 1;
    for (const item of items.slice(1, fits + 1)) { expect(roomFor(bag, item, openTo(slots, item))).toBeGreaterThan(0); const next = { ...bag, [item]: 1 }; slots = settle(next, slots, bag); bag = next; }
    if (items.length > fits + 1) {
      expect(roomFor(bag, items[fits + 1]!, openTo(slots, items[fits + 1]!))).toBe(0);
      expect(roomFor(bag, first, openTo(slots, first))).toBeGreaterThan(0);
    }
    expect(slots.bar[0]).toBeNull();
    expect(spacesUsed(bag, slots.bar)).toBeLessThanOrEqual(SPACES);
    const next = { ...bag, [first]: 2 }; slots = settle(next, slots, bag);
    expect(slots.bar[0]).toBe(first);
  });
  it('goes along when people move its item in the bar, and ends when they take it out', () => {
    const bag: Items = { stone: 1, branch: 1 }, slots = kept(bag), moved = rearrange(bag, slots, 'stone', 4, { from: 0 })!;
    expect([moved.bar[4], moved.keeps![4], moved.keeps![0]]).toEqual(['stone', 'stone', null]);
    expect(rearrange(bag, moved, 'branch', 4)).toBeNull();
    expect(rearrange(bag, moved, null, 4)!.keeps![4]).toBeNull();
  });
});

describe('a bag from when the bar had nine slots', () => {
  it('keeps every single thing, also far more than fits now, for each of several people, and only never gets fuller', () => {
    const wild = new WildSave(db, WORLDS.gear), open = () => { room = new Room(openStart(LANDS[wild.land]()), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, gear: true, random: () => 0.5 }); };
    const kinds = ITEM_IDS.filter(id => takesSpace(id) && stackOf(id) > 1 && slotItem(id) === id), names = ['Ada', 'Ben', 'Cleo'], sizes = [40, 27, 7];
    const had = names.map((_, i): Items => Object.fromEntries(kinds.slice(0, sizes[i]).map((id, n) => [id, 1 + n])));
    names.forEach((name, i) => {
      for (const [id, n] of listItems(had[i]!)) db.run('INSERT INTO adventure_bags (player, item, count) VALUES (?, ?, ?)', name.toLowerCase(), id, n);
      // The last one had two empty slots, and something in the slots that are gone.
      const old = i === 2 ? [kinds[0], null, kinds[1], null, kinds[2], kinds[3], null, kinds[4], kinds[5]] : kinds.slice(0, 9);
      db.run('INSERT INTO adventure_notes (key, value) VALUES (?, ?)', `bag:${name.toLowerCase()}`, JSON.stringify({ bar: old, part: old.flatMap((id, n) => (id ? [n] : [])), old: [], placed: ['gem_seed'], taken: true, fresh: null, seedBag: true }));
    });
    for (const _ of [1, 2]) {
      open();
      const all = names.map(join); step();
      all.forEach((person, i) => {
        expect(person.begins()).toEqual(had[i]);
        const packed = person.packed()!, bag = person.begins();
        expect(packed.bar.length).toBe(EMPTY_BAR.length);
        for (const [id, n] of listItems(bag)) expect(stacksIn(bag, packed, id).reduce((sum, s) => sum + s.count, 0)).toBe(n);
        if (i < 2) { expect(roomFor(bag, kinds[41]!, openTo(packed, kinds[41]!))).toBe(0); expect(roomFor(bag, kinds[20]!, openTo(packed, kinds[20]!))).toBe(stackOf(kinds[20]!) - 21); }
      });
      expect(all[2]!.packed()!.bar).toEqual([kinds[0], kinds[3], kinds[1], kinds[4], kinds[2]]);
      for (const person of all) person.hangUp();
    }
  });
});
