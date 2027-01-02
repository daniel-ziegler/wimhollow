// Crafting at the workbench: any known recipe, any amount the bag has enough for, and nothing for anyone who cheats.
import { FINDS as TREES } from '../src/rules/chopping';
import { FINDS as ROCKS } from '../src/rules/mining';
import { PATCH_PARTS, PATCH_STEPS, patchesOf } from '../src/rules/patch-order';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS, WALK_SPEED } from '../src/rules/config';
import { FOUND_MS, FRESH, MADE_MS, type Packed } from '../src/rules/features/bag';
import type { Adventure } from '../src/rules/adventure';
import { needsFor } from '../src/rules/features/crafting';
import { endCombat, threaten } from '../src/rules/features/in-combat';
import { givesFor, SPACES, spacesUsed, listItems, RECIPES, recipesOf, type ItemId, type Items, type Recipe, type RecipeId } from '../src/rules/items';
import { Land } from '../src/rules/land';
import { LANDS, WORLDS } from '../src/rules/lands';
import { isOlder } from '../src/rules/older-gear';
import { RARE_DROPS, TROPHIES } from '../src/rules/features/drops';
import { FROM_BOSSES, FROM_MAPS, FROM_PARTS, LATE } from '../src/rules/teaches';
import { stepOfPatch } from '../src/rules/patch-order';
import { arrivalOn } from '../src/rules/waterfall';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import { AdventureSave } from '../src/server/adventure-save';
import { stageOf } from '../src/client/ui/recipe-order';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';
import { openStart } from './open-start';

let sqlite: DatabaseSync, now: number, room: Room, world: 'prototype' | 'gear';
const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
const start = () => {
  const wild = new WildSave(db, WORLDS[world]);
  room = new Room(openStart(LANDS[wild.land]()), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, gear: world === 'gear', random: () => 0.5 });
};
/** Where people arrive, and the tests' workbench: a few steps away, where the ground is open all the way. */
const map = openStart(LANDS[WORLDS.prototype]()), spawn = arrivalOn(map), open = new Land(map);
const BENCH = Array.from({ length: 24 }, (_, i) => i / 24 * Math.PI * 2).map(a => ({ x: spawn.x + Math.sin(a) * 5.4, z: spawn.z + Math.cos(a) * 5.4, a }))
  .find(({ a }) => Array.from({ length: 12 }, (_, i) => i / 2).every(far => open.isFree(spawn.x + Math.sin(a) * far, spawn.z + Math.cos(a) * far, 0.9)))!;
const putBench = (id = 9001) => new AdventureSave(db).thing({ id, kind: 'workbench', x: BENCH.x, z: BENCH.z, state: {} });
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; world = 'prototype'; start(); putBench(); start(); });

