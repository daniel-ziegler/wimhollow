// A world that people already live in has to open after every change to UPGRADES. A broken one can't be undone.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { Items } from '../src/rules/items';
import { unpack } from '../src/rules/patchwork';
import { wornBy } from '../src/rules/features/gear';
import { canLevelUp, levelOf, NUMBERS, sameShare, xpUpTo } from '../src/rules/features/levels';
import { boardOf } from '../src/rules/features/patchwork';
import { buildOf } from '../src/rules/features/build';
import { contents } from '../src/rules/features/storage';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';

it('opens a save from version 1 with people and things in it, and keeps them', () => {
  const sqlite = new DatabaseSync(':memory:');
  const db: Database = {
    run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[],
    together(work) { sqlite.exec('BEGIN'); try { work(); sqlite.exec('COMMIT'); } catch (error) { sqlite.exec('ROLLBACK'); throw error; } },
  };
  // Written out here, not taken from UPGRADES: this is what the live world looked like at version 1.
  sqlite.exec(`
    CREATE TABLE save_version (version INTEGER NOT NULL);
    INSERT INTO save_version VALUES (1);
    CREATE TABLE players (
      key TEXT PRIMARY KEY, name TEXT NOT NULL, look INTEGER NOT NULL,
      x REAL NOT NULL, z REAL NOT NULL, facing REAL NOT NULL, seen_at INTEGER NOT NULL
    ) WITHOUT ROWID;
    CREATE TABLE objects (
      id INTEGER PRIMARY KEY, kind TEXT NOT NULL, x INTEGER NOT NULL, z INTEGER NOT NULL,
      placed_by TEXT NOT NULL, placed_at INTEGER NOT NULL
    );
    INSERT INTO players VALUES ('ada', 'Ada', 2, 60.5, 61.5, 0, 1), ('ben', 'Ben', 3, 64, 64, 1, 2);
    INSERT INTO objects VALUES (1, 'crate', 60, 60, 'Ada', 1), (2, 'lantern', 62, 60, 'Ben', 2);
  `);
  const save = new Save(db);
  expect(save.objects()).toMatchObject([{ id: 1, kind: 'crate', x: 60, z: 60 }, { id: 2, kind: 'lantern', x: 62, z: 60 }]);
  expect(save.player('ada')).toMatchObject({ name: 'Ada', x: 60.5, z: 61.5 });
});

