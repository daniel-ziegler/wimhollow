// Alpha 1.0: whom enemies go for, the shield, healing and the glow, what pendants add, the board, levels, and what puzzles teach.
import { afterEach, describe, expect, it } from 'vitest';
import { fightOf } from '../src/client/fight';
import { Game } from '../src/client/game';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { windowsOf, oddsOf, RARITIES, workOf, type AxeId } from '../src/rules/chopping';
import { DASH, STEP_MS } from '../src/rules/config';
import { BLADE_WAYS, ONE_BY_ONE, sweepTime, touches } from '../src/rules/features/blade-way';
import { boardWith, laidBoard } from '../src/rules/features/build';
import { chainOf, drainPlayer, harm, healthOf, HERO, hurtPlayer, isDown, KILLED, kinOf, spawnFoe, STRUCK, SWUNG, WEAPONS, zap, type Weapon, type WeaponName } from '../src/rules/features/combat';
import { RIPE } from '../src/rules/crops';
import { pick } from '../src/rules/features/farming';
import { fedOf } from '../src/rules/features/fed';
import { eat as eatNow } from '../src/rules/features/food';
import { FOODS, SAVES_AGAIN, type FoodId } from '../src/rules/food';
import { COMBAT, inCombat } from '../src/rules/features/in-combat';
import { lightAt, snapsTo, WAVES_OF_LIGHT } from '../src/rules/features/healing';
import { strike as ghost } from '../src/rules/features/echoes';
import { wornBy } from '../src/rules/features/gear';
import { giveGlow, glowOf } from '../src/rules/features/glow';
import { IMP_KIND_IDS, isLarge } from '../src/rules/features/kinds';
import { rankOf } from '../src/rules/features/kinds/ranks';
import { carriesOn, carrySteps, lungeOf, lungeSteps, stabsOf } from '../src/rules/features/spear';
import { isAway } from '../src/rules/features/shield';
import { gainXp, levelOf, pocketsOf, xpUpTo, MOST_LEVEL } from '../src/rules/features/levels';
import { boardOf, lay } from '../src/rules/features/patchwork';
import { GHOST, isMarked } from '../src/rules/features/nightglass-shield';
import { sentBy } from '../src/rules/features/sent';
import { setRose } from '../src/rules/features/rose';
import { foughtWith, isPatchTime, isStepOpen, openStep } from '../src/rules/features/patch-steps';
import { PATCH_STEPS } from '../src/rules/patch-order';
import { teach, trickle } from '../src/rules/features/teaching';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { fits, needsPendant, pack, unpack } from '../src/rules/patchwork';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import type { Thing } from '../src/rules/things';
import { FIRST, KNOWN, TEACHES } from '../src/rules/teaches';
import { notePulling } from '../src/rules/pulling';
import { World, type Player } from '../src/rules/world';
import { RECIPES, type ItemId } from '../src/rules/items';
import { RELEASES, SPIRIT } from '../src/rules/spirit';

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
    adventure, world, notes, ask,
    join(name: string, x = X, z = Z, ...items: ItemId[]) {
      const player = world.join(name, 0, { x, z, facing: 0 });
      adventure.joined(player);
      for (const item of items) adventure.give(player, { [item]: 1 });
      return player;
    },
    /** An enemy that stands still, and never dies of what these tests do. */
    imp(x: number, z: number) { const imp = spawnFoe(adventure, 'cub', x, z)!; imp.hp = 1000; imp.state = 'hurt'; return imp; },
    run(ms: number, each = () => {}) { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; each(); world.step(STEP_MS); adventure.step(); } },
    now: () => now,
    punch: (player: Player, dir: number, at?: Player) => ask(player, 'combat', { punch: dir, seen: now, ...(at && { at: [at.x, at.z] }) }),
    news: (feature: string) => heard.flatMap(m => (m.t === 'news' && m.feature === feature ? [m.news as Record<string, unknown>] : [])),
    learned: () => heard.flatMap(m => (m.t === 'learned' ? [m.recipe] : [])),
  };
}

it('is in combat only through an enemy that is after someone or a friend close by', () => {
  const m = meadow(), ada = m.join('Ada', X, Z, 'thorn_sword'), ben = m.join('Ben', X + COMBAT.friend - 1, Z), cy = m.join('Cy', X + COMBAT.friend + 2, Z), all = () => [ada, ben, cy].map(p => inCombat(m.adventure, p));
  for (let i = 0; i < 5; i++) { m.punch(ada, 0); m.run(700); }
  expect(all()).toEqual([false, false, false]);
  const foe = m.imp(X, Z + 2), hold = (target: number | null) => () => { Object.assign(foe, { target, state: 'hurt', x: X, z: Z + 2 }); };
  m.run(500, hold(null)); expect(all()).toEqual([false, false, false]);
  m.run(500, hold(ada.id)); expect(all()).toEqual([true, true, false]);
  m.run(COMBAT.lasts - 300, hold(null)); expect(all()).toEqual([true, true, false]);
  m.run(600, hold(null)); expect(all()).toEqual([false, false, false]);
  // A blow of one that is after nobody any more, and what someone pays with their own health.
  drainPlayer(m.adventure, cy, 5, true); expect(all()).toEqual([false, false, false]);
  hurtPlayer(m.adventure, cy, 5, 0, 0); expect(all()).toEqual([false, false, true]);
});

describe('the board', () => {
  it('takes one more patch on a weapon of rose quartz, and never on the word of a browser', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'needle', 'moonsliver'), says = boardOf(m.adventure, ada), lies = { ...says, pieces: says.pieces.map(p => ({ ...p, rose: true as const })) }, isRose = () => boardOf(m.adventure, ada).pieces.some(p => p.rose);
    lay(m.adventure, ada, unpack(pack(lies))!);
    expect(isRose()).toBe(false);
    setRose(m.adventure, ada, 'moonsliver', true);
    expect(isRose()).toBe(true);
    expect(unpack(pack(boardOf(m.adventure, ada)))).toEqual(boardOf(m.adventure, ada));
  });
  it('holds only what someone has, in as many pockets as their level gives', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'needle', 'thorn_sword', 'cloth_heart'), wanted = laidBoard('tank');
    m.ask(ada, 'patchwork', { board: pack(wanted) as unknown as Record<string, unknown> });
    const board = boardOf(m.adventure, ada);
    for (const { item } of board.pieces) expect(m.adventure.bag(ada)[item], item).toBeGreaterThan(0);
    expect(board.pieces.filter(p => p.item === 'cloth_heart').length).toBeLessThanOrEqual(1);
    expect(board.spaces.length).toBeLessThanOrEqual(pocketsOf(m.adventure, ada));
  });
  it('always has every pocket on it: those that waited in an old save go on, and nobody can take one off', () => {
    const m = meadow(), old = { spaces: [[3, 2], [4, 2]], pieces: [['thorn_sword', 2, 1, 0], ['cloth_heart', 3, 2, 0]] };
    m.adventure.remember('levels:xp:ada', xpUpTo(5)); m.adventure.remember('levels:shrines:ada', ['a', 'b', 'c', 'd']); m.adventure.remember('patchwork:board:ada', old);
    const ada = m.join('Ada', X, Z, 'needle', 'thorn_sword', 'cloth_heart'), many = pocketsOf(m.adventure, ada), board = boardOf(m.adventure, ada);
    expect(many).toBeGreaterThan(2); expect(board.spaces.length).toBe(many);
    expect(board.spaces.slice(0, 2)).toEqual(old.spaces);
    m.ask(ada, 'patchwork', { board: old as unknown as Record<string, unknown> });
    expect(pack(boardOf(m.adventure, ada)).pieces).toEqual(old.pieces); expect(boardOf(m.adventure, ada).spaces.length).toBe(many);
  });
  it('comes back the same from a save, and nothing broken gets in', () => {
    for (const id of ['tank', 'healer', 'sickle', 'damage', 'fire', 'alone'] as const) {
      const board = laidBoard(id); expect(unpack(JSON.parse(JSON.stringify(pack(board))))).toEqual(board);
      for (const piece of board.pieces) expect(fits({ ...board, pieces: board.pieces.filter(p => p !== piece) }, piece), `${piece.item} in ${id}`).toBe(true);
    }
    for (const wrong of [null, 7, 'x', [], {}, { patch: 'x' }, { patch: [0, 0, 0], spaces: 3, pieces: [] }]) expect(unpack(wrong)).toBeNull();
  });
});

