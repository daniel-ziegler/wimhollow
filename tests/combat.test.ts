// Fighting thistle imps: who decides a hit, hearts, drops and being knocked out.
import { describe, expect, it } from 'vitest';
import { fightOf } from '../src/client/fight';
import { Game } from '../src/client/game';
import { isLying } from '../src/client/revive';
import { Adventure, NEW_ADVENTURE, type Note } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { HERO, hurtPlayer, removeImp, spawnFoe, spawnImp, standUp, WEAPONS } from '../src/rules/features/combat';
import { IMP, type Imp, type ImpOrders } from '../src/rules/features/imps';
import { kindOf } from '../src/rules/features/kinds';
import { fullHealth } from '../src/rules/features/kinds/strength';
import { castNet, NET } from '../src/rules/features/nets';
import { GARDENS, reachOf } from '../src/rules/features/puzzle-board';
import type { WorldMap } from '../src/rules/map';
import type { ServerMessage } from '../src/rules/protocol';
import { REVIVE } from '../src/rules/features/revive';
import { World, type Player } from '../src/rules/world';

const SIZE = 60, MID = SIZE / 2;
const FIST = WEAPONS.fists.moves[0].damage, FULL = fullHealth(kindOf({ kind: 'imp' }), { form: 0 }, false);
type News = Record<string, Note>;

/** An empty meadow. luck is what random() gives. */
function meadow(luck = 0.99) {
  const map: WorldMap = { size: SIZE, scenery: [], spawn: { x: MID, z: MID }, tiles: Array(SIZE * SIZE).fill('grass') };
  let now = 1e12;
  const world = new World(map), told: { to: Player | undefined; message: ServerMessage }[] = [], keep = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => luck, tell: (message, to) => { told.push({ message, to }); }, cleared: keep,
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false);
  const join = (name: string, x = MID, z = MID) => { const p = world.join(name, 0, { x, z, facing: 0 }); adventure.joined(p); return p; };
  const run = (ms: number, each?: () => void) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; world.step(STEP_MS); adventure.step(); each?.(); } };
  const imp = (x: number, z: number, orders?: ImpOrders) => { const made = spawnImp(adventure, x, z, orders)!; run(IMP.sprout); return made; };
  /** Makes it go for someone, as if they had hit it. */
  const anger = (foe: Imp, p: Player) => { foe.target = p.id; foe.state = 'chase'; foe.since = now; };
  const punch = (p: Player, at: { x: number; z: number }, seen = now) => adventure.receive(p, { t: 'ask', feature: 'combat', ask: { punch: Math.atan2(at.x - p.x, at.z - p.z), seen } });
  /** Punches until it is beaten. It is put back in reach each time, and can't bite. */
  const beat = (p: Player, foe: Imp) => { for (let i = 0; i < 40 && foe.hp > 0; i++) { foe.x = p.x + 0.8; foe.z = p.z; foe.state = 'tired'; foe.since = now; foe.trail.length = 0; punch(p, foe); run(500); } };
  const news = (key: string, to?: Player) => told.flatMap(({ message: m, to: who }) => (m.t === 'news' && m.feature === 'combat' && (!to || !who || who === to) && key in (m.news as News) ? [m.news as News] : []));
  /** All that someone hears of fights, in order. */
  const all = (to: Player) => told.flatMap(({ message: m, to: who }) => (m.t === 'news' && m.feature === 'combat' && (!who || who === to) ? [m.news as News] : []));
  return { adventure, world, join, run, imp, anger, punch, beat, news, all, get now() { return now; } };
}

describe('a net', () => {
  it('always lets go: by itself, and sooner with every swing or blow of a friend', () => {
    for (const how of ['waits', 'swings', 'friend'] as const) {
      const m = meadow(), ada = m.join('Ada'), ben = m.join('Ben', MID + 1.2, MID), { nets } = m.adventure.land;
      let held = 0;
      castNet(m.adventure, { x: MID, z: MID + 6 }, ada, 1);
      ben.x = MID + 1.2;
      m.run(NET.flies + NET.lasts + 200, () => {
        if (!nets.has(ada)) return;
        held += STEP_MS;
        if (how === 'swings') m.punch(ada, { x: MID, z: MID + 1 }); else if (how === 'friend') m.punch(ben, ada);
      });
      expect(held).toBeGreaterThan(0);
      expect(held).toBeLessThanOrEqual(how === 'waits' ? NET.lasts + STEP_MS : NET.lasts * 0.85);
      expect(nets.size).toBe(0);
    }
  });
  it('that misses slows people on it, never holds them, and goes', () => {
    const m = meadow(), ada = m.join('Ada'), { land } = m.adventure;
    castNet(m.adventure, { x: MID, z: MID + 6 }, ada, 1); ada.x = MID + 3; m.run(NET.flies + 100);
    expect([land.nets.size, land.snags.size]).toEqual([0, 1]);
    const goes = (x: number) => { const body = { x, z: MID, facing: 0 }; land.stride(body, { dx: 0, dz: 1 }); return body.z - MID; };
    expect(goes(MID)).toBeCloseTo(goes(MID + 3) * NET.drags, 5);
    m.run(NET.lies + 100);
    expect(land.snags.size).toBe(0);
  });
  it('goes when whoever is in it leaves', () => {
    const m = meadow(), ada = m.join('Ada');
    castNet(m.adventure, { x: MID, z: MID + 6 }, ada, 1); m.run(NET.flies + 100);
    expect(m.adventure.land.nets.size).toBe(1);
    m.adventure.left(ada);
    expect(m.adventure.land.nets.size).toBe(0);
  });
});