function join(name: string) {
  const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
  const say = (message: ClientMessage) => line.message(JSON.stringify(message));
  say({ t: 'hello', name });
  const welcome = heard.find(m => m.t === 'welcome')!, bench = welcome.adventure!.things.find(t => t.kind === 'workbench')!;
  const tool = (what: Record<string, unknown>) => say({ t: 'ask', feature: 'testing', ask: what });
  return {
    bench, say, tool, at: welcome.players.at(-1)!,
    got: () => heard.flatMap(m => (m.t === 'news' && m.feature === 'bag' && 'got' in (m.news as object) ? [(m.news as { got: string }).got] : [])),
    packed: () => heard.flatMap(m => (m.t === 'news' && m.feature === 'bag' && 'bar' in (m.news as object) ? [m.news as unknown as Packed] : [])).at(-1)!,
    craft: (make: unknown, count: unknown) => say({ t: 'ask', feature: 'crafting', ask: { make, count } }),
    give: (items: Partial<Record<ItemId, number>>) => { for (const [give, n] of listItems(items)) for (let i = 0; i < n; i++) { now += 50; tool({ give }); } },
    bag: () => heard.findLast(m => m.t === 'bag')?.bag ?? {},
    news: () => heard.flatMap(m => (m.t === 'news' && m.feature === 'crafting' ? [m.news] : [])),
    /** Straight there, until it is close enough to use. */
    walkToBench() {
      const at = welcome.players.at(-1)!, far = Math.hypot(bench.x - at.x, bench.z - at.z), move = { dx: (bench.x - at.x) / far, dz: (bench.z - at.z) / far };
      for (let i = 0; i < (far - 1.2) / (WALK_SPEED * STEP_MS / 1000); i++) { say({ t: 'walk', seq: i + 1, moves: [move] }); now += STEP_MS; room.step(); }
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
    save.recipe('builders_wand'); save.thing({ id: 9001, kind: 'workbench', x: map.spawn.x + 2, z: map.spawn.z + 2, state: {} });
    save.thing({ id: 9002, kind: 'workbench', x: map.spawn.x - 20, z: map.spawn.z, state: {} });
    start();
    const ada = join('Ada');
    room.step();
    expect([ada.bench.id, ada.bag().workbench]).toEqual([9002, 1]);
    save.thing({ id: 99003, kind: 'workbench', x: map.spawn.x + 2, z: map.spawn.z + 2, state: {} }); start();
    expect(sqlite.prepare("SELECT id FROM adventure_things WHERE kind = 'workbench' ORDER BY id").all()).toEqual([{ id: 9002 }, { id: 99003 }]);
  });
});

