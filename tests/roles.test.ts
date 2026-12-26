// Alpha 1.0: whom enemies go for, the shield, healing and the glow, what pendants add, the board, levels, and what puzzles teach.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { laidBoard } from '../src/rules/features/build';
import { harm, healthOf, spawnFoe } from '../src/rules/features/combat';
import { giveGlow, glowOf } from '../src/rules/features/glow';
import { gainXp, levelOf, pocketsOf, xpUpTo } from '../src/rules/features/levels';
import { boardOf } from '../src/rules/features/patchwork';
import { teach } from '../src/rules/features/teaching';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { fits, pack, unpack } from '../src/rules/patchwork';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import { FIRST, KNOWN, TEACHES } from '../src/rules/teaches';
import { World, type Player } from '../src/rules/world';
import type { ItemId } from '../src/rules/items';

const valley = LANDS['valley-1'](), OPEN: WorldMap = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] }, { x: X, z: Z } = OPEN.spawn;

/** A world with gear, on open grass unless a land is given. */
function meadow(map = OPEN) {
  let now = 1e12, roll = 7;
  const world = new World(map), heard: ServerMessage[] = [], notes = new Map<string, unknown>(), skip = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => (roll = (roll * 16807) % 2147483647) / 2147483647, cleared: skip, tell: m => { heard.push(m); },
    keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: (key, value) => { notes.set(key, value); } },
  }, true, true);
  const ask = (player: Player, feature: Extract<ClientMessage, { t: 'ask' }>['feature'], what: Record<string, unknown>) => adventure.receive(player, { t: 'ask', feature, ask: what } as Extract<ClientMessage, { t: 'ask' }>);
  return {
    adventure, notes, ask,
    join(name: string, x = X, z = Z, ...items: ItemId[]) {
      const player = world.join(name, 0, { x, z, facing: 0 });
      adventure.joined(player);
      for (const item of items) adventure.give(player, { [item]: 1 });
      return player;
    },
    /** An enemy that stands still, and never dies of what these tests do. */
    imp(x: number, z: number) { const imp = spawnFoe(adventure, 'cub', x, z)!; imp.hp = 1000; imp.state = 'hurt'; return imp; },
    run(ms: number, each = () => {}) { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; each(); world.step(STEP_MS); adventure.step(); } },
    punch: (player: Player, dir: number, at?: Player) => ask(player, 'combat', { punch: dir, seen: now, ...(at && { at: [at.x, at.z] }) }),
    news: (feature: string) => heard.flatMap(m => (m.t === 'news' && m.feature === feature ? [m.news as Record<string, unknown>] : [])),
    learned: () => heard.flatMap(m => (m.t === 'learned' ? [m.recipe] : [])),
  };
}

describe('the board', () => {
  it('holds only what someone has, in as many pockets as their level gives', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'needle', 'thorn_sword', 'cloth_heart'), wanted = laidBoard('tank');
    m.ask(ada, 'patchwork', { board: pack(wanted) as unknown as Record<string, unknown> });
    const board = boardOf(m.adventure, ada);
    for (const { item } of board.pieces) expect(m.adventure.bag(ada)[item], item).toBeGreaterThan(0);
    expect(board.pieces.filter(p => p.item === 'cloth_heart').length).toBeLessThanOrEqual(1);
    expect(board.spaces.length + 2).toBeLessThanOrEqual(pocketsOf(m.adventure, ada));
  });
  it('comes back the same from a save, and nothing broken gets in', () => {
    for (const id of ['tank', 'healer', 'sickle', 'damage', 'fire', 'alone'] as const) {
      const board = laidBoard(id); expect(unpack(JSON.parse(JSON.stringify(pack(board))))).toEqual(board);
      for (const piece of board.pieces) expect(fits({ ...board, pieces: board.pieces.filter(p => p !== piece) }, piece), `${piece.item} in ${id}`).toBe(true);
    }
    for (const wrong of [null, 7, 'x', [], {}, { patch: 'x' }, { patch: [0, 0, 0], spaces: 3, pieces: [] }]) expect(unpack(wrong)).toBeNull();
  });
});