describe('punches', () => {
  it('hit only what is in front and in reach, and everyone hears the same health', () => {
    const m = meadow(), ada = m.join('Ada'), ben = m.join('Ben', MID, MID + 8), foe = m.imp(MID + 1, MID);
    m.punch(ada, { x: MID - 1, z: MID });
    m.punch(ben, foe);
    expect(foe.hp).toBe(FULL);
    m.run(1000);
    foe.x = ada.x + 1; foe.z = ada.z; foe.trail.length = 0;
    m.punch(ada, foe); m.run(150);
    expect(foe.hp).toBe(FULL - FIST);
    expect(m.news('hit', ada)).toEqual(m.news('hit', ben));
    expect(m.news('hit')).toMatchObject([{ hit: foe.id, by: ada.id, hp: FULL - FIST }]);
  });
  it('come no faster than the combo allows', () => {
    const m = meadow(), ada = m.join('Ada'), foe = m.imp(MID + 0.9, MID);
    for (let i = 0; i < 20; i++) m.punch(ada, foe);
    expect(foe.hp).toBeGreaterThanOrEqual(FULL - 2 * FIST);
    m.run(3000);
    const before = m.news('swing').length;
    for (let i = 0; i < 40; i++) { m.punch(ada, foe); m.run(50); }
    const average = WEAPONS.fists.moves.reduce((sum, move) => sum + move.time, 0) / 3;
    expect(m.news('swing').length - before).toBeLessThanOrEqual(2000 / average + 2);
  });
  it('are judged by where you saw the imp, but not by the distant past', () => {
    const m = meadow(), ada = m.join('Ada'), foe = m.imp(MID + 1, MID);
    m.run(100);
    const seen = m.now;
    // It leaps away right after her fist landed, and the news of that hasn't reached Ada.
    m.run(WEAPONS.fists.moves[0].contact + 50); foe.x += 2.5; m.run(100);
    m.punch(ada, { x: MID + 1, z: MID }, seen);
    expect(foe.hp).toBe(FULL - FIST);
    foe.x = MID + 6; m.run(1000); foe.x = MID + 6;
    m.punch(ada, { x: MID + 1, z: MID }, seen);
    expect(foe.hp).toBe(FULL - FIST);
  });
  it('never keep an enemy from attacking, however many people hit it', () => {
    for (const kind of ['imp', 'cub'] as const) for (const count of [1, 2, 4]) {
      const m = meadow(), foe = spawnFoe(m.adventure, kind, MID, MID)!, people = Array.from({ length: count }, (_, i) => m.join(`P${i}`, MID + Math.sin(i * 1.57), MID + Math.cos(i * 1.57))), attacks: number[] = [];
      m.anger(foe, people[0]!);
      let was = '';
      // It never runs out of health, and they all hit it as fast as fists go.
      m.run(12_000, () => {
        foe.hp = 1000; foe.trail.length = 0;
        people.forEach((p, i) => { p.x = foe.x + Math.sin(i * 1.57); p.z = foe.z + Math.cos(i * 1.57); m.punch(p, foe); });
        if (foe.state !== was && (foe.state === 'pounce' || foe.state === 'slash')) attacks.push(m.now);
        was = foe.state;
      });
      expect(attacks.length, `${kind}, ${count} people`).toBeGreaterThanOrEqual(4);
      // The Thistlurk closes up for a while in between.
      expect(Math.max(...attacks.slice(1).map((at, i) => at - attacks[i]!))).toBeLessThan(kind === 'cub' ? 5000 : 3000);
    }
  });
});