describe('a wide swing that hits one after the other', () => {
  const around = (dash: number | null, over = false) => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'greatsword'), done: string[] = [];
    m.run(4000);
    // The third blow goes from behind them to behind them on the other side.
    const punch = () => { m.ask(ada, 'combat', { punch: 0, seen: m.adventure.now, ...(over && { over }) }); };
    punch(); m.run(620); punch(); m.run(620);
    const imps = [-1.7, 0, 1.7, 2.6].map(way => over ? -way : way).map(way => m.imp(X + Math.sin(way) * 1.5, Z + Math.cos(way) * 1.5)), at: number[] = [];
    const struck = () => { done.push('struck'); }, swung = () => { done.push('swung'); };
    STRUCK.push(struck); SWUNG.push(swung); punch();
    let ms = 0; m.run(1000, () => { ms += STEP_MS; if (ms === dash) ada.dashes++; imps.forEach((imp, i) => { if (imp.hp < 1000) at[i] ??= ms; }); });
    STRUCK.splice(STRUCK.indexOf(struck), 1); SWUNG.splice(SWUNG.indexOf(swung), 1);
    return { at, done, lost: imps.map(imp => 1000 - imp.hp) };
  };
  const tried = <T,>(run: () => T): T => { const was = ONE_BY_ONE.on; ONE_BY_ONE.on = true; try { return run(); } finally { ONE_BY_ONE.on = was; } };
  it('hits everyone once, in the order of the blade, and what a blow sets off comes once', () => {
    const { at, done, lost } = tried(() => around(null));
    expect(lost.every(much => much === lost[0] && much > 0), String(lost)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at); expect(at[3]! - at[0]!).toBeGreaterThanOrEqual(STEP_MS * 2);
    expect(done).toEqual(['struck', 'struck', 'struck', 'struck', 'swung']);
  });
  it('does the same from the other side, when the round is turned around', () => {
    expect(tried(() => around(null, true))).toEqual(tried(() => around(null)));
  });
  it('leaves out whoever the blade had not come to when they dashed away', () => {
    const { done, lost } = tried(() => around(650));
    expect(lost[0]).toBeGreaterThan(0); expect(lost[3]).toBe(0);
    expect(done.filter(d => d === 'swung')).toHaveLength(1); expect(done).toHaveLength(lost.filter(much => much > 0).length + 1);
  });
  it('beats an enemy once, also one that the same swing has beaten already by what it set off', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'greatsword'), beaten: number[] = [];
    m.run(4000); m.punch(ada, 0); m.run(620); m.punch(ada, 0); m.run(620);
    const imps = [-0.6, 0.6].map(way => m.imp(X + Math.sin(way) * 1.4, Z + Math.cos(way) * 1.4));
    // As the spice Peppery does: the first hit burns everyone around.
    const burst: (typeof STRUCK)[number] = (adventure, { player }) => { for (const imp of imps) harm(adventure, player, imp, 1000); }, count: (typeof KILLED)[number] = (_, _player, imp) => { beaten.push(imp.id); };
    const was = ONE_BY_ONE.on; ONE_BY_ONE.on = false; STRUCK.push(burst); KILLED.push(count);
    try { m.punch(ada, 0); m.run(1000); } finally { ONE_BY_ONE.on = was; STRUCK.splice(STRUCK.indexOf(burst), 1); KILLED.splice(KILLED.indexOf(count), 1); }
    expect(beaten.sort()).toEqual(imps.map(imp => imp.id).sort());
  });
  it('goes for a ghost too, and each is hit once', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'greatsword');
    m.run(4000);
    const imps = [-1.7, 0, 1.7, 3.1].map(way => m.imp(X + Math.sin(way) * 1.5, Z + Math.cos(way) * 1.5)), hits: number[] = [], at: number[] = [];
    let ms = 0, done = 0;
    ghost(m.adventure, ada, { item: 'greatsword', slot: 'weapon', move: 2, element: null, dir: 0, to: null }, through => { through({ x: X, z: Z }, imps, who => { const i = imps.indexOf(who as (typeof imps)[number]); at[i] = ms; hits.push(i); }, () => { done++; expect(hits).toHaveLength(4); }); });
    m.run(1200, () => { ms += STEP_MS; });
    expect(hits).toEqual([0, 1, 2, 3]); expect(at[3]! - at[0]!).toBeGreaterThanOrEqual(STEP_MS); expect(done).toBe(1);
  });
  it('is over before the next swing begins, wherever somebody stands', () => {
    for (const [name, ways] of Object.entries(BLADE_WAYS)) ways!.forEach((blade, i) => {
      if (!blade) return;
      const weapon: Weapon = WEAPONS[name as WeaponName], move = weapon.moves[i]!, { from, to } = sweepTime(blade, move.arc ?? weapon.arc);
      expect(move.contact + from, `${name} ${i}`).toBeGreaterThanOrEqual(0); expect(move.contact + to, `${name} ${i}`).toBeLessThan(move.time);
      for (let way = -3.1; way < 3.1; way += 0.1) expect(Number.isFinite(touches(blade, way))).toBe(true);
    });
  });
});

describe("the Silver Spear's lunge", () => {
  /** Charges for so long, lets go toward +x, and sends the steps that a browser sends, `late` milliseconds after. */
  const lunge = (stabs: number, late: number, map = OPEN, gaps: readonly number[] = [], far = lungeOf(stabs), on = false) => {
    const m = meadow(map), ada = m.join('Ada', X, Z, 'edelweiss_spear');
    m.run(4000);
    m.ask(ada, 'spear', { hold: true }); m.run([100, 500, 1000][stabs - 1]!);
    // Enemies walk about, so they only come as it begins.
    const imps = gaps.map(gap => m.imp(X + gap, Z));
    m.ask(ada, 'spear', { stabs, far }); m.ask(ada, 'abilities', { press: 'offhand', dir: Math.PI / 2 });
    let seq = 0; m.run(late);
    const go = (steps: number[]) => { for (const part of steps) { m.world.receive(ada, ++seq, [{ dx: 0, dz: 0, pull: [part, 0] }]); m.run(STEP_MS); } };
    go(lungeSteps(Math.min(far, 12)));
    // The stabs after the dash carry them on.
    if (on) for (const move of stabsOf(stabs).slice(1)) { m.run(50); go(carrySteps(carriesOn(move), move, 1)); }
    m.run(1500);
    return { m, ada, gone: ada.x - X, harm: imps.map(imp => 1000 - imp.hp) };
  };
  it('goes as far on the server as in the browser, and nobody gets more or gets it without the stabs', () => {
    for (const stabs of [1, 2, 3]) for (const late of [0, 100]) expect(lunge(stabs, late).gone, `${stabs} stabs`).toBeCloseTo(lungeOf(stabs), 1);
    for (const stabs of [2, 3]) expect(lunge(stabs, 0, OPEN, [], undefined, true).gone).toBeCloseTo(lungeOf(stabs) + stabsOf(stabs).slice(1).reduce((sum, move) => sum + carriesOn(move), 0), 1);
    expect(lunge(1, 0, OPEN, [], 11).gone).toBeLessThan(8);
    const m = meadow(), ada = m.join('Ada', X, Z, 'edelweiss_spear');
    m.run(1000);
    lungeSteps(12).forEach((part, i) => { m.world.receive(ada, i + 1, [{ dx: 0, dz: 0, pull: [part, 0] }]); m.run(STEP_MS); });
    expect(ada.x - X).toBeLessThan(6);
  });
  it('hits whoever it stops at with every stab, also when the steps come late, and nobody behind', () => {
    for (const late of [0, 100]) for (const far of [0, 1, 3, 6.5]) {
      const { harm } = lunge(3, late, OPEN, [-2, far + 2], far);
      expect(harm[0]).toBe(0);
      expect(harm[1], `${far} tiles, ${late} ms late`).toBeGreaterThanOrEqual(50);
    }
  });
  it('is stopped by water', () => {
    const size = OPEN.size, map: WorldMap = { ...OPEN, tiles: OPEN.tiles.map((t, i) => (Math.abs(i % size - (Math.floor(X) + 4)) < 2 ? 'water' : t)) };
    expect(lunge(3, 0, map).gone).toBeLessThan(4);
  });
});

describe('the flying slash of the Silver Sword', () => {
  afterEach(() => { SPIRIT.on = false; });
  /** Presses once with an enemy that far to the right, and says whether it was hit. */
  const meets = (right: number, on: number, foe: Parameters<typeof spawnFoe>[1] = 'cub', walks = 0, late = 0) => {
    SPIRIT.on = true; const m = meadow(), ada = m.join('Ada', X, Z, 'moonsliver', 'yellow_pendant'); for (const wear of ['moonsliver', 'yellow_pendant'] as const) m.ask(ada, 'gear', { wear }); m.run(300);
    const imp = spawnFoe(m.adventure, foe, X, Z)!; let x = X - right - walks * 0.7; Object.assign(imp, { hp: 1000, x, z: Z + on });
    const stays = () => { x += walks * STEP_MS / 1000; Object.assign(imp, { state: 'hurt', x, z: Z + on }); };
    m.run(700, stays); m.ask(ada, 'abilities', { press: 'offhand', dir: 0, seen: m.now() - late }); m.run(700, stays);
    return imp.hp < 1000;
  };
  it('hits a wide enemy at its edge, and nobody behind', () => {
    expect(meets(1.8, 2)).toBe(true); expect(meets(2.6, 2)).toBe(false); expect(meets(0, -0.6)).toBe(false);
    expect(meets(2.4, 2, 'barkguard')).toBe(true); expect(meets(2.4, 2)).toBe(false);
  });
  it('hits as far as its light is plain to see', () => { expect(meets(0, 7.6)).toBe(true); expect(meets(0, 8.4)).toBe(false); });
  it('hits whoever runs where the player saw them', () => {
    // 200 ms behind, somebody who runs to the right is still in it on the screen.
    expect(meets(1.35, 2, 'cub', -4, 200)).toBe(true); expect(meets(1.35, 2, 'cub', -4, 0)).toBe(false);
  });
});

describe('a shield as the weapon', () => {
  const armed = (item: ItemId, map = OPEN) => { SPIRIT.on = true; const m = meadow(map), ada = m.join('Ada', X, Z, item, 'yellow_pendant'); for (const wear of [item, 'yellow_pendant'] as const) m.ask(ada, 'gear', { wear }); m.run(300); return { m, ada, toss: () => m.ask(ada, 'abilities', { press: 'offhand', dir: Math.PI / 2 }) }; };
  afterEach(() => { SPIRIT.on = false; });
  it('flies out and back, hits both ways, and is always caught, also by whoever walks off', () => {
    for (const item of ['silver_shield', 'acorn_shield'] as const) {
      const { m, ada, toss } = armed(item), foe = m.imp(X + 3, Z), stays = () => { foe.x = X + 3; foe.z = Z; };
      toss(); m.run(450, stays); expect(isAway(m.adventure, ada), item).toBe(true); ada.x -= 6; m.run(2000, stays);
      expect(isAway(m.adventure, ada), item).toBe(false);
      expect(m.news('combat').filter(n => n.hit === foe.id).length, item).toBe(2);
    }
  });
  it('pulls whoever it hits in front of the hand, never into anybody or through a wall, and only the silver one does', () => {
    const goes = (item: ItemId, map = OPEN) => { const { m, ada, toss } = armed(item, map), foe = m.imp(X + 3.6, Z); toss(); m.run(2000, () => { foe.state = 'hurt'; }); return Math.hypot(foe.x - ada.x, foe.z - ada.z); };
    const near = goes('silver_shield'); expect(near).toBeGreaterThan(0.8); expect(near).toBeLessThan(2);
    expect(goes('acorn_shield')).toBeGreaterThan(3);
    // Water between them, which the shield flies over.
    const size = OPEN.size, water: WorldMap = { ...OPEN, tiles: OPEN.tiles.map((t, i) => (i % size === Math.floor(X) + 2 ? 'water' : t)) };
    expect(goes('silver_shield', water)).toBeGreaterThan(2.2);
  });
});