it('exchanges gear from before the pendants held energy, once, and loses nothing', () => {
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  const map = LANDS[WORLDS.gear]();
  let now = 1e12;
  const heard: string[] = [];
  const open = (...names: string[]) => {
    const room = new Room(map, new Save(db), () => now, undefined, { save: new AdventureSave(db), testing: true, gear: true, random: () => 0.5 });
    for (const name of names) room.connect({ send: m => { heard.push(m); }, close: () => {} }).message(JSON.stringify({ t: 'hello', name }));
    const adventure = room['adventure']!, step = () => { for (let i = 0; i < 20; i++) { now += 50; room.step(); } };
    step();
    return { adventure, step, who: (name: string) => [...adventure.players.values()].find(p => p.name === name)! };
  };
  const first = open('Ada', 'Ben', 'Cleo').adventure;
  const save = new AdventureSave(db), bagOf = (key: string, items: Items) => { for (const [item, count] of Object.entries(items)) save.bag(key, item as keyof Items, count); };
  bagOf('ada', { needle: 1, moonsliver: 1, silver_knives: 1, buckle: 1, fire_pendant: 1, life_pendant: 1, leather_boots: 1, ladybird: 1, wooden_quiver: 1, birch_wood: 5 });
  save.note('gear:ada', { weapon: 'moonsliver', offhand: 'silver_knives', boots: 'leather_boots', pendant: 'fire_pendant' });
  save.note('patchwork:board:ada', { patch: [3, 2, 0], spaces: [], pieces: [['moonsliver', 2, 1, 0], ['silver_knives', 3, 1, 0], ['leather_boots', 5, 2, 0], ['fire_pendant', 1, 2, 0], ['ladybird', 4, 2, 0], ['buckle', 2, 0, 0]] });
  bagOf('ben', { acorn_shield: 1, thorn_sword: 1 });
  // Plants that are no longer in the game, also one that still grows.
  bagOf('ben', { bell_oats: 4, dusk_gourd_seed: 2 } as Items);
  const planter = first.add('planter', 64.5, 60.5, { crop: 'bell_oats' }).id;
  save.note('gear:ben', { weapon: null, offhand: 'acorn_shield', boots: null, pendant: null });
  // Her only pocket beside the sword is taken, so the sword loses its lightning, and she hears why.
  bagOf('cleo', { needle: 1, moonsliver: 1, lightning_pendant: 1, ladybird: 1 });
  save.note('gear:cleo', { weapon: 'moonsliver', offhand: null, boots: null, pendant: 'lightning_pendant' });
  save.note('patchwork:board:cleo', { patch: [3, 2, 0], spaces: [], pieces: [['moonsliver', 2, 1, 0], ['lightning_pendant', 1, 2, 0], ['ladybird', 3, 2, 0]] });
  save.recipe('lightning_pendant'); save.note('teaches:needle', true);
  const { id } = first.add('storage_chest', 60.5, 60.5, { fire_pendant: 2, fire_patch: 1, branch: 3 });
  first.add('loot', 62.5, 60.5, { item: 'buckle', count: 1 });

  for (let times = 0; times < 2; times++) {
    const { adventure, who } = open('Ada', 'Ben', 'Cleo'), ada = who('Ada'), ben = who('Ben'), bag = adventure.bag(ada);
    expect(bag).toMatchObject({ needle: 1, moonsliver: 1, leather_boots: 1, ladybird: 1, knife_patch: 1, fire_patch: 1, fireball_patch: 1, life_patch: 1, healing_patch: 1, yellow_pendant: 1, birch_wood: 7, reed: 3, stone: 4, wobble_stone: 2, beeswax: 1 });
    for (const item of ['silver_knives', 'buckle', 'fire_pendant', 'life_pendant', 'wooden_quiver'] as const) expect(bag[item]).toBeUndefined();
    expect(wornBy(adventure, ada)).toEqual({ weapon: 'moonsliver', offhand: null, boots: 'leather_boots', pendant: 'yellow_pendant' });
    // The sword still burns, and the patch that was there still lies there.
    expect(buildOf(adventure, ada).slots.weapon?.embers).toEqual(['fire']);
    expect(boardOf(adventure, ada).pieces.map(p => p.item)).toEqual(expect.arrayContaining(['ladybird', 'fire_patch', 'yellow_pendant']));
    expect(wornBy(adventure, ben).weapon).toBe('acorn_shield');
    expect(adventure.bag(ben)).toMatchObject({ buckwheat: 4, bellsquash_seed: 2 });
    expect(adventure.things.get(planter)!.state.crop).toBe('buckwheat');
    expect(contents(adventure.things.get(id)!)).toEqual({ fire_patch: 3, fireball_patch: 2, branch: 3 });
    expect(adventure.thingsOf('loot').map(t => t.state.item).sort()).toEqual(['beeswax', 'stone', 'wobble_stone']);
    expect(adventure.knows('lightning_pendant')).toBe(false);
    for (const recipe of ['bolt_patch', 'glass_bead', 'yellow_pendant'] as const) expect(adventure.knows(recipe), recipe).toBe(true);
    expect(adventure.bag(who('Cleo'))).toMatchObject({ lightning_patch: 1, bolt_patch: 1, yellow_pendant: 1, ladybird: 1 });
    expect(heard.filter(m => m.includes('Your Silver Sword has no element')).length).toBe(times + 1);
    const was = adventure.recall('olderGear:before:ada') as unknown as { bag: Items; gear: unknown; board: unknown };
    expect(was.bag).toMatchObject({ fire_pendant: 1, buckle: 1 });
    expect(unpack(was.board)?.pieces.length).toBe(6);
  }
}, 60_000);