describe('health', () => {
  it('is one heart more while you have the sword, and leaving and coming back adds nothing', () => {
    const m = meadow(), ada = m.join('Ada'), told = () => m.news('most', ada).at(-1);
    hurtPlayer(m.adventure, ada, 40, 0);
    m.adventure.give(ada, { thorn_sword: 1 }); m.run(100);
    expect(told()).toEqual({ health: 80, most: 120, down: false });
    m.adventure.take(ada, { thorn_sword: 1 }); m.run(100);
    expect(told()).toEqual({ health: 80, most: 100, down: false });
    m.adventure.give(ada, { thorn_sword: 1 }); m.run(100);
    m.adventure.joined(ada); m.run(100);
    expect(told()).toEqual({ health: 100, most: 120, down: false });
  });
  /** Ada falls, and `lies` is whether Ben sees her on the ground. */
  function watched() {
    const m = meadow(), ada = m.join('Ada', MID + 5, MID), ben = m.join('Ben'), game = new Game('valley-1', () => true), fight = fightOf(game);
    game.receive({ t: 'welcome', you: ben.id, tick: 0, players: [ada, ben].map(({ id, name, look, x, z }) => ({ id, name, look, x, z, facing: 0 })), objects: [] } as unknown as ServerMessage, 0);
    const person = game.people.get(ada.id)!; let heard = m.all(ben).length, sees = false;
    const run = (ms: number, walks = false) => m.run(ms, () => {
      const news = m.all(ben); for (const n of news.slice(heard)) fight.receive(n, m.now); heard = news.length;
      // A friend falls where their walk ends, which is shown a moment after the news. Each picture looks whether it is time.
      fight.frame(m.now, 50); person.walking = walks; sees = isLying(fight, person, m.now);
    });
    hurtPlayer(m.adventure, ada, 1000, 0); run(2000);
    return { m, ada, run, lies: () => sees };
  }
  it('lost: friends see you lie, and stand as soon as you are up again, however that came', () => {
    const { m, ada, run, lies } = watched();
    expect(lies()).toBe(true);
    standUp(m.adventure, ada); run(100); expect(lies()).toBe(false);
    // And while Wim was still at it.
    run(3000); hurtPlayer(m.adventure, ada, 1000, 0); run(HERO.down + 1500); expect(lies()).toBe(true);
    standUp(m.adventure, ada); run(100); expect(lies()).toBe(false);
  });
  it('who comes later sees who lies there already, and whoever left and came back is not left lying', () => {
    const { m, ada, run } = watched(), eve = m.join('Eve', MID, MID + 3), fight = fightOf(new Game('valley-1', () => true));
    let heard = 0; const hear = () => { const news = m.all(eve); for (const n of news.slice(heard)) fight.receive(n, m.now); heard = news.length; };
    heard = m.all(eve).findIndex(n => 'lie' in n); expect(heard).toBeGreaterThan(-1); hear();
    expect([...fight.down]).toEqual([ada.id]);
    standUp(m.adventure, ada); run(100); hear(); expect(fight.down.size).toBe(0);
    hurtPlayer(m.adventure, ada, 1000, 0); run(3000); hear(); fight.left(ada.id); expect(fight.down.size).toBe(0);
  });
  it('back with Wim: friends see you lie until you rise, but never while you walk', () => {
    const { run, lies } = watched();
    run(HERO.down - 2000 + 1500); expect(lies()).toBe(true);
    run(100, true); expect(lies()).toBe(false);
    run(100); expect(lies()).toBe(false);
    const other = watched(); other.run(HERO.down - 2000 + REVIVE.land * 1000 + 200); expect(other.lies()).toBe(false);
  });
  it('run out: you wake up at the start with all your things', () => {
    const m = meadow(), ada = m.join('Ada', MID + 15, MID);
    m.adventure.give(ada, { branch: 3 });
    const foe = m.imp(ada.x + 1, ada.z);
    m.anger(foe, ada);
    m.run(40_000, () => { if (m.news('woke').length) removeImp(m.adventure, foe); });
    expect(m.news('bit').some(n => n.health === 0)).toBe(true);
    expect(m.news('woke')).toEqual([{ woke: ada.id, health: HERO.health * HERO.wakes }]);
    expect(Math.hypot(ada.x - MID, ada.z - MID)).toBeLessThan(2);
    expect(m.adventure.bag(ada)).toEqual({ branch: 3 });
  });
});

