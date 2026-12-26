// Alpha 1.0: whom enemies go for, the shield, healing and the glow, what pendants add, the board, levels, and what puzzles teach.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { buildOf, laidBoard } from '../src/rules/features/build';
import { drainPlayer, harm, healsAt, healthOf, HERO, hurtPlayer, impsIn, spawnFoe, WEAPONS } from '../src/rules/features/combat';
import { FIRE, LIGHTNING, THROW } from '../src/rules/features/elements';
import { GLOW, giveGlow, glowLeft, glowOf } from '../src/rules/features/glow';
import { GRUDGE, grudgesOf, TAUNT } from '../src/rules/features/grudges';
import { heal, LANTERN, STAFF } from '../src/rules/features/healing';
import { gainXp, levelOf, pocketsOf, xpUpTo } from '../src/rules/features/levels';
import { boardOf, lay, NOT_NOW } from '../src/rules/features/patchwork';
import { GUARD, isRaised } from '../src/rules/features/shield';
import { teach } from '../src/rules/features/teaching';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { fits, NEW_BOARD, pack, unpack } from '../src/rules/patchwork';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import { FIRST, FROM_BOSSES, KNOWN, TEACHES, WITH_NEEDLE } from '../src/rules/teaches';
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
    said: () => heard.flatMap(m => (m.t === 'say' ? [m.text] : [])),
    learned: () => heard.flatMap(m => (m.t === 'learned' ? [m.recipe] : [])),
  };
}
const health = (m: ReturnType<typeof meadow>, player: Player) => healthOf(m.adventure, player).health;

describe('grudges', () => {
  it('make an enemy turn to someone else only once theirs is clearly bigger, and after a second', () => {
    const m = meadow(), ada = m.join('Ada'), ben = m.join('Ben'), grudges = grudgesOf(m.adventure), imp = m.imp(X, Z + 8);
    grudges.add(ada, imp.id, 100); expect(grudges.against(imp.id)).toBe(ada);
    grudges.add(ben, imp.id, 100 * (1 + GRUDGE.margin)); grudges.step(); expect(grudges.against(imp.id)).toBe(ada);
    grudges.add(ben, imp.id, 1);
    expect(grudges.step()).toEqual([[imp.id, ben.id, 1]]); // everyone sees whom it turns to
    expect(grudges.against(imp.id)).toBe(ada);
    m.run(GRUDGE.turns); expect(grudges.against(imp.id)).toBe(ben);
    grudges.forgive(ben.id); expect(grudges.against(imp.id)).toBe(ada);
    grudges.forgive(ada.id); expect(grudges.against(imp.id)).toBeUndefined();
  });
  it('give way to a taunt for as long as it lasts, whatever they say', () => {
    const m = meadow(), ada = m.join('Ada'), ben = m.join('Ben'), grudges = grudgesOf(m.adventure), imp = m.imp(X, Z + 8);
    grudges.add(ada, imp.id, 1000); grudges.taunt(ben, [imp.id]);
    expect(grudges.against(imp.id)).toBe(ben);
    m.run(TAUNT.lasts - STEP_MS); expect(grudges.against(imp.id)).toBe(ben);
    m.run(2 * STEP_MS); expect(grudges.against(imp.id)).toBe(ada);
  });
});

describe('the shield', () => {
  const guarded = (looks = 0) => { const m = meadow(), ada = m.join('Ada', X, Z, 'acorn_shield'), foe = m.imp(X, Z + 1.4); m.run(100); ada.face = looks; ada.facing = looks; m.ask(ada, 'abilities', { press: 'offhand', dir: looks }); return { m, ada, foe, most: health(m, ada) }; };
  it('stops a blow whole right after it is raised, halves later ones, and does nothing from behind', () => {
    const { m, ada, foe, most } = guarded();
    expect(most).toBe(HERO.health + GUARD.health); expect(isRaised(m.adventure, ada)).toBe(true);
    // The blow goes toward -z, at someone who looks toward +z.
    expect(hurtPlayer(m.adventure, ada, 20, Math.PI, 0, foe.id)).toBe(false); expect(health(m, ada)).toBe(most);
    expect(grudgesOf(m.adventure).against(foe.id)).toBe(ada);
    m.run(HERO.safe + 100);
    expect(hurtPlayer(m.adventure, ada, 20, Math.PI, 0, foe.id)).toBe(true); expect(health(m, ada)).toBe(most - 20 * GUARD.half);
    m.run(HERO.safe + 100);
    expect(hurtPlayer(m.adventure, ada, 20, 0, 0, foe.id)).toBe(true); expect(health(m, ada)).toBe(most - 20 * GUARD.half - 20);
  });
  it('taunts what is near when it goes up, but not each time', () => {
    const { m, ada, foe } = guarded(), taunts = () => m.news('guard').filter(n => 'taunt' in n).length;
    expect(taunts()).toBe(1); expect(grudgesOf(m.adventure).tauntOn(foe.id)?.who).toBe(ada.id);
    for (let i = 0; i < 2; i++) m.ask(ada, 'abilities', { press: 'offhand', dir: 0 });
    expect(isRaised(m.adventure, ada)).toBe(true); expect(taunts()).toBe(1);
  });
  it('goes down when it is put away', () => {
    const { m, ada } = guarded();
    m.adventure.take(ada, { acorn_shield: 1 }); m.run(STEP_MS);
    expect(isRaised(m.adventure, ada)).toBe(false); expect(ada.stride).toBe(1);
  });
});