describe("the Wooden Staff's beam", () => {
  it('stops and begins again at once, but never shortens the swing of another weapon', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'bloom_staff', 'acorn_shield', 'needle', 'life_pendant'), bo = m.join('Bo', X + 3, Z), cy = m.join('Cy', X - 3, Z), swings = () => m.news('combat').filter(n => n.swing === ada.id).length;
    m.run(200);
    m.punch(ada, 0, bo); m.run(300); m.punch(ada, 0, bo); expect(swings()).toBe(1);
    m.ask(ada, 'healing', { stop: true }); m.punch(ada, 0, bo); expect(swings()).toBe(2);
    // Every cast goes on at the one it is on. Only `turn` moves it.
    m.run(1850); m.punch(ada, 0, cy);
    expect(m.news('healing').filter(n => 'beam' in n).map(n => n.to)).toEqual([bo.id, bo.id, bo.id]);
    // Pointing at somebody else moves it there at once, in the middle of a cast. Pointing at nobody doesn't.
    m.ask(ada, 'healing', { turn: [X, Z + 6] }); expect(m.news('healing').at(-1)).not.toHaveProperty('turns');
    m.ask(ada, 'healing', { turn: [cy.x, cy.z] }); expect(m.news('healing').at(-1)).toEqual({ turns: ada.id, to: cy.id, foe: null });
    m.ask(ada, 'healing', { turn: [bo.x, bo.z] });
    // Whoever dies or walks away lets it go, and the next one can begin.
    m.adventure.moveTo(bo, X + 20, Z); m.run(100); expect(m.news('healing').at(-1)).toMatchObject({ ends: ada.id, lost: true });
    m.punch(ada, 0, cy); expect(m.news('healing').filter(n => 'beam' in n).at(-1)!.to).toBe(cy.id);
    m.run(100); m.adventure.take(ada, { bloom_staff: 1 }); m.adventure.give(ada, { greatsword: 1 }); m.run(1900);
    const before = swings(); m.punch(ada, 0); m.ask(ada, 'healing', { stop: true }); m.punch(ada, 0); expect(swings()).toBe(before + 1);
  });
  it('always finds the enemy nearest the mouse, wherever the mouse is, and doesn’t flicker between two', () => {
    for (const life of [false, true]) {
      const m = meadow(), ada = m.join('Ada', X, Z, 'bloom_staff', ...(life ? ['needle', 'life_pendant'] as const : [])), on = () => m.news('healing').filter(n => 'beam' in n || 'turns' in n).at(-1)!.foe, press = (x: number, z: number) => m.ask(ada, 'combat', { punch: 0, seen: 0, at: [x, z] });
      // Held before anybody is near: it goes to the first who is, in the same cast.
      m.run(300); press(X - 6, Z); m.run(200); expect(on()).toBe(null);
      const a = m.imp(X + 3, Z); m.run(100); expect(on(), `life: ${life}`).toBe(a.id);
      m.ask(ada, 'healing', { stop: true }); press(X - 20, Z - 20); expect(on()).toBe(a.id);
      const b = m.imp(X - 3, Z); Object.assign(a, { x: X + 3, z: Z }); Object.assign(b, { x: X - 3, z: Z });
      // Only a little nearer to the other one isn't enough, clearly nearer is.
      m.run(1); m.ask(ada, 'healing', { stop: true }); press(X + 1, Z); expect(on()).toBe(a.id);
      m.ask(ada, 'healing', { turn: [b.x, b.z], foe: b.id }); expect(on()).toBe(b.id);
      m.ask(ada, 'healing', { turn: [b.x, b.z], foe: 99999 }); m.ask(ada, 'healing', { turn: [b.x, b.z], foe: 'x' }); expect(on()).toBe(b.id);
    }
    const spots = [{ who: 1, x: 3, z: 0, radius: 0.4 }, { who: 2, x: -3, z: 0, radius: 0.4 }], me = { x: 0, z: 0 };
    expect([0.3, -0.3, -0.5, -9].map(x => snapsTo(spots, me, { x, z: 5 }, 1))).toEqual([1, 1, 1, 2]);
    expect(snapsTo(spots, { x: 20, z: 0 }, me, null)).toBe(null);
  });
  it('ends with a dash, and goes on right out of it for whoever still holds the button', () => {
    // The next cast is asked for during the dash, or a moment before its first step is here.
    for (const early of [false, true]) {
      const m = meadow(), ada = m.join('Ada', X, Z, 'bloom_staff', 'leather_boots'), foe = m.imp(X + 3, Z), hits = () => m.news('combat').filter(n => n.hit === foe.id).length;
      const dash = () => m.world.receive(ada, ada.received + DASH.steps.length, DASH.steps.map((_, i) => ({ dx: 0, dz: 1, dash: i + 1 }))), again = () => m.ask(ada, 'combat', { punch: 0, seen: 0, leaps: true, at: [foe.x, foe.z] });
      m.run(300); m.ask(ada, 'combat', { punch: 0, seen: 0, at: [foe.x, foe.z] }); m.run(600); expect(hits()).toBe(1);
      dash(); if (!early) { m.run(STEP_MS); expect(m.news('healing').at(-1)).toEqual({ ends: ada.id }); }
      again(); m.run(500);
      expect(m.news('healing').at(-1), `${early}`).toMatchObject({ beam: ada.id, foe: foe.id }); expect(hits()).toBe(2);
    }
  });
});

describe('a combo', () => {
  afterEach(() => { SPIRIT.on = false; });
  it('goes on after a dash only when the browser says so, and only from where it was', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'moonsliver', 'leather_boots'), hit = (more = {}) => { m.ask(ada, 'combat', { punch: 0, seen: 0, ...more }); m.run(500); return m.news('combat').filter(n => 'swing' in n).at(-1)!.move; };
    const dash = () => { ada.charge = 1; m.world.receive(ada, ada.received + DASH.steps.length, DASH.steps.map((_, i) => ({ dx: 0, dz: 1, dash: i + 1 }))); m.run(DASH.steps.length * STEP_MS); };
    m.run(300);
    expect([hit(), hit()]).toEqual([0, 1]); dash(); expect(hit({ leaps: true, on: true })).toBe(2);
    dash(); expect(hit({ leaps: true })).toBe(0);
    // Without a combo before it there is nothing to go on with.
    m.run(4000); dash(); expect(hit({ leaps: true, on: true })).toBe(0);
  });
  it('goes on or begins again by the same rule with every weapon, and the server agrees when messages come late and unevenly', () => {
    // Shields are main hands only with the newer gear.
    SPIRIT.on = true;
    for (const weapon of Object.keys(WEAPONS) as WeaponName[]) for (const late of [-40, 60]) {
      // A beam is held, and has only one move.
      if (WEAPONS[weapon].moves.length < 2) continue;
      const m = meadow(), ada = m.join('Ada', X, Z, ...(weapon === 'fists' ? [] : [weapon, ...(kinOf(weapon) === 'willow_bow' ? ['wooden_quiver'] as const : [])])), game = new Game('valley-1', () => true), fight = fightOf(game), { moves }: Weapon = WEAPONS[weapon];
      Object.defineProperty(game, 'worn', { value: { ...game.worn, weapon: weapon === 'fists' ? null : weapon, offhand: wornBy(m.adventure, ada).offhand } });
      m.run(300);
      const mine: number[] = [], mail: { at: number; ask: object }[] = [];
      let next = 1000, arrives = 0, turn = 1;
      for (let t = 1000; mine.length < moves.length || mail.length; t += 10) {
        if (t >= next && mine.length < moves.length) { fight.want(t); next = Infinity; }
        const ask = mine.length < moves.length ? fight.punch(t, null) : null;
        if (ask) {
          const { move } = fight.swings.get(game.you)!;
          mine.push(move); arrives = Math.max(arrives, t + 100 + (turn = turn * 16807 % 2147483647) % 200); mail.push({ at: arrives, ask });
          if (!moves[move]!.leads) next = t + moves[move]!.time + chainOf(weapon) + late;
        }
        while (mail[0] && mail[0].at <= t) m.ask(ada, 'combat', { ...mail.shift()!.ask, pull: undefined, seen: 0 });
        if (t % STEP_MS === 0) m.run(STEP_MS);
      }
      expect(mine, `${weapon}, ${late} ms`).toEqual(moves.map((_, i) => (late < 0 ? i : moves[0]!.leads ? i % 2 : 0)));
      expect(m.news('combat').filter(n => n.swing === ada.id).map(n => n.move), `${weapon}, ${late} ms, on the server`).toEqual(mine);
    }
  });
});

describe('Shift', () => {
  const was = { ...RELEASES.yellow };
  afterEach(() => { SPIRIT.on = false; Object.assign(RELEASES.yellow, was); });
  /** Holds the button for a while beside a sturdy enemy, over a slow and uneven connection, and presses Shift every so often. */
  const fights = (weapon: WeaponName, every: number, lasts: number) => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'yellow_pendant', ...(weapon === 'fists' ? [] : [weapon])), game = new Game('valley-1', () => true), fight = fightOf(game), foe = m.imp(X, Z + 1);
    m.run(300);
    Object.defineProperty(game, 'worn', { value: { ...game.worn, weapon: weapon === 'fists' ? null : weapon } });
    fight.channel = kinOf(weapon) === 'bloom_staff';
    const swings: number[] = [], mail: { at: number; run: () => void }[] = [];
    let arrives = 0, turn = 1, pressed = 0, stops = 0, last: unknown = null, next = every;
    const send = (t: number, run: () => void) => { arrives = Math.max(arrives, t + 100 + (turn = turn * 16807 % 2147483647) % 60); mail.push({ at: arrives, run }); };
    for (let t = 1000; t < 1000 + lasts + 400; t += 10) {
      if (t < 1000 + lasts) {
        if (t - 1000 >= next) { next += every; const cut = fight.interrupt(t); stops += Number(cut); pressed++; send(t, () => m.ask(ada, 'abilities', { press: 'pendant', dir: 0, ...(cut && { cut }) })); }
        // This browser hears no news, and nobody swings a shield that is in the air.
        if (isAway(m.adventure, ada)) fight.flights.set(game.you, {} as never); else fight.flights.delete(game.you);
        if (!fight.busy(game.you, t)) fight.want(t, true);
        const ask = fight.punch(t, null); if (ask) send(t, () => m.ask(ada, 'combat', { ...ask, punch: 0, pull: undefined, seen: 0 }));
        const swing = fight.swings.get(game.you); if (swing && swing !== last) { last = swing; swings.push(swing.move); }
      }
      while (mail[0] && mail[0].at <= t) mail.shift()!.run();
      if (t % STEP_MS === 0) { foe.state = 'hurt'; foe.x = X; foe.z = Z + 1; m.run(STEP_MS); }
    }
    return { swings, pressed, stops, did: 1000 - foe.hp, heard: m.news('combat').filter(n => n.swing === ada.id).map(n => n.move), released: m.news('release').filter(n => n.by === ada.id && n.ms).length };
  };
  it('goes off whatever weapon is swung, stops the swing, and never makes anyone hit more often', () => {
    SPIRIT.on = true; Object.assign(RELEASES.yellow, { wait: 1, costs: 0, gives: 0, quicker: 0 });
    for (const weapon of Object.keys(WEAPONS) as WeaponName[]) {
      if (kinOf(weapon) === 'willow_bow') continue; // It needs a quiver.
      const calm = fights(weapon, Infinity, 9000);
      expect(calm.did, weapon).toBeGreaterThan(0);
      let stops = 0;
      for (const every of [330, 470, 710, 1130]) {
        const one = fights(weapon, every, 9000), name = `${weapon}, every ${every} ms`;
        stops += one.stops;
        expect.soft(one.released, name).toBe(one.pressed);
        // Nobody tells this browser that its shield is in the air.
        if (weapon !== 'silver_shield') expect.soft(one.heard, name).toEqual(one.swings);
        expect.soft(one.did, name).toBeLessThanOrEqual(calm.did * 1.02);
      }
      expect.soft(stops, weapon).toBeGreaterThan(0);
    }
  }, 60_000);
  it('stops a quick cut before it lands, which then hits nobody and begins again', () => {
    SPIRIT.on = true;
    for (const weapon of ['fists', 'thorn_sword', 'harvest_sickle'] as const) {
      const m = meadow(), ada = m.join('Ada', X, Z, 'yellow_pendant', ...(weapon === 'fists' ? [] : [weapon])), game = new Game('valley-1', () => true), fight = fightOf(game), foe = m.imp(X, Z + 1), { contact } = WEAPONS[weapon].moves[0];
      Object.defineProperty(game, 'worn', { value: { ...game.worn, weapon: weapon === 'fists' ? null : weapon } });
      m.run(300); fight.want(1000); expect(fight.punch(1000, null), weapon).toBeTruthy(); m.punch(ada, 0);
      expect(fight.interrupt(1000 + contact - 40), weapon).toBe(true); m.ask(ada, 'abilities', { press: 'pendant', dir: 0, cut: true }); m.run(600);
      expect(foe.hp, weapon).toBe(1000);
      m.punch(ada, 0); m.run(600); expect(foe.hp, weapon).toBeLessThan(1000);
      fight.want(3000); fight.punch(3000, null); expect(fight.interrupt(3000 + contact + 5), weapon).toBe(false);
    }
  });
  it('waits a moment for its cooldown or the last bit of energy, and costs once', () => {
    SPIRIT.on = true;
    const m = meadow(), ada = m.join('Ada', X, Z, 'thorn_sword', 'yellow_pendant'), press = () => m.ask(ada, 'abilities', { press: 'pendant', dir: 0 }), all = () => m.news('release').filter(n => n.ms).length;
    m.run(300); press(); press(); m.run(100); expect(all()).toBe(1);
    m.run(RELEASES.yellow.wait - 100 - 350); press(); expect(all()).toBe(1); m.run(400); expect(all()).toBe(2);
    m.run(3000); press(); m.run(1000); expect(all()).toBe(2);
    // The first press left half of it, and it is full again long before the second.
    expect(m.news('spirit').filter(n => n.short)).toEqual([]);
  });
});