describe('crafting', () => {
  /** Fills the bar. */
  const NINE = { glowcap: 1, reed: 1, amber: 1, dawnsilver: 1, thistle_tuft: 1, glow_gem: 1, dewberry: 1, lantern: 1, shade_cover: 1 };
  it('puts what you made into the bar and your hand, one stack in one slot, and never makes or loses any', () => {
    world = 'gear'; sqlite = new DatabaseSync(':memory:'); start(); putBench(); start();
    const ada = join('Ada'), packed = () => ada.packed(), planters = () => packed().bar.flatMap((item, i) => (item === 'planter' ? [i] : []));
    ada.tool({ learn: 'planter' }); ada.give(needsFor('planter', 4)); room.step(); ada.walkToBench();
    ada.craft('planter', 1); const [slot] = planters();
    expect([packed().fresh, planters().length, ada.bag().planter]).toEqual([null, 1, 1]);
    ada.craft('planter', 2); now += STEP_MS; room.step();
    expect([packed().fresh, planters(), ada.bag().planter]).toEqual([null, [slot], 3]);
    // It was only in the bag.
    ada.say({ t: 'ask', feature: 'bag', ask: { item: null, slot } }); expect(planters()).toEqual([]);
    ada.craft('planter', 1); now += STEP_MS; room.step();
    expect([packed().fresh, planters().length, ada.bag().planter]).toEqual([null, 1, 4]);
  });
  it('puts what you made into a slot of its own while the bar is full, which nothing else can fill, and never loses the last one', () => {
    world = 'gear'; sqlite = new DatabaseSync(':memory:'); start(); putBench(); start();
    const ada = join('Ada'), packed = () => ada.packed();
    for (const learn of ['planter', 'garden_plot']) ada.tool({ learn });
    ada.give(NINE); room.step(); ada.give({ ...needsFor('planter', 2), stone: 20, branch: 40 }); ada.give(needsFor('garden_plot', 1)); ada.walkToBench();
    ada.craft('planter', 1); now += STEP_MS; room.step();
    expect([packed().fresh, packed().bar.includes('planter'), ada.bag().planter]).toEqual(['planter', false, 1]);
    ada.say({ t: 'ask', feature: 'bag', ask: { item: 'stone', slot: FRESH } });
    expect(packed().fresh).toBe('planter');
    ada.craft('garden_plot', 1); now += STEP_MS; room.step();
    expect([packed().fresh, packed().bar.includes('planter'), ada.bag().planter, ada.bag().garden_plot]).toEqual(['garden_plot', false, 1, 1]);
    ada.say({ t: 'ask', feature: 'bag', ask: { item: 'garden_plot', slot: 0, swap: true } });
    expect([packed().fresh, packed().bar[0], ada.bag().garden_plot]).toEqual([null, 'garden_plot', 1]);
  });
  it('shows what you pick up in that slot for a while if the bar is full, and then gives every stack its place, but gear and tools go to their own', () => {
    world = 'gear'; sqlite = new DatabaseSync(':memory:'); start(); putBench(); start();
    const ada = join('Ada'), packed = () => ada.packed(), wait = (ms: number) => { now += ms; room.step(); };
    const takeUp = (item: ItemId) => { const pile = new AdventureSave(db).load().things.find(t => t.kind === 'loot' && t.state.item === item)!; ada.say({ t: 'use', id: pile.id }); room.step(); };
    const free = (slot: number) => ada.say({ t: 'ask', feature: 'bag', ask: { item: null, slot } });
    ada.give(NINE); room.step(); ada.give({ stone: 90 }); room.step();
    ada.say({ t: 'ask', feature: 'bag', ask: { drop: 'stone' } }); wait(STEP_MS);
    expect([ada.bag().stone, packed().bar.includes('stone')]).toEqual([undefined, false]);
    takeUp('stone');
    expect([packed().fresh, packed().bar.includes('stone'), ada.bag().stone]).toEqual(['stone', false, 90]);
    // Not while they hold it.
    ada.say({ t: 'ask', feature: 'bag', ask: { hand: 'stone', at: FRESH } }); wait(FOUND_MS + 1);
    expect(packed().fresh).toBe('stone');
    free(0); free(1); ada.say({ t: 'ask', feature: 'bag', ask: { hand: null, at: null } }); room.step();
    expect([packed().fresh, packed().bar.filter(item => item === 'stone').length, ada.bag().stone]).toEqual([null, 2, 90]);
    // What they crafted stays there for longer, and neither gear nor a tool takes its place.
    for (const learn of ['planter', 'axe_stone', 'builders_wand', 'thorn_sword'] as const) { ada.tool({ learn }); ada.give(needsFor(learn, 1)); }
    ada.walkToBench(); ada.craft('planter', 1); ada.craft('axe_stone', 1); ada.craft('builders_wand', 1); ada.craft('thorn_sword', 1); wait(FOUND_MS + 1);
    expect([packed().fresh, ada.bag().axe_stone, ada.bag().builders_wand, ada.bag().thorn_sword, packed().bar.some(item => item === 'axe_stone' || item === 'builders_wand' || item === 'thorn_sword')]).toEqual(['planter', 1, 1, 1, false]);
    // Then it goes to the bar too, even out of their hand.
    free(4); ada.say({ t: 'ask', feature: 'bag', ask: { hand: 'planter', at: FRESH } }); wait(MADE_MS);
    expect([packed().fresh, packed().bar.includes('planter'), ada.bag().planter]).toEqual([null, true, 1]);
  });
  // Those of the world with gear are only known there. It takes a while to make, so one is there for all of them.
  it.each(['prototype', 'gear'] as const)('makes three of anything at once, and leaves what is over (%s)', name => {
    if (name === 'gear') { sqlite = new DatabaseSync(':memory:'); world = name; start(); putBench(); start(); }
    const ada = join('Ada');
    ada.walkToBench();
    for (const recipe of recipesOf(name === 'gear')) {
      ada.tool({ empty: true });
      ada.tool({ learn: recipe }); // What a bag can hold with the spark. One of anything has to fit.
      const count = [3, 2, 1].find(n => spacesUsed(needsFor(recipe, n), []) < SPACES)!;
      expect(count, recipe).toBeDefined();
      const tool: Items = (RECIPES[recipe] as Recipe).tool ? { axe_stone: 1 } : {}; // Kept.
      ada.give(needsFor(recipe, count)); ada.give({ spark: 1, ...tool });
      ada.craft(recipe, count);
      expect(ada.bag()).toEqual({ spark: 1, ...tool, [RECIPES[recipe].makes]: count * givesFor(recipe) });
      expect(ada.news().at(-1)).toEqual({ made: recipe, count });
    }
  });
  it('splits wood only for someone with an axe', () => {
    sqlite = new DatabaseSync(':memory:'); world = 'gear'; start(); putBench(); start();
    const ada = join('Ada');
    ada.walkToBench(); ada.tool({ empty: true }); ada.tool({ learn: 'branch' }); ada.give({ birch_wood: 2 });
    ada.craft('branch', 1);
    expect(ada.bag()).toEqual({ birch_wood: 2 });
    ada.give({ axe_amber: 1 }); ada.craft('branch', 2);
    expect(ada.bag()).toEqual({ axe_amber: 1, branch: 6 });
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
  it('makes patches anywhere for whoever has the needle, but never in a fight, and nothing else', () => {
    world = 'gear'; sqlite = new DatabaseSync(':memory:'); start(); putBench(); start();
    const ada = join('Ada'), made = () => (ada.news().at(-1) as { made: unknown }).made, { adventure } = room as unknown as { adventure: Adventure };
    for (const learn of ['ladybird', 'planter']) ada.tool({ learn });
    ada.give(needsFor('ladybird', 1)); ada.give(needsFor('planter', 1));
    ada.craft('ladybird', 1); expect([made(), ada.bag().ladybird]).toEqual([null, undefined]);
    ada.tool({ give: 'needle' });
    const player = [...adventure.players.values()][0]!; threaten(adventure, player);
    ada.craft('ladybird', 1); expect([made(), ada.bag().ladybird]).toEqual([null, undefined]);
    endCombat(adventure, player);
    ada.craft('planter', 1); expect([made(), ada.bag().planter]).toEqual([null, undefined]);
    ada.craft('ladybird', 1); expect([made(), ada.bag().ladybird]).toEqual(['ladybird', 1]);
    // Paid once: a second one is short.
    ada.craft('ladybird', 1); expect([made(), ada.bag().ladybird]).toEqual([null, 1]);
  });
  it('ignores amounts and recipes that make no sense', () => {
    const ada = join('Ada'), all = needsFor('thorn_sword', 2);
    ada.walkToBench(); ada.tool({ learn: 'thorn_sword' }); ada.give(all);
    for (const count of [0, -1, 1.5, '1', null, undefined, 1e300]) ada.craft('thorn_sword', count);
    for (const make of ['toString', 'glow_gem', 7, null]) ada.craft(make, 1);
    expect([ada.bag(), ada.news()]).toEqual([all, []]);
  });
});

describe('the costs in worlds with gear', () => {
  it('use every rarer drop, and never before the mountain', () => {
    const rare = new Set<ItemId>([...Object.values(RARE_DROPS), ...Object.values(TROPHIES)]), takes = (id: RecipeId) => listItems(RECIPES[id].needs).map(([item]) => item).filter(item => rare.has(item));
    expect([...rare].filter(item => !recipesOf(true).some(id => takes(id).includes(item)))).toEqual([]);
    // Older gear isn't made anymore. What a boss's part teaches comes with it.
    expect(recipesOf(true).filter(id => !isOlder(id) && takes(id).some(item => !FROM_PARTS[item]?.includes(id)) && ![...LATE, ...FROM_PARTS.dawnsilver!].includes(id) && !(id in PATCH_PARTS))).toEqual([]);
  });
  // Nobody has an epic or legendary find that early, so whoever learned such a patch couldn't make it for hours.
  it('take no epic or legendary find in a patch of the steps before chains', () => {
    const rarest = new Set<ItemId>([...Object.values(ROCKS).map(f => f.epic), ...Object.values(TREES).flatMap(f => [f.superb, f.epic])]), early = PATCH_STEPS.slice(0, PATCH_STEPS.findIndex(s => s.id === 'chains')).flatMap(s => patchesOf(s.id));
    expect(recipesOf(true).filter(id => early.includes(RECIPES[id].makes) && listItems(RECIPES[id].needs).some(([item]) => rarest.has(item)))).toEqual([]);
  });
  // Whatever puzzles teach at random can come long before the mountain. Then nobody could make it, or know why.
  it('take nothing from the mountain in a recipe that people can learn before it', () => {
    // Those from maps and late bosses are kept out of all puzzles (keptOut in features/teaching.ts).
    const later = [...LATE, ...FROM_MAPS, ...FROM_BOSSES, ...FROM_PARTS.dawnsilver!, ...FROM_PARTS.storm_pearl!, ...FROM_PARTS.mountain_heart!, ...FROM_PARTS.oak_wood!, ...FROM_PARTS.harvest_sickle!, ...FROM_PARTS.moon_moss!, ...FROM_PARTS.starlit_fruit!, ...FROM_PARTS.rose_quartz!, ...FROM_PARTS.golden_wood!, ...FROM_PARTS.nightglass!, ...FROM_PARTS.moon_wood!];
    // These steps of patches come only from level 5 on, long after the way to the mountain is open: energy comes before them, and that begins with the Wartlock.
    const isLate = (id: RecipeId) => ['neighbours', 'collections', 'benders'].includes(stepOfPatch(id) ?? '');
    expect(recipesOf(true).filter(id => !isOlder(id) && !later.includes(id) && !isLate(id) && stageOf(id) > 1 && !FROM_PARTS.ember?.includes(id) && !FROM_PARTS.living_thread?.includes(id) && !(id in PATCH_PARTS))).toEqual([]);
  });
});

describe('silk', () => {
  /** Everything in Pale silk, by what the recipes take. */
  const worth = (bag: Items) => (bag.pale_silk ?? 0) + 4 * (bag.blue_silk ?? 0) + 16 * (bag.violet_silk ?? 0) + 64 * (bag.golden_silk ?? 0);
  const turner = () => { world = 'gear'; sqlite = new DatabaseSync(':memory:'); start(); const ada = join('Ada'); return { ada, turn: (finer: unknown, up: unknown, all?: unknown) => ada.say({ t: 'ask', feature: 'silk', ask: { finer, up, all } }) }; };
  it('turns both ways, far from a workbench, and is always worth as much as before', () => {
    const { ada, turn } = turner();
    ada.give({ pale_silk: 9, golden_silk: 1 });
    const before = worth(ada.bag());
    turn('blue_silk', true);
    expect(ada.bag()).toMatchObject({ pale_silk: 5, blue_silk: 1, golden_silk: 1 });
    // The second click finds enough, the third doesn't.
    turn('blue_silk', true); turn('blue_silk', true);
    expect(ada.bag()).toMatchObject({ pale_silk: 1, blue_silk: 2 });
    // Two clicks on the only Golden one give four Violet ones, not eight.
    turn('golden_silk', false); turn('golden_silk', false);
    expect(ada.bag()).toMatchObject({ violet_silk: 4 });
    turn('violet_silk', false, true);
    expect(ada.bag()).toMatchObject({ pale_silk: 1, blue_silk: 18 });
    for (const [finer, up] of [['pale_silk', true], ['stone', false], [null, true], ['blue_silk', 'yes'], ['golden_silk', true]] as const) turn(finer, up, true);
    expect(worth(ada.bag())).toBe(before);
  });
  it('stays as it is where the bag has no room for more', () => {
    const { ada, turn } = turner();
    ada.give({ golden_silk: 40 });
    const fill = recipesOf(true).flatMap(id => listItems(RECIPES[id].needs).map(([item]) => item)).filter((item, i, all) => all.indexOf(item) === i && !item.endsWith('_silk'));
    for (const item of fill) ada.give({ [item]: 1 });
    const before = worth(ada.bag());
    turn('golden_silk', false, true);
    // Something stayed Golden, and nothing fell on the ground.
    expect(ada.bag().golden_silk).toBeGreaterThan(0);
    expect(worth(ada.bag())).toBe(before);
  });
});