describe('healing', () => {
  it('comes from the staff in three pulses, and makes a friend hit harder for a while', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'bloom_staff'), ben = m.join('Ben', X, Z + 3);
    drainPlayer(m.adventure, ben, 40); m.run(100);
    const before = health(m, ben), all = STAFF.pulses.reduce((sum, p) => sum + p.heals, 0);
    m.punch(ada, 0, ben); m.run(STAFF.pulses[0].at + 100); expect(health(m, ben)).toBe(before + STAFF.pulses[0].heals); expect(glowLeft(m.adventure, ben)).toBe(0);
    m.run(WEAPONS.bloom_staff.moves[0].time - STAFF.pulses[0].at); expect(health(m, ben) - before - all).toBeLessThanOrEqual(1); expect(health(m, ben)).toBeGreaterThanOrEqual(before + all); // a little comes back by itself
    expect(glowOf(m.adventure, ben)).toBe(GLOW.stronger); expect(glowOf(m.adventure, ada)).toBe(1);
    m.run(GLOW.lasts); expect(glowOf(m.adventure, ben)).toBe(1);
  });
  it('never gives more than someone is missing, and only that makes enemies angry at the healer', () => {
    const m = meadow(), ada = m.join('Ada'), ben = m.join('Ben', X, Z + 3), imp = m.imp(X, Z + 9), grudges = grudgesOf(m.adventure);
    grudges.add(ben, imp.id, 4);
    expect(heal(m.adventure, ada, ben, 10, 'staff', null)).toBe(0); expect(grudges.has(imp.id, ada.id)).toBe(false);
    drainPlayer(m.adventure, ben, 6);
    expect(heal(m.adventure, ada, ben, 10, 'staff', null)).toBe(6); expect(grudges.has(imp.id, ada.id)).toBe(true);
    m.run(GRUDGE.turns + 100); expect(grudges.against(imp.id)).toBe(ada);
  });
  it('waits in a lantern’s light for whoever needs it, and goes out after a while', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'glow_lantern'), ben = m.join('Ben', X + 6, Z), out = () => m.news('healing').filter(n => 'out' in n);
    drainPlayer(m.adventure, ben, 30); m.run(100);
    const before = health(m, ben), light = () => m.ask(ada, 'abilities', { press: 'offhand', dir: 0, x: X, z: Z + 3 });
    light(); m.run(200); expect(out()).toEqual([]);
    m.adventure.moveTo(ben, X, Z + 3); m.run(100);
    expect(out()).toMatchObject([{ to: ben.id }]); expect(health(m, ben)).toBe(before + LANTERN.heals);
    light(); m.run(100); expect(m.news('healing').filter(n => 'light' in n)).toHaveLength(1); // it isn't ready yet
    m.adventure.moveTo(ben, X + 6, Z); m.run(LANTERN.wait); light(); m.run(LANTERN.lasts + 100);
    expect(out()).toHaveLength(2); expect(out()[1]).toMatchObject({ to: null });
  });
});