describe('healing', () => {
  it('comes from the staffs by themselves, and only Life makes friends glow', () => {
    for (const pendant of [null, 'fire_pendant', 'life_pendant'] as const) for (const staff of ['bloom_staff', 'cloud_staff'] as const) {
      const m = meadow(), ada = m.join('Ada', X, Z, staff, 'needle', ...(pendant ? [pendant] : [])), bo = m.join('Bo', X + 3, Z);
      (healthOf(m.adventure, bo) as { health: number }).health = 5; m.run(200);
      m.punch(ada, 0, bo); m.run(1700);
      expect(m.news('healing').some(n => n.heal === ada.id && n.to === bo.id), `${staff} with ${pendant}`).toBe(true);
      if (staff === 'bloom_staff') expect(m.news('healing').some(n => n.glow === bo.id), `${staff} with ${pendant}`).toBe(pendant === 'life_pendant');
    }
  });
  it('and the light of a wand hits everybody once, as its front gets to them, up to its end', () => {
    // away: how fast they walk off meanwhile, in tiles a second. The first blast has to go by before the second one can come.
    for (const [nth, own] of WAVES_OF_LIGHT.entries()) for (const away of [0, 2]) for (let far = 1; far <= own.reach; far += 0.5) {
      const m = meadow(), ada = m.join('Ada', X, Z, 'cloud_staff'), foe = m.imp(X + 11, Z), sent = () => m.news('tiers').filter(n => n.t === 'wave').length, hits: { ms: number; on: number }[] = [], name = `blast ${nth}, ${far} away, walking ${away}`;
      let hp = foe.hp; const near = () => { if (far < (nth ? 4.8 : 6)) Object.assign(foe, { state: 'hurt', since: m.now(), x: X, z: Z + far }); }; // As people see it, it has to stand there for a moment already.
      if (!nth) near(); m.run(300); for (let i = 0; i <= nth; i++) { m.punch(ada, 0); for (let t = 0; t < 1000 && sent() <= i; t += STEP_MS) { if (i === nth && (!i || t >= 150)) near(); m.run(STEP_MS); } if (i < nth) m.run(300); }
      expect(sent(), name).toBe(nth + 1);
      let on = far; // It is on its way for one step already.
      if (foe.hp < hp) { hits.push({ ms: 0, on }); hp = foe.hp; }
      for (let ms = STEP_MS; ms < 1600; ms += STEP_MS) { on += away * STEP_MS / 1000; Object.assign(foe, { state: 'hurt', since: m.now(), x: X, z: Z + on }); m.run(STEP_MS); if (foe.hp < hp) { hits.push({ ms, on }); hp = foe.hp; } }
      if (away && far > own.reach - 1.5) { expect(hits.length, name).toBeLessThan(2); continue; }
      expect(hits.length, name).toBe(1); const [{ ms, on: where }] = hits as [{ ms: number; on: number }];
      // It leaves somewhere between two steps, so it can be nearly one step further, and it runs ahead of the drawn one by nearly another (AHEAD in cloud-staff.ts).
      expect(lightAt(own.reach, ms + 3 * STEP_MS), name).toBeGreaterThan(where - 0.7); if (ms) expect(lightAt(own.reach, ms), name).toBeLessThan(where);
    }
  });
  it('and whoever lets go of the wand walks freely once the blow is out, but can\'t attack as fast by letting go between two blows', () => {
    /** Walks on for 12 seconds. down: whether the button is held, by how far the swing is. Returns when each blow began, and how fast they walked at each moment of it. */
    const plays = (down: (into: number, t: number) => boolean) => {
      const game = new Game('valley-1', () => true), fight = fightOf(game), began: number[] = [], paces: { into: number; move: number; pace: number }[] = []; let was = false, since = 0;
      Object.defineProperty(game, 'worn', { value: { ...game.worn, weapon: 'cloud_staff' } });
      for (let t = 1000; t < 13_000; t += 10) {
        const swing = fight.swings.get(game.you), into = swing ? t - swing.at : 1e9, held = down(into, t); fight.frame(t, 10);
        if (held && !was) { since = t; fight.want(t); } was = held; if (!held) fight.unwant(); else if (t - since > 250 && !fight.busy(game.you, t)) fight.want(t, true);
        fight.holds(t, held); if (swing) paces.push({ into, move: swing.move, pace: fight.pace }); if (t % STEP_MS === 0) game.position.x += 0.001;
        if (fight.punch(t, null)) began.push(t);
      }
      return { began, paces };
    };
    const { moves } = WEAPONS.cloud_staff, holds = plays(() => true), clicks = plays((_, t) => t % 280 < 90), once = plays((_, t) => t < 1400), lets = plays(into => into > 970 || into < 485);
    expect(holds.paces.every(p => p.pace < 1 || p.into >= moves[p.move]!.time)).toBe(true); expect(clicks.began.length).toBeGreaterThanOrEqual(holds.began.length - 1);
    // They let go before the first blow is over, and still finish it slowly until it is out.
    for (const { into, move, pace } of once.paces) if (move === 0 && into > 410) expect(pace).toBe(1);
    expect(lets.paces.some(p => p.move === 1 && p.into > 520 && p.into < 970 && p.pace === 1)).toBe(true); expect(lets.paces.every(p => p.pace < 1 || p.into >= moves[p.move]!.contact)).toBe(true);
    expect(lets.began.length).toBeLessThan(holds.began.length * 0.85);
    // Whoever walked on for longer than that begins at once.
    const back = plays((_, t) => t < 1400 || t >= 3000); expect(back.began.find(t => t > 2000)).toBe(3000);
  });
  it('and it leaves earlier by as long as news takes, so that its hits are heard of in time, but never at once', () => {
    const leaves = (away: number) => { const m = meadow(), ada = m.join('Ada', X, Z, 'cloud_staff'); m.run(300); m.ask(ada, 'combat', { punch: 0, seen: m.now() - 130 - away }); let ms = 0; while (ms < 1000 && !m.news('tiers').some(n => n.t === 'wave')) { m.run(STEP_MS); ms += STEP_MS; } return ms; };
    expect(leaves(0) - leaves(50)).toBe(50); expect(leaves(1e6)).toBeGreaterThan(0);
  });
  it('from the beam and from the light of a wand stops no attack and pushes nobody', () => {
    for (const staff of ['bloom_staff', 'cloud_staff'] as const) for (const rank of [0, 3, 5]) {
      const m = meadow(), ada = m.join('Ada', X, Z, staff), foe = spawnFoe(m.adventure, 'oompaw', X, Z + 4, null, rank, 50)!;
      m.run(700); let winds = 0, stopped = 0, was = foe.state, least = foe.hp; const full = foe.hp;
      for (let t = 0; t < 14_000; t += STEP_MS) {
        (healthOf(m.adventure, ada) as { health: number }).health = 100;
        if (t % 1800 === 0) { m.adventure.moveTo(ada, foe.x, foe.z - 4); m.punch(ada, 0, foe as unknown as Player); }
        m.run(STEP_MS); least = Math.min(least, foe.hp);
        if (foe.state !== was) { if (foe.state === 'wind') winds++; if ((was === 'wind' || was === 'brace') && (foe.state === 'hurt' || foe.state === 'plug')) stopped++; was = foe.state; }
      }
      expect(stopped, `${staff} at rank ${rank}`).toBe(0); expect(winds, staff).toBeGreaterThan(1); expect(least, staff).toBeLessThan(full - 15);
    }
    const m = meadow(), ada = m.join('Ada', X, Z, 'bloom_staff'), imp = m.imp(X, Z + 3); m.run(300);
    imp.state = 'wind'; imp.since = m.adventure.now; const { x, z } = imp;
    zap(m.adventure, ada, imp, 0, { damage: 1, stagger: 1, push: 0, light: 'last' }); expect([imp.state, imp.vx, imp.vz, imp.x, imp.z]).toEqual(['wind', 0, 0, x, z]);
    imp.state = 'chase'; imp.row = 0; zap(m.adventure, ada, imp, 0, { damage: 1, stagger: 1, push: 0, light: 'light' }); expect(imp.state).toBe('chase');
    zap(m.adventure, ada, imp, 0, { damage: 1, stagger: 1, push: 0, light: 'last' }); expect(imp.state).toBe('hurt');
  });
  it('from a staff without Life never takes the beam from an enemy for a friend with full health', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'bloom_staff'), bo = m.join('Bo', X + 3, Z), foe = m.imp(X + 3, Z + 1.2);
    m.run(300); m.punch(ada, 0, bo); m.run(100);
    expect(m.news('healing').at(-1)).toMatchObject({ beam: ada.id, foe: foe.id, to: null });
  });
  it('from a staff without Life goes to a friend with full health when nobody needs it more, and brings nothing', () => {
    const last = (m: ReturnType<typeof meadow>) => m.news('healing').filter(n => 'beam' in n || 'turns' in n).at(-1);
    // Nobody else is in reach, wherever the mouse is. It leaves for a friend who is hurt, and for an enemy.
    for (const mouse of ['on them', 'nowhere'] as const) for (const comes of ['hurt', 'enemy'] as const) {
      const m = meadow(), ada = m.join('Ada', X, Z, 'bloom_staff'), bo = m.join('Bo', X + 3, Z), cy = m.join('Cy', X - 3, Z);
      m.run(300); m.punch(ada, 0, mouse === 'on them' ? bo : undefined); m.run(1000);
      expect(last(m), mouse).toMatchObject({ beam: ada.id, to: bo.id, foe: null }); expect(m.news('healing').some(n => ('heal' in n && n.got !== 0) || 'balm' in n || 'glow' in n)).toBe(false);
      if (comes === 'hurt') (healthOf(m.adventure, cy) as { health: number }).health = 5;
      const foe = comes === 'enemy' ? m.imp(X, Z + 3) : null; m.run(200);
      // Whoever points right at a friend, with the enemy far from the mouse, means that friend.
      expect(last(m), `${mouse}, ${comes}`).toMatchObject(foe ? mouse === 'on them' ? { to: bo.id } : { turns: ada.id, foe: foe.id, to: null } : { turns: ada.id, to: cy.id, foe: null });
    }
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
    // Once all are used they work again, so that the highest level needs no more of them.
    gainXp(m.adventure, ada, xpUpTo(MOST_LEVEL), 'fight');
    for (let round = 0; round < 3; round++) for (const shrine of shrines) { const was = levelOf(m.adventure, ada), now = use(shrine); if (now < MOST_LEVEL && now > was) expect(use(shrine)).toBe(shrine === shrines.at(-1) ? now + 1 : now); }
    expect([levelOf(m.adventure, ada), pocketsOf(m.adventure, ada)]).toEqual([MOST_LEVEL, 1 + MOST_LEVEL]);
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
  it('opens the last two steps of the patches before the last boss, and for whoever has its pendant at any level', () => {
    const m = meadow(LANDS[WORLDS.gear]()), ada = m.join('Ada'), ben = m.join('Ben'), shrines = m.adventure.thingsOf('shrine'), open = (who: typeof ada, id: 'collections' | 'benders') => isStepOpen(m.adventure, who, id);
    const levels = (many: number) => { for (const { id, x, z } of shrines.slice(0, many)) { m.adventure.moveTo(ada, x + 1.5, z); m.ask(ada, 'levels', { shrine: id }); } m.run(1500); };
    gainXp(m.adventure, ada, xpUpTo(9), 'fight');
    for (const who of [ada, ben]) { m.adventure.give(who, { needle: 1, blue_pendant: 1, sun_button: 1, candle: 1 }); for (const { id } of PATCH_STEPS.slice(0, 7)) openStep(m.adventure, who, id); lay(m.adventure, who, boardWith([['sun_button', 0, 0, 0], ['candle', 1, 0, 0]])); for (let i = 0; i < 5; i++) foughtWith(m.adventure, who); }
    levels(4); expect([levelOf(m.adventure, ada), open(ada, 'collections')]).toEqual([5, false]);
    levels(6); expect([levelOf(m.adventure, ada), open(ada, 'collections')]).toEqual([7, false]);
    levels(7); expect([levelOf(m.adventure, ada), open(ada, 'collections'), open(ada, 'benders')]).toEqual([8, true, false]);
    for (let i = 0; i < 5; i++) foughtWith(m.adventure, ada);
    m.run(1500); expect([open(ada, 'benders'), isPatchTime(m.adventure, ada, 'candle'), isPatchTime(m.adventure, ada, 'bird_bath')]).toEqual([false, true, false]);
    levels(8); m.run(1500); expect([levelOf(m.adventure, ada), open(ada, 'benders'), isPatchTime(m.adventure, ada, 'bird_bath'), isPatchTime(m.adventure, ada, 'gem_heart')]).toEqual([9, true, true, false]);
    expect(open(ben, 'collections')).toBe(false); m.adventure.give(ben, { yellow_pendant: 1 }); m.run(1500); expect(open(ben, 'collections')).toBe(true);
  });
  it('teaches nothing that needs energy before a boss brought the first pendant and its step has come', () => {
    const m = meadow(LANDS[WORLDS.gear]()), ada = m.join('Ada'), empty = () => m.learned().filter(id => needsPendant(RECIPES[id].makes)), open = () => { for (const { id } of PATCH_STEPS) openStep(m.adventure, ada, id); };
    m.adventure.give(ada, { needle: 1, living_thread: 1, dawnsilver: 1 }); m.run(200);
    for (const thing of [...m.adventure.thingsOf('garden'), ...m.adventure.thingsOf('cairns')]) m.adventure.change(thing, { solved: true });
    for (let i = 1; i <= 40; i++) for (const kind of ['garden', 'cairns']) teach(m.adventure, `${kind}${i}`);
    for (let i = 0; i < 1000; i++) trickle(m.adventure, ada);
    expect(empty()).toEqual([]); expect(m.adventure.knows('blue_pendant') || m.adventure.knows('yellow_pendant')).toBe(false);
    m.adventure.give(ada, { ember: 1, blue_pendant: 1 }); m.run(200); expect(m.adventure.knows('blue_pendant')).toBe(true); expect(empty().sort()).toEqual(['fireball_patch', 'healing_patch']);
    open(); for (let i = 0; i < 1000; i++) trickle(m.adventure, ada);
    expect(empty()).toEqual(expect.arrayContaining(['firecracker', 'fireball_patch', 'healing_patch', 'knife_patch'])); expect(empty()).not.toContain('bolt_patch'); expect(m.adventure.knows('yellow_pendant')).toBe(false);
    m.adventure.give(ada, { storm_pearl: 1 }); m.run(200); expect(m.adventure.knows('yellow_pendant')).toBe(true);
  });
});