describe('levels', () => {
  it('take enough XP and a shrine that someone hasn’t used, and give a pocket each', () => {
    const m = meadow(LANDS[WORLDS.gear]()), shrines = m.adventure.thingsOf('shrine'), [first, second] = shrines, ada = m.join('Ada', first!.x + 1.5, first!.z);
    const use = (shrine: typeof first) => { m.adventure.moveTo(ada, shrine!.x + 1.5, shrine!.z); m.ask(ada, 'levels', { shrine: shrine!.id }); return levelOf(m.adventure, ada); };
    expect(shrines.length).toBeGreaterThanOrEqual(9); expect(new Set(shrines.map(s => s.state.name)).size).toBe(shrines.length);
    expect(use(first)).toBe(1);
    gainXp(m.adventure, ada, xpUpTo(3) - 1, 'fight');
    expect(use(first)).toBe(2); expect(pocketsOf(m.adventure, ada)).toBe(3);
    expect(use(second)).toBe(2); gainXp(m.adventure, ada, 1, 'fight');
    expect(use(first)).toBe(2); expect(use(second)).toBe(3);
    expect(m.notes.get('levels:shrines:ada')).toEqual([first!.state.name, second!.state.name]); expect(m.notes.get('levels:xp:ada')).toBe(xpUpTo(3));
  });
});

describe('what puzzles teach', () => {
  it('begins with the same recipes in order, once for each puzzle, and gives what wakes a boss to everyone', () => {
    const m = meadow(LANDS[WORLDS.gear]()), ada = m.join('Ada');
    expect(m.learned()).toEqual(expect.arrayContaining([...KNOWN]));
    const before = m.learned().length;
    for (const puzzle of ['garden1', 'garden1', 'garden2', 'garden4']) teach(m.adventure, puzzle);
    expect(m.learned().slice(before)).toEqual(FIRST.slice(0, 3));
    expect(m.adventure.bag(ada)[TEACHES.garden2!.gives!]).toBe(1);
    const ben = m.join('Ben'); expect(m.adventure.bag(ben)[TEACHES.garden2!.gives!]).toBe(1);
  });
});

it('nothing of this is in a world without gear', () => {
  const world = new World(OPEN), skip = () => {}, plain = new Adventure(world, NEW_ADVENTURE, { now: () => 1e12, random: () => 0.5, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, true);
  const ada = world.join('Ada', 0, { x: X, z: Z, facing: 0 }); plain.joined(ada);
  const imp = spawnFoe(plain, 'cub', X, Z + 3)!;
  plain.receive(ada, { t: 'ask', feature: 'levels', ask: { xp: 1000 } }); plain.receive(ada, { t: 'ask', feature: 'build', ask: { board: 'tank' } });
  giveGlow(plain, ada); harm(plain, ada, imp, 1);
  expect([levelOf(plain, ada), plain.bag(ada), glowOf(plain, ada)]).toEqual([1, {}, 1]);
});

describe('food', () => {
  const hurtTo = (m: ReturnType<typeof meadow>, who: Player, health: number) => { (healthOf(m.adventure, who) as { health: number }).health = health; };
  it('gives a star berry’s health back bit by bit, also in a fight, and only one berry at a time', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'starberry', 'starberry', 'starberry');
    // Somebody is after Ada the whole time, so nothing else gives any health.
    const imp = m.imp(X + 3, Z), after = () => { imp.target = ada.id; imp.state = 'hurt'; };
    after();
    hurtTo(m, ada, 40);
    m.ask(ada, 'food', { eat: 'starberry' }); m.ask(ada, 'food', { eat: 'starberry' }); m.ask(ada, 'food', { eat: 'dewberry' });
    expect(m.adventure.bag(ada).starberry).toBe(2);
    m.run(10_000, after);
    expect(healthOf(m.adventure, ada).health).toBe(50);
    m.run(15_000, after);
    expect(healthOf(m.adventure, ada).health).toBe(60);
    m.ask(ada, 'food', { eat: 'starberry' });
    expect(m.adventure.bag(ada).starberry).toBe(1);
  });
});

describe('the pail', () => {
  it('is empty until it is filled at the water, and everyone hears what is left', () => {
    const m = meadow(LANDS[WORLDS.gear]()), { wild, size } = m.adventure.land.map;
    const by = (() => { for (let z = 1; z < size; z += 0.5) for (let x = 1; x < size; x += 0.5) if (Math.abs(wild!.shore(x, z) - 0.6) < 0.2 && m.adventure.land.isFree(x, z, 0.4)) return { x, z }; throw new Error('No shore'); })();
    const ada = m.join('Ada', by.x, by.z, 'pail');
    expect(m.news('farming').at(-1)).toEqual({ who: ada.id, water: 0 });
    m.ask(ada, 'farming', { fill: true });
    expect(m.news('farming').at(-1)).toEqual({ who: ada.id, water: 5, fills: true });
  });
});