it.each(['gear', 'prototype'] as const)('gives something else for materials that left the game, once, in the world %s', world => {
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() }, gear = world === 'gear';
  const map = LANDS[WORLDS[world]](), save = new AdventureSave(db);
  let now = 1e12;
  const open = () => {
    const room = new Room(map, new Save(db), () => now, undefined, { save: new AdventureSave(db), testing: true, gear, random: () => 0.5 });
    room.connect({ send: () => {}, close: () => {} }).message(JSON.stringify({ t: 'hello', name: 'Ada' }));
    const adventure = room['adventure']!;
    for (let i = 0; i < 20; i++) { now += 50; room.step(); }
    return { adventure, ada: [...adventure.players.values()][0]! };
  };
  const { adventure: first } = open(), old = { rose_truffle: 3, ...(gear && { big_acorn: 2, whole_horn: 1, moon_truffle_seed: 2, shining_gourd_puree: 1 }) };
  for (const [item, count] of Object.entries(old)) save.bag('ada', item as keyof Items, count);
  const chest = first.add('storage_chest', 60.5, 60.5, { rose_truffle: 2, branch: 3 } as never).id, lying = first.add('pickup', 62.5, 60.5, { item: 'rose_truffle' }).id;
  const planter = gear ? first.add('planter', 64.5, 60.5, { crop: 'moon_truffle' }).id : 0;
  for (let times = 0; times < 2; times++) {
    const { adventure, ada } = open();
    expect(adventure.bag(ada)).toMatchObject(gear ? { golden_acorn: 5, mountain_heart: 1, moonmorel_seed: 2, shining_baked_acorn_squash: 1 } : { golden_acorn: 3 });
    expect(contents(adventure.things.get(chest)!)).toEqual({ golden_acorn: 2, branch: 3 });
    expect(adventure.things.get(lying)!.state.item).toBe('golden_acorn');
    if (gear) expect(adventure.things.get(planter)!.state.crop).toBe('moonmorel');
  }
}, 60_000);

it('lets everyone keep the patches that their group knew before patches came in steps', () => {
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  const map = LANDS[WORLDS.gear](), known = ['ladybird', 'fire_patch', 'cloth_heart', 'sunflower', 'candle', 'full_moon', 'wind_patch', 'woodpecker', 'blue_pendant'] as const;
  let now = 1e12;
  const open = (...names: string[]) => {
    const room = new Room(map, new Save(db), () => now, undefined, { save: new AdventureSave(db), testing: true, gear: true, random: () => 0.5 });
    for (const name of names) room.connect({ send: () => {}, close: () => {} }).message(JSON.stringify({ t: 'hello', name }));
    const adventure = room['adventure']!, knows = (name: string) => adventure.recipesOf([...adventure.players.values()].find(p => p.name === name)!);
    for (let i = 0; i < 20; i++) { now += 50; room.step(); }
    return { adventure, knows };
  };
  const save = new AdventureSave(db);
  // Ben never had a needle, and isn't there when the world first opens with steps.
  save.bag('ada', 'needle', 1); save.bag('ada', 'candle', 1); save.bag('ben', 'branch', 1);
  for (const recipe of known) save.recipe(recipe);
  save.note('teaches:needle', true);
  open('Ada');
  const { adventure, knows } = open('Ada', 'Ben', 'Cleo');
  expect(knows('Ada')).toEqual(expect.arrayContaining([...known])); expect(knows('Ben')).toEqual(expect.arrayContaining([...known]));
  expect(adventure.bag([...adventure.players.values()].find(p => p.name === 'Ada')!).candle).toBe(1);
  // Whoever is new begins with the first step.
  expect(knows('Cleo')).toContain('blue_pendant'); expect(knows('Cleo').filter(id => id !== 'blue_pendant' && (known as readonly string[]).includes(id))).toEqual([]);
}, 60_000);