it('nothing of this is in a world without gear', () => {
  const world = new World(OPEN), skip = () => {}, plain = new Adventure(world, NEW_ADVENTURE, { now: () => 1e12, random: () => 0.5, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, true);
  const ada = world.join('Ada', 0, { x: X, z: Z, facing: 0 }); plain.joined(ada);
  const imp = spawnFoe(plain, 'cub', X, Z + 3)!;
  plain.receive(ada, { t: 'ask', feature: 'levels', ask: { xp: 1000 } }); plain.receive(ada, { t: 'ask', feature: 'build', ask: { board: 'tank' } });
  giveGlow(plain, ada, 1000); harm(plain, ada, imp, 1);
  expect([levelOf(plain, ada), plain.bag(ada), glowOf(plain, ada)]).toEqual([1, {}, 1]);
});

describe('food', () => {
  const hurtTo = (m: ReturnType<typeof meadow>, who: Player, health: number) => { (healthOf(m.adventure, who) as { health: number }).health = health; };
  it('gives a star berry’s health back bit by bit, also when it is eaten in a fight, and only one berry at a time', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'starberry', 'starberry', 'starberry');
    // Somebody is after Ada the whole time, so nothing else gives any health.
    const imp = m.imp(X + 3, Z), after = () => { imp.target = ada.id; imp.state = 'hurt'; };
    after();
    hurtTo(m, ada, 40);
    eatNow(m.adventure, ada, 'starberry'); eatNow(m.adventure, ada, 'starberry'); eatNow(m.adventure, ada, 'dewberry');
    expect(m.adventure.bag(ada).starberry).toBe(2);
    m.run(10_000, after);
    expect(healthOf(m.adventure, ada).health).toBe(50);
    m.run(15_000, after);
    expect(healthOf(m.adventure, ada).health).toBe(60);
    eatNow(m.adventure, ada, 'starberry');
    expect(m.adventure.bag(ada).starberry).toBe(1);
  });

  it('keeps at most three buffs, gives nothing for nothing, and takes hearts back when they end', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'bellsquash', 'bellsquash', 'acorn_squash', 'buckwheat', 'dewberry'), most = healthOf(m.adventure, ada).most, eat = (food: FoodId) => { eatNow(m.adventure, ada, food); m.run(1000); };
    eat('bellsquash'); eat('bellsquash');
    expect([m.adventure.bag(ada).bellsquash, healthOf(m.adventure, ada).most]).toEqual([1, most + 20]);
    eat('acorn_squash'); eat('buckwheat');
    expect(Object.keys(fedOf(ada)).sort()).toEqual(['armor', 'hearts', 'quick']);
    // The first one ends the soonest, so it makes room.
    eat('dewberry');
    expect([Object.keys(fedOf(ada)).sort(), healthOf(m.adventure, ada).most]).toEqual([['armor', 'quick', 'rests'], most]);
    m.run(5 * 60_000);
    expect(fedOf(ada)).toEqual({});
  });

  it('counts a dish once however much it does, and lets a weaker buff take over when the stronger ends', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'stuffed_squash', 'roasted_squash', 'lantern_soup', 'dewberry'), eat = (food: FoodId) => { eatNow(m.adventure, ada, food); m.run(60_000); }, hearts = () => fedOf(ada).hearts;
    eat('roasted_squash'); const strong = hearts();
    eat('stuffed_squash'); eat('lantern_soup');
    expect(Object.keys(fedOf(ada)).sort()).toEqual(['glows', 'hearts', 'luck', 'rests']);
    expect(hearts()).toBe(strong);
    // The pie, whose hearts are as many as those of the squash, ends before a soup that is eaten late.
    m.run(8.5 * 60_000); m.adventure.give(ada, { lantern_soup: 1 }); eat('lantern_soup');
    expect([hearts(), fedOf(ada).luck! > 0]).toEqual([strong, true]);
    m.run(2.5 * 60_000);
    expect(hearts()).toBeLessThan(strong!); expect(hearts()).toBeGreaterThan(0);
  });

  it('takes three seconds of holding, and letting go or a swing keeps the food', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'bellsquash', 'thorn_sword'), left = () => m.adventure.bag(ada).bellsquash ?? 0, bite = () => m.ask(ada, 'food', { eat: 'bellsquash' });
    bite(); m.run(2500); m.ask(ada, 'food', { stop: true }); m.run(3000); expect(left()).toBe(1);
    bite(); m.run(1000); m.punch(ada, 0); m.run(4000); expect(left()).toBe(1);
    bite(); m.run(2000); hurtPlayer(m.adventure, ada, 5, 0, 0); expect(left()).toBe(1);
    m.run(1200); expect(left()).toBe(0);
  });

  it('lets each recipe work once: only a better version takes its place, and any other stays in the bag until it runs out', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'shining_nutshell_pie', 'nutshell_pie', 'delicious_nutshell_pie'), eats = (food: FoodId) => eatNow(m.adventure, ada, food), armor = () => fedOf(ada).armor;
    expect(eats('shining_nutshell_pie')).toBe(true); m.run(100); const tasty = armor()!;
    expect(eats('nutshell_pie')).toBe(false);
    expect(eats('delicious_nutshell_pie')).toBe(true); m.run(100); expect(armor()).toBeGreaterThan(tasty);
    m.adventure.give(ada, { shining_nutshell_pie: 1 }); expect(eats('shining_nutshell_pie')).toBe(false);
    m.run(60_000); m.adventure.give(ada, { delicious_nutshell_pie: 1 }); expect([eats('delicious_nutshell_pie'), m.adventure.bag(ada).delicious_nutshell_pie]).toEqual([false, 1]);
    m.run(FOODS.delicious_nutshell_pie.lasts - 60_000); expect(eats('delicious_nutshell_pie')).toBe(true);
  });

  it('lets a Stubborn Stew keep someone on their feet once', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'stubborn_stew');
    eatNow(m.adventure, ada, 'stubborn_stew'); m.run(100);
    drainPlayer(m.adventure, ada, 9999);
    expect(isDown(m.adventure, ada)).toBe(false);
    // Nor does a better one right after it, and it stays in the bag.
    m.adventure.give(ada, { delicious_stubborn_stew: 1 });
    expect([eatNow(m.adventure, ada, 'delicious_stubborn_stew'), m.adventure.bag(ada).delicious_stubborn_stew]).toEqual([false, 1]);
    m.run(SAVES_AGAIN); expect(eatNow(m.adventure, ada, 'delicious_stubborn_stew')).toBe(true); m.run(100);
    drainPlayer(m.adventure, ada, 9999); expect(isDown(m.adventure, ada)).toBe(false);
    m.run(3000); drainPlayer(m.adventure, ada, 9999);
    expect(isDown(m.adventure, ada)).toBe(true);
  });

  it('falling takes away what someone ate, and brings them back with a fifth of their health', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'bellsquash'), before = healthOf(m.adventure, ada).most;
    eatNow(m.adventure, ada, 'bellsquash'); m.run(100); expect(Object.keys(fedOf(ada))).not.toEqual([]);
    drainPlayer(m.adventure, ada, 9999); expect(fedOf(ada)).toEqual({});
    m.run(HERO.down + 200);
    expect(healthOf(m.adventure, ada)).toMatchObject({ health: Math.ceil(before * HERO.wakes), most: before });
  });

  it('lets the shell and the soft wool take what no shield can stop too, such as a falling rock', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'nutshell_pie'), bea = m.join('Bea', X + 3, Z, 'cloud_fondue'), health = (who: Player) => healthOf(m.adventure, who).health, most = health(ada);
    eatNow(m.adventure, ada, 'nutshell_pie'); eatNow(m.adventure, bea, 'cloud_fondue'); m.run(2000);
    const full = health(ada);
    hurtPlayer(m.adventure, ada, 10, 0, 0);
    expect([full >= most, health(ada)]).toEqual([true, full]);
    m.run(1000); hurtPlayer(m.adventure, ada, 10, 0, 0);
    expect(health(ada)).toBeLessThan(full);
    const lost = [1, 2, 3, 4].map(() => { const was = health(bea); hurtPlayer(m.adventure, bea, 10, 0, 0); const now = health(bea); m.run(400); return was - now; });
    expect(lost[3]).toBeCloseTo(lost[0]! / 2);
  });

  it('gives health back faster out of a fight with a dewberry, and much faster with a bowl of them', () => {
    const back = (...food: ItemId[]) => { const m = meadow(), ada = m.join('Ada', X, Z, ...food); for (const eat of food) eatNow(m.adventure, ada, eat as FoodId); m.run(100); hurtPlayer(m.adventure, ada, 80, 0, 0); m.run(4500); const was = healthOf(m.adventure, ada).health; m.run(5000); return healthOf(m.adventure, ada).health - was; };
    const plain = back();
    expect([back('dewberry') / plain, back('dewberry_compote') / plain].map(Math.round)).toEqual([2, 5]);
  });

  it('gives one more of every fifth plant with a Nutty dish, from the ground and for each plant that a sickle reaps', () => {
    const reap = (nutty: boolean) => {
      const m = meadow(), ada = m.join('Ada', X, Z, 'edelweiss_tea', 'harvest_sickle'), rounds = 250, crops = { glowcap: 0, heartbeet: 0 };
      notePulling(m.adventure, false); // At once, as it is about how many.
      if (nutty) m.adventure.remember(`cooking:seasoned:${m.adventure.key(ada)}`, { edelweiss_tea: ['acorn_squash'] });
      eatNow(m.adventure, ada, 'edelweiss_tea'); m.run(100);
      const count = (item: 'glowcap' | 'heartbeet') => { crops[item] += m.adventure.bag(ada)[item] ?? 0; m.adventure.take(ada, { [item]: m.adventure.bag(ada)[item] ?? 0 }); };
      const row = [-0.6, 0, 0.6].map(x => m.adventure.add('planter', X + x, Z + 1));
      for (let i = 0; i < rounds; i++) {
        m.adventure.receive(ada, { t: 'use', id: m.adventure.add('pickup', X + 0.5, Z, { item: 'glowcap' }).id }); count('glowcap');
        for (const planter of row) m.adventure.change(planter, { crop: 'heartbeet', stage: RIPE });
        pick(m.adventure, ada, row[1]!, 0); count('heartbeet');
      }
      return [crops.glowcap / rounds, crops.heartbeet / rounds / row.length] as const;
    };
    const [ground, bed] = reap(false), [moreGround, moreBed] = reap(true);
    expect(ground).toBe(1);
    for (const more of [moreGround - ground, moreBed - bed]) { expect(more).toBeGreaterThan(0.12); expect(more).toBeLessThan(0.28); }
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
    m.adventure.give(ada, { pail_lily: 1 }); m.ask(ada, 'farming', { fill: true });
    expect(m.news('farming').at(-1)).toEqual({ who: ada.id, water: 10, fills: true, lily: true });
  });
});
describe('the rain chain', () => {
  it('fills on a rainy day and waters its plot on the next three mornings, also while nobody plays', async () => {
    const { isRainyDay } = await import('../src/rules/rain'), { ROUND_MS } = await import('../src/rules/daytime'), { stepChains } = await import('../src/rules/features/rain-chain');
    let day = 10_000; while (!isRainyDay(day) || [1, 2, 3, 4].some(d => isRainyDay(day + d))) day++;
    const things = new Map<number, Thing>(), add = (kind: Thing['kind'], id: number, state: Thing['state']) => { const t: Thing = { id, kind, x: 0, z: 0, state }; things.set(id, t); return t; };
    const planter = add('planter', 1, { crop: 'moonmorel', stage: 0, until: Infinity, wet: 0, days: 0, bed: 1, turn: 0 }), chain = add('rain_chain', 2, { bed: 1, water: 0, day: day - 1 });
    const world = { now: 0, get moment() { return this.now; }, things, thingsOf: (kind: string) => [...things.values()].filter(t => t.kind === kind), change: (t: Thing, state: object) => Object.assign(t.state, state) };
    const at = (d: number) => { world.now = (day + d) * ROUND_MS + 300_000; planter.state.until = world.now + 1e9; stepChains(world as unknown as Adventure); return [chain.state.water, planter.state.days]; };
    expect(at(0)).toEqual([3, 0]);
    expect([at(1), at(1), at(2), at(3), at(4)]).toEqual([[2, 1], [2, 1], [1, 2], [0, 3], [0, 3]]);
    // Three mornings at once.
    Object.assign(chain.state, { water: 0, day: day - 1 }); planter.state.days = 0;
    at(0);
    expect(at(4)).toEqual([0, 3]);
    // Nothing grows, so the water waits.
    Object.assign(chain.state, { water: 3, day }); planter.state.crop = '';
    expect(at(3)[0]).toBe(3);
  });
});