describe('imps', () => {
  it('stay out of water and behind walls', () => {
    const m = meadow();
    const ada = m.join('Ada', MID + 3, MID);
    for (let dz = -4; dz <= 4; dz++) m.adventure.add('wall', MID + 1, MID + 0.5 + dz, { turn: 1 });
    const foe = m.imp(MID - 1.5, MID);
    m.anger(foe, ada);
    m.run(6000, () => { if (Math.abs(foe.z - MID) < 4) expect(foe.x).toBeLessThan(MID + 1); });
  });
});

describe('your own punches in the browser', () => {
  const start = () => {
    const game = new Game('valley-1', () => true), fight = fightOf(game);
    return { fight, press: (now: number) => { fight.want(now); return fight.punch(now, null) !== null; } };
  };
  it('are never lost: a press during a punch throws the next one as soon as that one is over', () => {
    for (const early of [10, 100, 190]) {
      const { fight, press } = start(), over = 1000 + WEAPONS.fists.moves[0].time;
      press(1000);
      expect(press(1000 + early)).toBe(false);
      expect(fight.punch(over - 1, null)).toBeNull();
      expect(fight.punch(over, null)).not.toBeNull();
      expect(fight.punch(over + 1000, null)).toBeNull();
    }
  });
});

describe('the short sword', () => {
  /** Which moves come out when someone clicks every so many milliseconds, for them and on the server. */
  const clicks = (every: number, held = false) => {
    const game = new Game('valley-1', () => true), fight = fightOf(game), m = meadow(), ada = m.join('Ada');
    Object.defineProperty(game, 'worn', { value: { ...game.worn, weapon: 'thorn_sword' } });
    m.adventure.give(ada, { thorn_sword: 1 }); m.run(500);
    const mine: number[] = [], { moves } = WEAPONS.thorn_sword;
    let next = 0;
    for (let t = 0; t < 12_000; t += STEP_MS) {
      const now = 1000 + t;
      if (t >= next && !(held && t)) { fight.want(now); next += every; } else if (held && !fight.busy(game.you, now)) fight.want(now, true);
      const ask = fight.punch(now, null);
      if (ask) { mine.push(fight.swings.get(game.you)!.move); m.adventure.receive(ada, { t: 'ask', feature: 'combat', ask: { ...ask, pull: undefined, seen: m.now } } as never); }
      m.run(STEP_MS);
    }
    expect(m.news('swing').map(n => n.move)).toEqual(mine);
    return { mine, harm: mine.reduce((sum, i) => sum + moves[i]!.damage, 0) };
  };
  it('goes through its combo for quick and easy clicks alike, and never does more harm than for a held button', () => {
    const held = clicks(1, true);
    expect(held.mine.slice(0, 4)).toEqual([0, 1, 2, 0]);
    for (const every of [100, 250, 400, 500]) { const { mine, harm } = clicks(every); expect(mine.slice(0, 4), `every ${every} ms`).toEqual([0, 1, 2, 0]); expect(harm, `every ${every} ms`).toBeLessThanOrEqual(held.harm); }
  });
});

describe('near a fence puzzle', () => {
  const second = GARDENS[1]!, edge = reachOf(second);
  /** The second garden stands in the middle, and everyone starts beside it. */
  const beside = () => { const m = meadow(); m.adventure.add('garden', MID, MID, { board: second.id }); m.run(STEP_MS); return m; };
  const gap = (at: { x: number; z: number }) => Math.hypot(at.x - MID, at.z - MID) - edge;

  it('imps let go of whoever walks up to it, and never set foot in it', () => {
    const m = beside(), ada = m.join('Ada', MID, MID + edge + 0.5), foe = m.imp(MID, MID + edge + 4);
    m.anger(foe, ada);
    let nearest = Infinity;
    m.run(20_000, () => { nearest = Math.min(nearest, gap(foe)); });
    expect(foe.state).toBe('idle');
    expect(nearest).toBeGreaterThan(2.3);
    expect(m.news('bit')).toEqual([]);
  });
  it('they get round all three where they lie', () => {
    const m = meadow(), at = (g: { x: number; z: number }) => ({ x: MID + g.x - 74.9, z: MID + g.z - 46.7 });
    for (const g of GARDENS) m.adventure.add('garden', at(g).x, at(g).z, { board: g.id });
    for (let turn = 0; turn < 12; turn++) {
      const a = turn / 12 * Math.PI * 2, goal = { x: MID + Math.sin(a) * 14, z: MID + Math.cos(a) * 14 }, foe = m.imp(MID - Math.sin(a) * 14, MID - Math.cos(a) * 14, { goal, reach: 0 });
      m.run(30_000);
      expect(Math.hypot(foe.x - goal.x, foe.z - goal.z)).toBeLessThan(0.5);
      removeImp(m.adventure, foe);
    }
  });
});