it('keeps the level, the waiting levels and the share of the next one of whoever played with the numbers in between', () => {
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  const save = new AdventureSave(db);
  // Those numbers: 60, 130, 230, 400, 650, 950, 1300, 1700 and 2200 for the nine levels, so level 4 began at 420, level 5 at 820 and level 10 at 7620.
  for (const note of ['levels:longer', 'levels:steeper']) save.note(note, true);
  const shrines = ['forest1', 'forest2', 'forest3', 'hollow1', 'hollow2', 'hollow3', 'mountain1', 'mountain2', 'mountain3'];
  for (const [key, xp, used] of [['ada', 820, 3], ['ben', 620, 3], ['cleo', 7620, 9], ['dora', 7620, 0]] as const) { save.note(`levels:xp:${key}`, xp); save.note(`levels:shrines:${key}`, shrines.slice(0, used)); }
  for (let times = 0; times < 2; times++) {
    const room = new Room(LANDS[WORLDS.gear](), new Save(db), () => 1e12, undefined, { save: new AdventureSave(db), testing: true, gear: true, random: () => 0.5 });
    for (const name of ['Ada', 'Ben', 'Cleo', 'Dora']) room.connect({ send: () => {}, close: () => {} }).message(JSON.stringify({ t: 'hello', name }));
    const adventure = room['adventure']!, people = [...adventure.players.values()];
    expect(people.map(p => levelOf(adventure, p))).toEqual([4, 4, 10, 1]);
    expect(people.map(p => canLevelUp(adventure, p))).toEqual([true, false, false, true]);
    expect(['ada', 'ben', 'cleo', 'dora'].map(key => adventure.recall(`levels:xp:${key}`))).toEqual([xpUpTo(5), (xpUpTo(4) + xpUpTo(5)) / 2, xpUpTo(10), xpUpTo(10)]);
  }
});

it('keeps everyone as close to their next level as they were when a level took less, once', () => {
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  const map = LANDS[WORLDS.gear](), save = new AdventureSave(db);
  // Ben carries nothing and never made a workbench. The numbers of back then: level 4 began at 300, level 5 at 500.
  for (const [key, xp] of [['ada', 500], ['ben', 400], ['cleo', 299]] as const) { if (key === 'ada') save.bag(key, 'branch', 1); save.note(`levels:xp:${key}`, xp); save.note(`levels:shrines:${key}`, ['forest1', 'forest2', 'hollow1']); }
  for (let times = 0; times < 2; times++) {
    const room = new Room(map, new Save(db), () => 1e12, undefined, { save: new AdventureSave(db), testing: true, gear: true, random: () => 0.5 });
    for (const name of ['Ada', 'Ben', 'Cleo']) room.connect({ send: () => {}, close: () => {} }).message(JSON.stringify({ t: 'hello', name }));
    const adventure = room['adventure']!, [ada, ben, cleo] = [...adventure.players.values()];
    expect([levelOf(adventure, ada!), levelOf(adventure, ben!), levelOf(adventure, cleo!)]).toEqual([4, 4, 4]);
    expect([canLevelUp(adventure, ada!), canLevelUp(adventure, ben!), canLevelUp(adventure, cleo!)]).toEqual([true, false, false]);
    expect(adventure.recall('levels:xp:ben')).toBe((xpUpTo(4) + xpUpTo(5)) / 2);
  }
});

it('keeps levels and shares however often the numbers change, also when levels take less again', () => {
  const upTo = (takes: readonly number[], level: number) => takes.slice(0, level).reduce((a, b) => a + b, 0);
  const next = NUMBERS.at(-1)!.takes.map(xp => Math.round(xp * 0.57 / 10) * 10), all = [...NUMBERS.map(n => n.takes), next];
  for (let level = 0; level <= 9; level++) for (const share of [0, 0.5]) {
    if (level === 9 && share) continue;
    let xp = upTo(all[0]!, level) + share * (all[0]![level] ?? 0);
    for (let i = 1; i < all.length; i++) {
      xp = sameShare(xp, all[i - 1]!, all[i]!);
      const over = xp - upTo(all[i]!, level);
      expect(over).toBeGreaterThanOrEqual(0);
      if (level < 9) expect(Math.abs(over / all[i]![level]! - share)).toBeLessThan(0.02);
    }
  }
  // The same for the levels after 10, from the first numbers that had them.
  const [first, ...later] = all.slice(NUMBERS.findIndex(n => n.takes.length === 15));
  for (let level = 10; level <= 15; level++) for (const share of [0, 0.5, 0.99]) {
    let xp = Math.ceil(upTo(first!, level) + share * (first![level] ?? 0)), then = first!;
    for (const now of later) {
      xp = sameShare(xp, then, now); then = now;
      const over = xp - upTo(now, level);
      expect(over).toBeGreaterThanOrEqual(0);
      if (level < 15) expect(Math.abs(over / now[level]! - share)).toBeLessThan(0.02);
    }
  }
});