describe('mining', () => {
  const rockIn = (m: ReturnType<typeof meadow>) => m.adventure.add('ore_rock', X + 1.2, Z, { ore: 'stone', shape: 0 });
  const stones = (m: ReturnType<typeof meadow>, who: Player) => m.adventure.bag(who).stone ?? 0;

  it('gives a rock once, to those who helped, however many messages come', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'pick_stone'), bo = m.join('Bo', X + 1.2, Z + 1.2, 'pick_stone'), idle = m.join('Cy', X + 1, Z - 1.2, 'pick_stone'), rock = rockIn(m);
    // All at once, as nobody can swing.
    for (let i = 0; i < 50; i++) m.ask(ada, 'mining', { rock: rock.id, off: 0 });
    expect(rock.state.gone).toBeFalsy();
    for (let i = 0; i < 12 && !rock.state.gone; i++) { m.run(1000); m.ask(ada, 'mining', { rock: rock.id, off: 0 }); m.ask(bo, 'mining', { rock: rock.id, off: 0 }); }
    expect(rock.state.gone).toBe(true);
    const had = [stones(m, ada), stones(m, bo)];
    expect(had[0]).toBeGreaterThan(0); expect(had[1]).toBeGreaterThan(0); expect(stones(m, idle)).toBe(0);
    m.run(1000); m.ask(ada, 'mining', { rock: rock.id, off: 0 }); m.ask(bo, 'mining', { rock: rock.id, off: 0 });
    expect([stones(m, ada), stones(m, bo)]).toEqual(had);
  });
  it('needs a pickaxe, a rock in reach and a number', () => {
    const m = meadow(), bare = m.join('Ada'), away = m.join('Bo', X + 6, Z, 'pick_stone'), odd = m.join('Cy', X, Z + 0.5, 'pick_stone'), rock = rockIn(m);
    for (let i = 0; i < 12; i++) { m.run(1000); m.ask(bare, 'mining', { rock: rock.id, off: 0 }); m.ask(away, 'mining', { rock: rock.id, off: 0 }); for (const off of [NaN, 'x', null, {}]) m.ask(odd, 'mining', { rock: rock.id, off }); m.ask(odd, 'mining', { rock: 'x', off: 0 }); }
    expect(m.news('mining').some(n => 'blow' in n)).toBe(false);
  });
});