describe('pendants', () => {
  /** What the friends of the enemy that Ada throws at lose. */
  const thrown = (pendant: ItemId) => {
    const m = meadow(), ada = m.join('Ada', X, Z, pendant), first = m.imp(X, Z + 4), second = m.imp(X, Z + 4 + THROW.blast - 0.3);
    m.ask(ada, 'abilities', { press: 'pendant', dir: 0 }); m.run(200);
    return { m, ada, lost: [first, second].map(imp => 1000 - imp.hp) };
  };
  it('throw something that hits the first enemy in its way, and those beside it less', () => {
    for (const pendant of ['lightning_pendant', 'life_pendant'] as const) expect(thrown(pendant).lost, pendant).toEqual([THROW.damage, THROW.near]);
  });
  it('wait for the next throw, and throw harder in a glow', () => {
    const { m, ada } = thrown('lightning_pendant'), [first] = [...impsIn(m.adventure).values()], throws = () => m.news('elements').filter(n => n.t === 'throw').length;
    m.ask(ada, 'abilities', { press: 'pendant', dir: 0 }); expect(throws()).toBe(1);
    m.run(THROW.every); first!.x = X; first!.z = Z + 4;
    const before = first!.hp; giveGlow(m.adventure, ada);
    m.ask(ada, 'abilities', { press: 'pendant', dir: 0 }); expect(throws()).toBe(2); expect(before - first!.hp).toBeCloseTo(THROW.damage * GLOW.stronger);
  });
  it('make a sword burn, or let its blows jump, when they touch it on the board', () => {
    const swing = (id: 'fire' | 'damage') => {
      const m = meadow(), ada = m.join('Ada', X, Z, 'needle'); m.ask(ada, 'build', { board: id }); m.run(100);
      const first = m.imp(X, Z + 1.5), second = m.imp(X, Z + 1.5 + LIGHTNING.reach - 0.4), { stronger, element } = buildOf(m.adventure, ada).slots.weapon!;
      m.punch(ada, 0); m.run(FIRE.bites * FIRE.every + 400);
      return { element, blow: WEAPONS.thorn_sword.moves[0].damage * stronger, lost: 1000 - first.hp, beside: 1000 - second.hp };
    };
    const fire = swing('fire'), lightning = swing('damage');
    expect([fire.element, lightning.element]).toEqual(['fire', 'lightning']);
    expect(Math.abs(fire.lost - fire.blow * (1 + FIRE.part))).toBeLessThan(0.5); expect(fire.beside).toBe(0);
    expect(Math.abs(lightning.lost - lightning.blow)).toBeLessThan(0.1); expect(Math.abs(lightning.beside - lightning.blow * LIGHTNING.part)).toBeLessThan(0.1);
  });
});

describe('the board', () => {
  it('is only there for whoever has a needle', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'thorn_sword', 'cloth_heart');
    lay(m.adventure, ada, laidBoard('damage')); expect(boardOf(m.adventure, ada)).toBe(NEW_BOARD); expect(buildOf(m.adventure, ada).slots.weapon).toMatchObject({ item: 'thorn_sword', stronger: 1 });
  });
  it('holds only what someone has, in as many pockets as their level gives', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'needle', 'thorn_sword', 'cloth_heart'), wanted = laidBoard('tank');
    m.ask(ada, 'patchwork', { board: pack(wanted) as unknown as Record<string, unknown> });
    const board = boardOf(m.adventure, ada);
    for (const { item } of board.pieces) expect(m.adventure.bag(ada)[item], item).toBeGreaterThan(0);
    expect(board.pieces.filter(p => p.item === 'cloth_heart').length).toBeLessThanOrEqual(1);
    expect(board.spaces.length + 2).toBeLessThanOrEqual(pocketsOf(m.adventure, ada));
  });
  it('can’t be changed in a fight', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'needle', 'thorn_sword', 'cloth_heart'), before = pack(boardOf(m.adventure, ada));
    hurtPlayer(m.adventure, ada, 5, 0, 0); m.run(100);
    expect(healsAt(m.adventure, ada)).toBeGreaterThan(m.adventure.now);
    m.ask(ada, 'patchwork', { board: pack({ ...NEW_BOARD, patch: { x: 0, y: 0, turn: 0 } }) as unknown as Record<string, unknown> });
    expect(m.said()).toContain(NOT_NOW); expect(pack(boardOf(m.adventure, ada))).toEqual(before);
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
  it('has patches only once someone has a needle, and a pendant for what a boss drops', () => {
    const m = meadow(LANDS[WORLDS.gear]()), ada = m.join('Ada');
    m.run(STEP_MS); for (const patch of WITH_NEEDLE) expect(m.adventure.knows(patch)).toBe(false);
    m.adventure.give(ada, { needle: 1, living_thread: 1 }); m.run(STEP_MS);
    for (const recipe of [...WITH_NEEDLE, FROM_BOSSES.living_thread!]) expect(m.adventure.knows(recipe)).toBe(true);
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