describe('cutting wood', () => {
  // An oak, and a purple tree, which takes a better axe.
  const GROVE: WorldMap = { ...OPEN, scenery: [{ kind: 'oak', id: 1, look: 0, x: X + 1.2, z: Z, size: 1, radius: 0.4 }, { kind: 'hollowtree', id: 2, look: 0, x: X - 1.2, z: Z, size: 1, radius: 0.4 }] };
  const wood = (m: ReturnType<typeof meadow>, who: Player) => m.adventure.bag(who).birch_wood ?? 0, MINUTES = 60_000;

  it('gives a tree once, to those who helped, and it grows back', () => {
    const m = meadow(GROVE), { land } = m.adventure, ada = m.join('Ada', X, Z, 'axe_stone'), bo = m.join('Bo', X + 1.2, Z + 1.2, 'axe_stone'), idle = m.join('Cy', X + 1, Z - 1.2, 'axe_stone'), blow = { tree: 1, off: 0, long: 500 };
    // All at once, as nobody can swing.
    for (let i = 0; i < 50; i++) m.ask(ada, 'chopping', { ...blow, long: 1000 });
    expect(land.felled.has(1)).toBe(false);
    for (let i = 0; i < 20 && !land.felled.has(1); i++) { m.run(900); m.ask(ada, 'chopping', blow); m.ask(bo, 'chopping', blow); }
    expect(land.felled.has(1)).toBe(true);
    const had = [wood(m, ada), wood(m, bo)];
    expect(had[0]).toBeGreaterThan(0); expect(had[1]).toBeGreaterThan(0); expect(wood(m, idle)).toBe(0);
    m.run(900); m.ask(ada, 'chopping', blow); m.ask(bo, 'chopping', blow);
    expect([wood(m, ada), wood(m, bo)]).toEqual(had);
    // Not onto someone who stands there.
    ada.x = X + 1.2; m.run(11 * MINUTES); expect(land.felled.has(1)).toBe(true);
    for (const who of [ada, bo, idle]) who.x = X - 3; m.run(3000); expect(land.felled.has(1)).toBe(false);
  });
  it('gives a rare tree once to everyone close by', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'axe_silver'), idle = m.join('Bo', X + 5, Z), away = m.join('Cy', X + 25, Z), tree = m.adventure.add('rare_tree', X + 1.4, Z, { wood: 'golden' }), blow = { tree: -tree.id, off: 0, long: 500 };
    const has = () => [ada, idle, away].map(who => m.adventure.bag(who).golden_wood ?? 0), stands = () => m.adventure.things.has(tree.id);
    for (let i = 0; i < 90 && stands(); i++) { m.run(900); m.ask(ada, 'chopping', blow); }
    expect(stands()).toBe(false);
    const had = has(); expect(had[0]).toBeGreaterThan(0); expect(had[1]).toBeGreaterThan(0); expect(had[2]).toBe(0);
    m.run(900); m.ask(ada, 'chopping', blow); expect(has()).toEqual(had);
  });
  it('gives a rare tree to nearly perfect play or to friends, and leaves everyone else', () => {
    // Every so many blows are perfect, and the others only good.
    const long = 570, { right, gold } = windowsOf(long, 'moon', 'axe_rose'), good = (right + gold) / 2;
    const goes = (perfect: (nth: number) => boolean, many: number) => {
      const m = meadow(); const tree = m.adventure.add('rare_tree', X + 1.4, Z, { wood: 'moon' }), all = ['Ada', 'Bo'].slice(0, many).map((name, i) => m.join(name, X, Z + i * 0.5, 'axe_rose'));
      for (let nth = 0; nth < 120 && m.adventure.things.has(tree.id); nth++) { m.run(950); for (const who of all) m.ask(who, 'chopping', { tree: -tree.id, off: perfect(nth) ? 0 : good, long }); }
      return m.news('chopping').some(n => 'fell' in n);
    };
    const half = (nth: number) => nth % 2 === 0;
    expect([goes(() => true, 1), goes(half, 1), goes(half, 2)]).toEqual([true, false, true]);
  });
  it('never grows back into what people built, and leaves alone what was felled for good', () => {
    const m = meadow(GROVE), { land } = m.adventure, ada = m.join('Ada', X, Z, 'axe_silver');
    m.adventure.fell(2);
    for (let i = 0; i < 20 && !land.felled.has(1); i++) { m.run(900); m.ask(ada, 'chopping', { tree: 1, off: 0, long: 500 }); }
    m.adventure.add('workbench', X + 1.2, Z, {}); m.run(21 * MINUTES);
    expect([...land.felled].sort()).toEqual([1, 2]);
  });
  it('clears a stump for good, from when its tree begins to fall', () => {
    const m = meadow(GROVE), { land } = m.adventure, ada = m.join('Ada', X, Z, 'axe_stone'), hit = () => m.ask(ada, 'chopping', { stump: 1 });
    hit(); m.ask(ada, 'chopping', { stump: 'x' });
    for (let i = 0; i < 20 && !land.felled.has(1); i++) { m.run(900); m.ask(ada, 'chopping', { tree: 1, off: 0, long: 500 }); }
    m.run(350); hit(); m.run(400); hit(); m.run(400); hit();
    expect(m.adventure.recall('chopping:bare')).toBeUndefined();
    m.run(400); hit();
    expect(m.adventure.recall('chopping:bare')).toEqual([1]);
    ada.x = X - 3; m.run(30 * MINUTES); expect(land.felled.has(1)).toBe(true);
  });
  it('needs a good enough axe, a tree in reach and a possible blow', () => {
    const m = meadow(GROVE), bare = m.join('Ada'), away = m.join('Bo', X + 6, Z, 'axe_silver'), weak = m.join('Cy', X, Z + 0.5, 'axe_stone'), odd = m.join('Di', X, Z - 0.5, 'axe_silver'), blow = { tree: 2, off: 0, long: 500 };
    for (let i = 0; i < 6; i++) { m.run(1500); for (const who of [bare, away, weak]) m.ask(who, 'chopping', blow); for (const wrong of [{ off: NaN }, { off: 'x' }, { long: 1e9 }, { long: 0 }, { long: null }, { tree: 'x' }, { tree: 7 }]) m.ask(odd, 'chopping', { ...blow, ...wrong }); }
    expect(m.news('chopping').some(n => 'blow' in n)).toBe(false);
  });
  it('finds more than twice as much with an axe that needs half the blows', () => {
    for (const [weak, strong] of [['axe_stone', 'axe_amber'], ['axe_stone', 'axe_silver'], ['axe_amber', 'axe_silver']] as const) for (const rarity of RARITIES) {
      const [a, b] = [weak, strong].map(axe => { const work = workOf('perfect', 600, 0, 'oak', axe as AxeId); return { work, odds: oddsOf(work, 'perfect', 'oak', axe as AxeId, false)[rarity] }; }) as [{ work: number; odds: number }, { work: number; odds: number }];
      expect(b.odds / a.odds).toBeGreaterThan(b.work / a.work);
    }
  });
});

describe('a bow and its quiver', () => {
  afterEach(() => { SPIRIT.on = false; });
  const hurt = (m: ReturnType<typeof meadow>, who: Player, foe = m.imp(who.x, who.z + 3)) => { m.punch(who, 0); m.run(900, () => { foe.x = who.x; foe.z = who.z + 3; }); return 1000 - foe.hp; };
  it('only shoots with one, and a new one goes on in place of a shield', () => {
    const m = meadow(), ada = m.join('Ada', X, Z, 'willow_bow', 'acorn_shield'), foe = m.imp(X, Z + 3);
    expect(hurt(m, ada, foe)).toBe(0);
    m.adventure.give(ada, { wooden_quiver: 1 }); m.run(100);
    expect(hurt(m, ada, foe)).toBeGreaterThan(0);
  });
  it('comes once to whoever had a bow before bows needed one', () => {
    const m = meadow(), ada = m.world.join('Ada', 0, { x: X, z: Z, facing: 0 });
    m.adventure.give(ada, { willow_bow: 1, acorn_shield: 1 });
    m.adventure.joined(ada); m.adventure.joined(ada); m.run(100);
    expect(m.adventure.bag(ada).wooden_quiver).toBe(1);
    expect(hurt(m, ada)).toBeGreaterThan(0);
  });
  it('cannot hit an enemy from so far that it never answers', () => {
    const calm = IMP_KIND_IDS.filter(kind => {
      const m = meadow(), ada = m.join('Ada', X, Z, 'ramhorn_bow', 'wooden_quiver'), foe = spawnFoe(m.adventure, kind, X, Z + 12.2)!;
      m.run(1500); foe.x = foe.home.x; foe.z = foe.home.z; foe.hp = 1000; const was = Math.hypot(foe.x - ada.x, foe.z - ada.z);
      zap(m.adventure, ada, foe, 0, { damage: 5, stagger: 0, push: 0, still: true }); m.run(2500);
      return foe.target !== ada.id && Math.hypot(foe.x - ada.x, foe.z - ada.z) > was - 1;
    });
    expect(calm).toEqual([]);
  });
  it('goes through everybody with the greatbow, as far as it reaches, and pulls a loose group into one line', () => {
    const from = Z - 9, m = meadow(), ada = m.join('Ada', X, from, 'emberwood_greatbow', 'wooden_quiver'), spots = [3, 6, 9, 12, 16], foes = spots.map(z => m.imp(X, from + z));
    const hold = () => foes.forEach((foe, i) => { foe.x = X; foe.z = from + spots[i]!; foe.state = 'hurt'; }), lost = () => foes.map(f => 1000 - f.hp);
    m.punch(ada, 0); m.run(1500, hold);
    const [a, b, c, d, e] = lost() as [number, number, number, number, number];
    expect(a).toBeGreaterThan(0); expect(b).toBeGreaterThan(a); expect(c).toBeGreaterThan(b); expect(d).toBeGreaterThan(c); expect(e).toBe(0);
    // A patch that widens the weapon takes its arrows further than that.
    const wide = meadow(), cy = wide.join('Cy', X, from, 'emberwood_greatbow', 'wooden_quiver', 'needle', 'puffcap'), far = wide.imp(X, from + 16);
    wide.adventure.remember('levels:xp:cy', xpUpTo(5));
    lay(wide.adventure, cy, boardWith([['emberwood_greatbow', 2, 2, 0], ['puffcap', 0, 3, 0], ['wooden_quiver', 5, 2, 0]]));
    wide.run(1000); wide.punch(cy, 0); wide.run(1500, () => { far.x = X; far.z = from + 16; far.state = 'hurt'; });
    expect(far.hp).toBeLessThan(1000);
    SPIRIT.on = true;
    const n = meadow(), ben = n.join('Ben', X, Z, 'emberwood_greatbow', 'wooden_quiver', 'yellow_pendant'), loose = [[-2, 4], [1.8, 6], [-1.5, 8]].map(([x, z]) => n.imp(X + x!, Z + z!));
    for (const wear of ['emberwood_greatbow', 'yellow_pendant']) n.ask(ben, 'gear', { wear });
    n.run(300, () => loose.forEach(foe => { foe.state = 'hurt'; })); n.ask(ben, 'abilities', { press: 'offhand', dir: 0, x: X, z: Z + 6 }); n.run(1200);
    for (const foe of loose) expect(foe.hp).toBeLessThan(1000);
    for (const foe of loose) expect(Math.abs(foe.x - X)).toBeLessThan(0.7);
    // The roots hold them there, and let go again.
    const at = loose.map(foe => [foe.x, foe.z]); n.run(300); expect(loose.map(foe => [foe.x, foe.z])).toEqual(at);
    n.run(2500); expect(loose.map(foe => [foe.x, foe.z])).not.toEqual(at);
    // A large one is held where it stands, and the glow under it lasts as long as that does.
    const o = meadow(), cleo = o.join('Cleo', X, Z, 'emberwood_greatbow', 'wooden_quiver', 'yellow_pendant'), large = o.imp(X + 2, Z + 5); Object.assign(large, { rank: rankOf('champion') }); expect(isLarge(large)).toBe(true);
    for (const wear of ['emberwood_greatbow', 'yellow_pendant']) o.ask(cleo, 'gear', { wear });
    o.run(300, () => { large.state = 'hurt'; }); o.ask(cleo, 'abilities', { press: 'offhand', dir: 0, x: X, z: Z + 6 });
    let held = 0, stood: number[] = []; for (let t = 0; t < 2500; t += STEP_MS) { o.run(STEP_MS); if (large.rooted && o.now() >= large.rooted.from && o.now() < large.rooted.until) { if (!held++) stood = [large.x, large.z]; expect([large.x, large.z]).toEqual(stood); } }
    const grabs = o.news('greatbow').find(g => g.t === 'grabs') as { imps: [number, number, number][] };
    expect(held).toBeGreaterThan(10); expect(large.hp).toBeLessThan(1000); expect(grabs.imps).toEqual([[large.id, 0, large.rooted!.until]]);
  });
});

describe('changing gear in a fight', () => {
  afterEach(() => { SPIRIT.on = false; });
  /** Ada in a fight that goes on until the test ends. */
  const fighting = (...items: ItemId[]) => {
    SPIRIT.on = true;
    const m = meadow(), ada = m.join('Ada', X, Z, ...items), foe = m.imp(X, Z + 3), hold = () => { Object.assign(foe, { target: ada.id, state: 'hurt', x: X, z: Z + 3, hp: 1000 }); };
    const run = (ms: number) => m.run(ms, hold), wear = (item: ItemId) => { m.ask(ada, 'gear', { wear: item }); run(STEP_MS); }, press = (slot: 'offhand' | 'pendant') => { m.ask(ada, 'abilities', { press: slot, dir: 0 }); run(STEP_MS); };
    /** For how long this button still waits, by the last that the browser heard. */
    const uses = () => m.news('abilities').length, energy = () => m.news('spirit').at(-1) as { kind: string; left: number; most: number };
    wear(items[0]!); run(500); expect(inCombat(m.adventure, ada)).toBe(true);
    return { m, ada, run, wear, press, uses, energy };
  };
  it('works at once, and the cooldown of the right click goes on with every weapon', () => {
    const { m, ada, run, wear, press, uses } = fighting('moonsliver', 'greatsword', 'blue_pendant');
    wear('greatsword'); expect(wornBy(m.adventure, ada).weapon).toBe('greatsword');
    press('offhand'); expect(uses()).toBe(1);
    run(1000); wear('moonsliver'); press('offhand'); expect(uses()).toBe(1);
    run(1000); wear('greatsword'); press('offhand'); expect(uses()).toBe(1);
    // Six seconds after the first, and not after the last change.
    wear('moonsliver'); run(3000); press('offhand'); expect(uses()).toBe(1);
    run(1000); press('offhand'); expect(uses()).toBe(2);
  });
  it('neither resets Shift nor gives energy, and loses none', () => {
    const { m, ada, run, wear, press, uses, energy } = fighting('thorn_sword', 'blue_pendant', 'yellow_pendant');
    wear('blue_pendant'); run(40_000); press('pendant'); expect(uses()).toBe(1);
    const left = energy().left; expect(left).toBeLessThan(90);
    wear('yellow_pendant'); expect(energy()).toMatchObject({ kind: 'yellow', left: 30 });
    press('pendant'); expect(uses()).toBe(1);
    m.ask(ada, 'gear', { off: 'pendant' }); run(200); wear('blue_pendant');
    expect(energy().kind).toBe('blue'); expect(Math.abs(energy().left - left)).toBeLessThan(5);
    run(12_000); press('pendant'); expect(uses()).toBe(1);
    run(9000); press('pendant'); expect(uses()).toBe(2);
  });
  it('keeps the patchwork as it is until half a second after the fight', () => {
    const m = meadow(); m.adventure.remember('levels:xp:ada', xpUpTo(5));
    const ada = m.join('Ada', X, Z, 'needle', 'thorn_sword', 'cloth_heart'), foe = m.imp(X, Z + 3), hold = (target: number | null) => () => { Object.assign(foe, { target, state: 'hurt', x: X, z: Z + 3 }); };
    const hearts = () => boardOf(m.adventure, ada).pieces.filter(p => p.item === 'cloth_heart').length, asks = (pieces: unknown[]) => m.ask(ada, 'patchwork', { board: { spaces: [[3, 2], [4, 2]], pieces } }), sword = ['thorn_sword', 2, 1, 0], heart = ['cloth_heart', 3, 2, 0];
    m.ask(ada, 'gear', { wear: 'thorn_sword' });
    asks([sword, heart]); expect(hearts()).toBe(1); asks([sword]); expect(hearts()).toBe(0);
    m.run(500, hold(ada.id)); asks([sword, heart]); expect(hearts()).toBe(0);
    m.run(300, hold(null)); asks([sword, heart]); expect(hearts()).toBe(0);
    m.run(400, hold(null)); asks([sword, heart]); expect(hearts()).toBe(1);
    expect(inCombat(m.adventure, ada)).toBe(true);
  });
  it('heals nobody who takes a shield off and puts it on again', () => {
    const { m, ada, wear } = fighting('thorn_sword', 'silver_shield'), hero = () => healthOf(m.adventure, ada) as { health: number; most: number };
    hero().health = 40; const { most } = hero();
    for (let i = 0; i < 5; i++) { wear('silver_shield'); expect(hero().most).toBeGreaterThan(most); wear('thorn_sword'); }
    expect(hero().health).toBeCloseTo(40, 0); expect(hero().most).toBe(most);
  });
  it('makes nobody swing sooner, and another weapon begins its combo from the start', () => {
    const { m, ada, run, wear } = fighting('greatsword', 'thorn_sword'), swings = () => m.news('combat').filter(n => n.swing === ada.id);
    m.punch(ada, 0); run(100); wear('thorn_sword'); m.punch(ada, 0); run(100);
    expect(swings().length).toBe(1);
    run(WEAPONS.greatsword.moves[0].time); m.punch(ada, 0);
    expect(swings().at(-1)).toMatchObject({ weapon: 'thorn_sword', move: 0 });
  });
});

describe('the ghost of the Nightglass Shield', () => {
  const thrown = (map = OPEN) => { const m = meadow(map), ada = m.join('Ada', X, Z, 'nightglass_shield'); m.run(200); const press = (x: number, z: number, again?: true) => { m.ask(ada, 'abilities', { press: 'offhand', dir: Math.atan2(x - ada.x, z - ada.z), x, z, ...(again && { again }) }); }; return { m, ada, press }; };
  const dashed = (m: ReturnType<typeof meadow>) => m.news('nightglassShield').filter(n => n.t === 'dashes').length;
  it('lets nobody dash without one, twice to the same one, or to a place where it is not', () => {
    const { m, ada, press } = thrown();
    press(X, Z + 6, true); expect(dashed(m)).toBe(0);
    press(X, Z + 6); m.run(700);
    press(X + 7, Z - 5, true); expect(dashed(m)).toBe(0);
    press(X, Z + 6, true); press(X, Z + 6, true); m.run(300); expect(dashed(m)).toBe(1);
    press(X, Z + 6, true); m.run(300); expect(dashed(m)).toBe(1);
    expect(ada.z).toBeLessThan(Z + 7);
  });
  it('marks whoever it goes through, and the next hit uses the mark up', () => {
    const { m, ada, press } = thrown(), foe = m.imp(X, Z + 3);
    press(X, Z + 6); m.run(700); const after = foe.hp;
    expect(after).toBeLessThan(1000);
    expect(isMarked(m.adventure, ada, foe)).toBe(true);
    ada.z = Z + 2; m.punch(ada, 0); m.run(500);
    expect(foe.hp).toBeLessThan(after); expect(isMarked(m.adventure, ada, foe)).toBe(false);
  });
  it('hits whoever the dash goes through as they are passed, each only once, and nobody who steps in behind', () => {
    const { m, ada, press } = thrown(), near = m.imp(X, Z + 2), far = m.imp(X, Z + 6), late = m.imp(X + 4, Z + 2);
    press(X, Z + 8); m.run(700); const [a, b] = [near.hp, far.hp];
    press(X, Z + 8, true); ada.z = Z + 2; m.run(50);
    expect(near.hp).toBeLessThan(a); expect(far.hp).toBe(b);
    const once = near.hp, never = late.hp; ada.z = Z + 5; m.run(50); late.x = X; ada.z = Z + 8; m.run(600);
    expect(far.hp).toBeLessThan(b); expect(near.hp).toBe(once); expect(late.hp).toBe(never);
  });
  it('goes through trees with its owner, who never ends up in one, and neither gets through a wall', () => {
    const tree = (z: number) => ({ id: 900 + z, kind: 'pine' as const, x: X, z, radius: 0.5, size: 1 }), map = { ...OPEN, scenery: [...OPEN.scenery, tree(Z + 3), tree(Z + 6)] };
    for (const walled of [false, true]) {
      const { m, ada, press } = thrown(map); if (walled) m.adventure.add('wall', X, Z + 4, { turn: 0 });
      press(X, Z + 6); m.run(700); const sent = sentBy(m.adventure, ada)!;
      if (walled) { expect(sent.far).toBeLessThan(4); continue; }
      const { land } = m.adventure, to = Z + sent.far; expect(Math.abs(to - Z - 6)).toBeLessThan(1.3); expect(land.canWalk(X, to)).toBe(true);
      press(X, to, true); lungeSteps(sent.far, GHOST.dash).forEach((part, i) => { m.world.receive(ada, i + 1, [{ dx: 0, dz: 0, pull: [0, part], through: true }]); m.run(STEP_MS); });
      expect(ada.z).toBeCloseTo(to, 1);
      // Nobody gets through one by only saying so.
      ada.x = X; ada.z = Z + 1; m.run(3000); m.world.receive(ada, 50, [{ dx: 0, dz: 0, pull: [0, 3], through: true }]); m.run(STEP_MS); expect(Math.hypot(ada.x - X, ada.z - Z - 4)).toBeGreaterThan(0.5);
    }
  });
});
