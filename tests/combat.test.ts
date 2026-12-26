// Fighting thistle imps: who decides a hit, hearts, drops and being knocked out.
import { afterEach, describe, expect, it } from 'vitest';
import { fightOf } from '../src/client/fight';
import { Game } from '../src/client/game';
import { Adventure, NEW_ADVENTURE, type Note } from '../src/rules/adventure';
import { STEP_MS, WALK_SPEED } from '../src/rules/config';
import { heartsFor, nextHealth } from '../src/rules/features/health';
import { addFoe, growHealth, HERO, hurtPlayer, removeFoe, removeImp, spawnFoe, spawnImp, WEAPONS } from '../src/rules/features/combat';
import { IMP, IMP_STATES, SHAKES, type Imp, type ImpOrders } from '../src/rules/features/imps';
import { AMBUSH, CUB } from '../src/rules/features/kinds/cub';
import { IMP_KIND_IDS } from '../src/rules/features/kinds';
import { GARDENS, reachOf } from '../src/rules/features/puzzle-board';
import type { WorldMap } from '../src/rules/map';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

const SIZE = 60, MID = SIZE / 2;
const FIST = WEAPONS.fists.moves[0].damage, SWORD = WEAPONS.thorn_sword.moves[0].damage;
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
  return { adventure, world, join, run, imp, anger, punch, beat, news, get now() { return now; } };
}

describe('punches', () => {
  it('with the Thorn Sword reach farther, hurt more and touch every imp in the way', () => {
    const m = meadow(), ada = m.join('Ada'), foes = [m.imp(MID + 1.9, MID), m.imp(MID + 1, MID + 1)];
    for (const foe of foes) { foe.state = 'tired'; foe.since = m.now; }
    m.adventure.give(ada, { thorn_sword: 1 });
    m.punch(ada, { x: MID + 2, z: MID });
    expect(foes.map(foe => foe.hp)).toEqual([IMP.hp - SWORD, IMP.hp - SWORD]);
    expect(m.news('swing')).toMatchObject([{ weapon: 'thorn_sword' }]);
  });
  it('beat an imp with fourteen punches or four swings of the sword', () => {
    const combo = WEAPONS.thorn_sword.moves.reduce((sum, move) => sum + move.damage, 0);
    expect([Math.ceil(IMP.hp / FIST), combo < IMP.hp, combo + SWORD >= IMP.hp]).toEqual([14, true, true]);
    expect(WEAPONS.fists.moves.map(move => move.damage)).toEqual([FIST, FIST, FIST]);
  });
  it('hit an imp that they only just miss, but not one farther off', () => {
    const m = meadow(), ada = m.join('Ada'), foe = m.imp(MID + 1, MID), full = WEAPONS.fists.reach + IMP.target;
    for (const [gap, hurt] of [[full + 0.3, FIST], [full + 0.45, 0]] as const) {
      foe.hp = IMP.hp; foe.x = ada.x + gap; foe.z = ada.z; foe.state = 'tired'; foe.since = m.now; foe.trail.length = 0;
      m.punch(ada, foe); m.run(800);
      expect(IMP.hp - foe.hp).toBe(hurt);
    }
  });
  it('hit only what is in front and in reach, and everyone hears the same health', () => {
    const m = meadow(), ada = m.join('Ada'), ben = m.join('Ben', MID, MID + 8), foe = m.imp(MID + 1, MID);
    m.punch(ada, { x: MID - 1, z: MID });
    m.punch(ben, foe);
    expect(foe.hp).toBe(IMP.hp);
    m.run(1000);
    foe.x = ada.x + 1; foe.z = ada.z; foe.trail.length = 0;
    m.punch(ada, foe);
    expect(foe.hp).toBe(IMP.hp - FIST);
    expect(m.news('hit', ada)).toEqual(m.news('hit', ben));
    expect(m.news('hit')).toMatchObject([{ hit: foe.id, by: ada.id, hp: IMP.hp - FIST }]);
  });
  it('come no faster than the combo allows', () => {
    const m = meadow(), ada = m.join('Ada'), foe = m.imp(MID + 0.9, MID);
    for (let i = 0; i < 20; i++) m.punch(ada, foe);
    expect(foe.hp).toBeGreaterThanOrEqual(IMP.hp - 2 * FIST);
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
    // It leaps away, and the news of that hasn't reached Ada.
    foe.x += 2.5; m.run(100);
    m.punch(ada, { x: MID + 1, z: MID }, seen);
    expect(foe.hp).toBe(IMP.hp - FIST);
    foe.x = MID + 6; m.run(1000); foe.x = MID + 6;
    m.punch(ada, { x: MID + 1, z: MID }, seen);
    expect(foe.hp).toBe(IMP.hp - FIST);
  });
  it.each([{}, { punch: '1', seen: 1 }, { punch: null, seen: 1 }, { punch: 1 }])('ignore %j', ask => {
    const m = meadow(), ada = m.join('Ada');
    m.adventure.receive(ada, { t: 'ask', feature: 'combat', ask });
    expect(m.news('swing')).toEqual([]);
  });
  it('make an imp mad after two in a row, and then it pounces whatever you do', () => {
    const m = meadow(), ada = m.join('Ada'), foe = m.imp(MID + 0.9, MID);
    const again = () => { foe.x = ada.x + 0.9; foe.z = ada.z; foe.trail.length = 0; m.punch(ada, foe); };
    again(); m.run(300); expect(foe).toMatchObject({ state: 'hurt', mad: false });
    again(); expect(foe).toMatchObject({ hp: IMP.hp - 2 * FIST, state: 'hurt', mad: true });
    m.run(SHAKES + 50); expect(foe.state).toBe('wind');
    again(); expect(foe).toMatchObject({ hp: IMP.hp - 3 * FIST, state: 'wind' });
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
      expect(Math.max(...attacks.slice(1).map((at, i) => at - attacks[i]!))).toBeLessThan(3000);
    }
  });
});

describe('the last cut of the sword', () => {
  it('hits where people and imps are when it lands, for twice as much', () => {
    const m = meadow(), ada = m.join('Ada'), [, , slam] = WEAPONS.thorn_sword.moves, hits: number[][] = [];
    m.adventure.give(ada, { thorn_sword: 1 });
    addFoe(m.adventure, { x: MID + 2.9, z: MID, radius: 1, hit: (_, damage, __, stagger) => { hits.push([damage, stagger]); } });
    const at = { x: MID + 2.9, z: MID };
    for (const move of WEAPONS.thorn_sword.moves) { m.punch(ada, at); if (move !== slam) m.run(move.time); }
    expect(hits).toEqual([]);
    m.run(slam.contact - 100);
    expect(hits).toEqual([]);
    m.run(150);
    expect(hits).toEqual([[slam.damage, slam.stagger]]);
    expect([slam.damage, slam.stagger]).toEqual([2 * SWORD, 4 * WEAPONS.thorn_sword.moves[0].stagger]);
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
  it('grows by a heart at a time, and each heart stands for the same share', () => {
    const m = meadow(), ada = m.join('Ada'), told = () => m.news('most', ada).at(-1);
    hurtPlayer(m.adventure, ada, 30, 0);
    growHealth(m.adventure, ada);
    expect(told()).toEqual({ health: 90, most: 120, down: false });
    for (let i = 0; i < 5; i++) growHealth(m.adventure, ada);
    expect(told()).toMatchObject({ most: 280 });
    expect(heartsFor(280)).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect([heartsFor(100), heartsFor(200), heartsFor(1000), heartsFor(25_000), heartsFor(1e9)].map(h => [h.length, h[0], h.at(-1)])).toEqual([[5, 0, 0], [10, 0, 0], [10, 1, 1], [10, 3, 3], [10, 7, 7]]);
    m.run(HERO.rest + HERO.heal * 5);
    expect(told()).toEqual({ health: 280, most: 280, down: false });
    growHealth(m.adventure, ada, -1);
    expect(told()).toEqual({ health: 200, most: 200, down: false });
    growHealth(m.adventure, ada, -10);
    expect(told()).toEqual({ health: 100, most: 100, down: false });
  });
  it('are lost to a pounce, and come back once the fight is over', () => {
    const m = meadow(), ada = m.join('Ada'), foe = m.imp(MID + 3, MID);
    m.anger(foe, ada);
    m.run(4000, () => { if (m.news('bit').length) removeImp(m.adventure, foe); });
    expect(m.news('bit')).toMatchObject([{ bit: ada.id, health: HERO.health - IMP.damage }]);
    m.run(HERO.rest + 100);
    const heals = HERO.health * HERO.heals, missing = () => HERO.health - Number(m.news('most', ada).at(-1)!.health);
    expect(missing()).toBeLessThan(IMP.damage); expect(missing()).toBeGreaterThan(0);
    m.run(HERO.heal * IMP.damage / heals);
    expect(m.news('most', ada).at(-1)).toEqual({ health: HERO.health, most: HERO.health, down: false });
  });
  it('come back a little in a fight too, but never beyond full health', () => {
    const m = meadow(), ada = m.join('Ada'), last = () => m.news('most', ada).at(-1)?.health;
    hurtPlayer(m.adventure, ada, 10, 0);
    m.run(HERO.mend * 2 + 100); expect(last()).toBe(HERO.health - 10 + HERO.mends * 2);
    hurtPlayer(m.adventure, ada, 10, 0);
    m.run(HERO.rest - 100); expect(last()).toBeLessThan(HERO.health - 10);
    m.run(HERO.rest + HERO.heal * 10); expect(last()).toBe(HERO.health);
  });
  it('are safe when you step out of the way in time', () => {
    const m = meadow(), ada = m.join('Ada'), foe = m.imp(MID + 2, MID);
    m.anger(foe, ada);
    let leaps = 0, was = '';
    m.run(4000, () => {
      if (foe.state === 'pounce' && was !== 'pounce') leaps++;
      was = foe.state;
      // Sideways, from the moment it stops turning.
      if (foe.state === 'wind' && m.now - foe.since >= IMP.wind - IMP.lock) m.world.moveTo(ada, ada.x + Math.cos(foe.dir) * 0.22, ada.z - Math.sin(foe.dir) * 0.22);
    });
    expect(leaps).toBeGreaterThan(0);
    expect(m.news('bit')).toEqual([]);
  });
  it('run out: you wake up at the start with all your things', () => {
    const m = meadow(), ada = m.join('Ada', MID + 15, MID);
    m.adventure.give(ada, { branch: 3 });
    const foe = m.imp(ada.x + 1, ada.z);
    m.anger(foe, ada);
    m.run(40_000, () => { if (m.news('woke').length) removeImp(m.adventure, foe); });
    expect(m.news('bit').some(n => n.health === 0)).toBe(true);
    expect(m.news('woke')).toEqual([{ woke: ada.id, health: HERO.health }]);
    expect(Math.hypot(ada.x - MID, ada.z - MID)).toBeLessThan(2);
    expect(m.adventure.bag(ada)).toEqual({ branch: 3 });
  });
});

describe('drops', () => {
  it('give everyone who hit the imp a tuft by their fifth at the latest', () => {
    const m = meadow(0.99), ada = m.join('Ada'), ben = m.join('Ben', MID, MID + 0.5);
    for (let i = 1; i <= 5; i++) {
      const foe = m.imp(MID + 1, MID);
      if (i === 5) { foe.x = ben.x + 0.8; foe.z = ben.z; m.punch(ben, foe); m.run(400); }
      m.beat(ada, foe); m.run(1000);
      expect(m.adventure.bag(ada).thistle_tuft ?? 0).toBe(i === 5 ? 1 : 0);
    }
    expect(m.adventure.bag(ben)).toEqual({});
  });
  it('give a tuft at once to the lucky, and only to those who hit it', () => {
    const m = meadow(0.1), ada = m.join('Ada'), ben = m.join('Ben', MID, MID + 0.5), foe = m.imp(MID + 1, MID);
    m.beat(ada, foe);
    expect(m.adventure.bag(ada)).toEqual({ thistle_tuft: 1 });
    expect(m.adventure.bag(ben)).toEqual({});
  });
});

describe('imps', () => {
  it('leave people alone until one hits them, then go for that person until they get away', () => {
    const m = meadow(), ada = m.join('Ada'), ben = m.join('Ben', MID, MID + 1.5), foe = m.imp(MID + 1, MID);
    m.run(8000);
    expect(m.news('bit')).toEqual([]);
    foe.x = ada.x + 0.9; foe.z = ada.z; foe.trail.length = 0;
    m.punch(ada, foe); m.run(1500);
    expect(foe).toMatchObject({ target: ada.id });
    foe.x = ben.x + 0.9; foe.z = ben.z; foe.trail.length = 0; foe.state = 'tired';
    m.punch(ben, foe); m.run(1000);
    expect(foe).toMatchObject({ target: ben.id });
    // Ben gets away, so it is Ada's turn, who hit it too. Then she leaves as well.
    m.world.moveTo(ben, 3, 3); m.run(2500);
    expect(foe).toMatchObject({ target: ada.id });
    m.world.moveTo(ada, 3, 3); m.run(4000);
    expect(foe).toMatchObject({ target: null, state: 'idle' });
  });
  it('sent for a thing turn on whoever hits them, and go back to it when that person is gone', () => {
    const m = meadow(), ada = m.join('Ada', MID + 2, MID + 1), goal = { x: MID, z: MID }, foe = m.imp(MID - 5, MID, { goal, reach: 0 });
    m.run(4000);
    expect(m.news('bit')).toEqual([]);
    expect(Math.hypot(foe.x - MID, foe.z - MID)).toBeLessThan(0.5);
    m.world.moveTo(ada, foe.x + 0.9, foe.z); m.punch(ada, foe); m.run(3000, () => { ada.x = MID + 3; ada.z = MID; });
    expect(m.news('bit').length).toBeGreaterThan(0);
    m.world.moveTo(ada, 3, 3); goal.x = MID + 4; m.run(6000);
    expect(Math.hypot(foe.x - goal.x, foe.z - goal.z)).toBeLessThan(0.5);
  });
  it('walk to a goal when another feature sends them, attack it, and say when they are beaten', () => {
    const m = meadow(), ada = m.join('Ada', 3, 3);
    let bites = 0, beaten = 0;
    const foe = m.imp(MID - 8, MID, { goal: { x: MID, z: MID }, bite: () => { bites++; }, died: () => { beaten++; } });
    m.run(12_000);
    expect(bites).toBeGreaterThan(1);
    m.world.moveTo(ada, foe.x, foe.z + 1);
    m.beat(ada, foe);
    expect(beaten).toBe(1);
  });
  it('stay out of water and behind walls', () => {
    const m = meadow();
    const ada = m.join('Ada', MID + 3, MID);
    for (let dz = -4; dz <= 4; dz++) m.adventure.add('wall', MID + 1, MID + 0.5 + dz, { turn: 1 });
    const foe = m.imp(MID - 1.5, MID);
    m.anger(foe, ada);
    m.run(6000, () => { if (Math.abs(foe.z - MID) < 4) expect(foe.x).toBeLessThan(MID + 1); });
  });
  it('live all around, with a few cubs among them', () => {
    let seed = 1;
    const m = meadow();
    Object.defineProperty(m.adventure, 'random', { value: () => (seed = (seed * 16807) % 2147483647) / 2147483647 });
    m.join('Ada');
    m.run(3000);
    const { imps } = m.news('imps').at(-1)!, kinds = (imps as number[][]).map(row => IMP_KIND_IDS[row[8]!]);
    const many = kinds.filter(k => k === 'imp').length, cubs = kinds.filter(k => k === 'cub').length;
    expect(cubs).toBeGreaterThan(0); expect(many).toBeGreaterThan(cubs); expect(many).toBeLessThan(24);
  });
});

describe('a kind of enemy', () => {
  const plain = { ...IMP };
  afterEach(() => { for (const key of Object.keys(IMP)) if (!(key in plain)) delete (IMP as unknown as Record<string, unknown>)[key]; Object.assign(IMP, plain); });

  it('can go for people it sees, and not through a wall', () => {
    IMP.sight = 6;
    const m = meadow(), ada = m.join('Ada'), foe = m.imp(MID + 7, MID);
    m.run(1000);
    expect(foe.target).toBe(null);
    for (let z = MID - 6; z < MID + 6; z++) m.adventure.add('wall', MID + 3, z + 0.5, { turn: 1 });
    ada.x = MID + 2;
    m.run(1000);
    expect(foe.target).toBe(null);
    ada.x = MID + 4;
    m.run(200);
    expect(foe.target).toBe(ada.id);
  });

  it('can think for itself and hurt people its own way', () => {
    let hurt = 0;
    IMP.think = (imp, step) => {
      if (imp.state !== 'chase' || !step.who) return false;
      step.slow(20);
      if (step.t > 500 && step.hurt(step.who, 5)) hurt++;
      return true;
    };
    const m = meadow(), ada = m.join('Ada'), foe = m.imp(MID + 4, MID);
    m.anger(foe, ada);
    m.run(700);
    expect(hurt).toBe(1);
    expect(foe.x).toBeCloseTo(MID + 4, 1);
    expect(m.news('bit').at(-1)!.health).toBe(HERO.health - 5);
  });

  it('can step over walls', () => {
    const cross = () => {
      const m = meadow(), goal = { x: MID - 5, z: MID }, foe = m.imp(MID + 5, MID, { goal, reach: 0 });
      for (let z = MID - 15; z < MID + 15; z++) m.adventure.add('wall', MID, z + 0.5, { turn: 1 });
      m.run(8000);
      return foe.x;
    };
    expect(cross()).toBeGreaterThan(MID);
    IMP.overWalls = true;
    expect(cross()).toBeCloseTo(MID - 5, 0);
  });
});

describe('thistle cubs', () => {
  const cub = (m: ReturnType<typeof meadow>, x: number, z: number, orders?: ImpOrders) => { const made = spawnFoe(m.adventure, 'cub', x, z, orders)!; m.run(CUB.sprout + 100); return made; };
  /** Turns someone to a place or away from it. */
  const face = (p: Player, at: { x: number; z: number }, away = false) => { p.facing = Math.atan2(at.x - p.x, at.z - p.z) + (away ? Math.PI : 0); };

  it('lurk for as long as you look at them, always turned to you', () => {
    const m = meadow(), ada = m.join('Ada'); ada.facing = Math.PI / 2;
    const foe = cub(m, MID + 5, MID);
    m.run(10_000, () => { expect(['idle', 'lurk']).toContain(foe.state); });
    expect(foe.state).toBe('lurk');
    expect(m.news('bit')).toEqual([]);
  });

  it('peek and run at you when you turn away, faster than a walk, and slash', () => {
    const m = meadow(), ada = m.join('Ada'); ada.facing = Math.PI / 2;
    const foe = cub(m, MID + 3, MID), seen = new Set<string>();
    face(ada, foe, true);
    // She walks on, away from it.
    m.run(6000, () => { seen.add(foe.state); m.adventure.land.walk(ada, { dx: -1, dz: 0 }); });
    expect([...seen].slice(0, 5)).toEqual(['lurk', 'peek', 'rush', 'slash', 'tired']);
    expect(AMBUSH.speed).toBeGreaterThan(WALK_SPEED);
    expect(m.news('bit')[0]).toMatchObject({ bit: ada.id, health: HERO.health - CUB.damage });
  });

  it('lurk again when you look while they peek, but not once they run', () => {
    const m = meadow(), ada = m.join('Ada'), foe = cub(m, MID + 6, MID), until = (state: string) => { for (let i = 0; i < 200 && foe.state !== state; i++) m.run(STEP_MS); expect(foe.state).toBe(state); };
    face(ada, foe, true); until('peek');
    face(ada, foe); m.run(100);
    expect(foe.state).toBe('lurk');
    face(ada, foe, true); until('rush');
    face(ada, foe); m.run(100);
    expect(foe.state).toBe('rush');
  });

  it('are held back by anyone who looks at them, and by the way a punch went', () => {
    const m = meadow(), ada = m.join('Ada'), ben = m.join('Ben', MID, MID + 2), foe = cub(m, MID + 5, MID);
    face(ada, foe, true); face(ben, foe); m.run(3000);
    expect(foe.state).toBe('lurk');
    face(ben, foe, true); m.punch(ada, foe); m.run(3000);
    expect(foe.state).toBe('lurk');
  });

  it('are held back by someone who walks away but looks back with the mouse', () => {
    const m = meadow(), ada = m.join('Ada'), foe = cub(m, MID + 5, MID);
    let seq = 0;
    const back = (face?: number) => m.run(1000, () => { m.world.receive(ada, ++seq, [{ dx: -0.3, dz: 0 }], face); });
    back(Math.PI / 2);
    expect([foe.state, ada.x < MID - 1]).toEqual(['lurk', true]);
    back();
    expect(['peek', 'rush', 'slash']).toContain(foe.state);
  });

  it('leave someone alone who is far away or knocked out', () => {
    const m = meadow(), ada = m.join('Ada'), foe = cub(m, MID + AMBUSH.near + 4, MID);
    expect([foe.target, foe.state]).toEqual([null, 'idle']);
    foe.x = MID + 3; face(ada, foe, true);
    while (m.news('bit').at(-1)?.health !== 0) m.run(500);
    m.run(1500);
    expect(foe.state).toBe('idle');
  });

  it('slash back after two hits in a row, and have as much health as imps used to', () => {
    const m = meadow(), ada = m.join('Ada'), foe = cub(m, MID + 1, MID), seen = new Set<string>();
    face(ada, foe);
    for (let i = 0; i < 2; i++) { foe.x = MID + 1; foe.z = MID; m.punch(ada, foe); m.run(350); }
    expect(foe.hp).toBe(14);
    m.run(1000, () => { seen.add(foe.state); m.punch(ada, foe); });
    expect(seen).toContain('slash');
    expect(m.news('bit').length).toBe(1);
    m.beat(ada, foe);
    expect(m.news('hit').length).toBe(9);
  });

  it('stay angry once someone hit them, watched or not, until that person is far away', () => {
    const m = meadow(), ada = m.join('Ada'), foe = cub(m, MID + 4, MID), seen = new Set<string>();
    face(ada, foe); m.run(1000); expect(foe.state).toBe('lurk');
    foe.x = MID + 1; foe.trail.length = 0; m.punch(ada, foe);
    m.run(4500, () => { face(ada, foe); seen.add(foe.state); });
    expect(seen).not.toContain('lurk');
    expect(m.news('bit').length).toBeGreaterThan(1);
    ada.x = foe.x - CUB.lose - 6; m.run(1500);
    expect(['idle', 'tired']).toContain(foe.state);
    ada.x = foe.x - 5; face(ada, foe); m.run(2500);
    expect(foe.state).toBe('lurk');
  });

  it('are angry after a slash that hit, but go back to their ambush after one that missed', () => {
    for (const hits of [true, false]) {
      const m = meadow(), ada = m.join('Ada'), foe = cub(m, MID + 5, MID), after = new Set<string>();
      face(ada, foe, true);
      for (let i = 0; i < 200 && foe.state !== 'slash'; i++) m.run(STEP_MS);
      if (!hits) ada.x -= 3;
      m.run(4000, () => { face(ada, foe); after.add(foe.state); });
      expect(after.has('lurk')).toBe(!hits);
      expect(m.news('bit').length > 0).toBe(hits);
    }
  });

  it('go in a raid for whoever hit them, also when that person looks at them', () => {
    const m = meadow(), goal = { x: MID, z: MID }, foe = cub(m, MID - 8, MID, { goal, bite: () => {} }), ada = m.join('Ada', MID - 9, MID);
    m.punch(ada, foe); m.run(4000, () => face(ada, foe));
    expect(m.news('bit').length).toBeGreaterThan(0);
  });

  it('go for walls and plants in a raid, and for people who turn their backs', () => {
    let bites = 0;
    const m = meadow(), goal = { x: MID, z: MID }, foe = cub(m, MID - 8, MID, { goal, bite: () => { bites++; } });
    const ada = m.join('Ada', MID, MID + 3); face(ada, goal);
    m.run(8000);
    expect(bites).toBeGreaterThan(1);
    expect(m.news('bit')).toEqual([]);
    face(ada, goal, true); m.run(4000);
    expect(m.news('bit').length).toBeGreaterThan(0);
    // It is angry with her now. Only when she is far away it goes back to what it came for.
    ada.x = MID + 16; face(ada, goal); foe.x = MID + 1; const before = bites; m.run(8000);
    expect(bites).toBeGreaterThan(before);
  });
});

describe('other enemies', () => {
  it('can be punched, and can hurt people', () => {
    const m = meadow(), ada = m.join('Ada'), hits: number[][] = [], boss = { x: MID + 2, z: MID, radius: 1.2, hit: (_p: Player, damage: number, _dir: number, stagger: number) => { hits.push([damage, stagger]); } };
    addFoe(m.adventure, boss);
    m.punch(ada, { x: MID - 2, z: MID }); m.run(1000);
    expect(hits).toEqual([]);
    m.punch(ada, boss); m.run(1000);
    expect(hits).toEqual([[FIST, 1]]);
    m.adventure.give(ada, { thorn_sword: 1 }); m.punch(ada, boss); m.run(1000);
    expect(hits).toEqual([[FIST, 1], [SWORD, 5]]);
    removeFoe(m.adventure, boss); m.punch(ada, boss);
    expect(hits).toEqual([[FIST, 1], [SWORD, 5]]);
    expect(hurtPlayer(m.adventure, ada, 40, Math.PI / 2, 1)).toBe(true);
    expect(ada.x).toBeCloseTo(MID + 1, 1);
    expect(hurtPlayer(m.adventure, ada, 40, 0)).toBe(false);
    expect(m.news('bit')).toMatchObject([{ bit: ada.id, health: nextHealth(HERO.health) - 40 }]);
  });
});

describe('your own punches in the browser', () => {
  const start = () => {
    const game = new Game('valley-1', () => true), fight = fightOf(game);
    return { fight, press: (now: number) => { fight.want(now); return fight.punch(now, null) !== null; } };
  };
  it('begin the moment you press', () => {
    expect(start().press(1000)).toBe(true);
  });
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
  it('slow your walking only while they last', () => {
    const { fight, press } = start();
    press(1000); fight.frame(1000, 16);
    expect(fight.pace).toBeLessThan(1);
    fight.frame(1400, 16);
    expect(fight.pace).toBe(1);
  });
});

describe('whom an enemy is after, which keeps the sword in hand', () => {
  const seen = (after: number, state: number) => {
    const fight = fightOf(new Game('valley-1', () => true));
    fight.receive({ at: 0, imps: [[1, 8, 0, 0, state, 0, 10, 0, 0, 0, after]] }, 0); fight.frame(200, 16);
    return [1, 2].map(who => fight.hunted(who, 0, 0));
  };
  it('is known for each person, also from far away', () => {
    expect(seen(2, IMP_STATES.indexOf('chase'))).toEqual([false, true]);
    expect(seen(0, IMP_STATES.indexOf('idle'))).toEqual([false, false]);
    expect(seen(2, IMP_STATES.indexOf('dead'))).toEqual([false, false]);
  });
  it('comes from the server once someone hits an imp', () => {
    const m = meadow(), ada = m.join('Ada'), foe = m.imp(MID + 1, MID), after = () => (m.news('imps', ada).at(-1)!.imps as number[][])[0]![10];
    m.run(200);
    expect(after()).toBe(0);
    foe.x = ada.x + 1; foe.z = ada.z; foe.trail.length = 0;
    m.punch(ada, foe); m.run(200);
    expect(after()).toBe(ada.id);
  });
  it('counts a boss fight for everyone near it', () => {
    const fight = fightOf(new Game('valley-1', () => true));
    fight.boss = { name: 'wartlock', resting: false, x: 0, z: 0, radius: 1 };
    expect([fight.hunted(1, 5, 5), fight.hunted(1, 40, 0)]).toEqual([true, false]);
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
  it('a punch does not throw an imp into it', () => {
    const m = beside(), foe = m.imp(MID, MID + edge + 2.7);
    let nearest = Infinity;
    for (let i = 0; i < 6; i++) { foe.vz = -9; foe.state = 'hurt'; foe.since = m.now; m.run(400, () => { nearest = Math.min(nearest, gap(foe)); }); }
    expect(nearest).toBeGreaterThan(2.3);
  });
  it('imps with somewhere to be go round it', () => {
    const m = beside(), goal = { x: MID, z: MID - edge - 7 }, foe = m.imp(MID, MID + edge + 5, { goal, reach: 0 });
    let nearest = Infinity;
    m.run(20_000, () => { nearest = Math.min(nearest, gap(foe)); });
    expect(Math.hypot(foe.x - goal.x, foe.z - goal.z)).toBeLessThan(0.5);
    expect(nearest).toBeGreaterThan(2.3);
  });
  it('they still reach something built right beside it', () => {
    const m = beside(), goal = { x: MID, z: MID - edge - 1.2 }, foe = m.imp(MID, MID + edge + 5, { goal, reach: 0 });
    m.run(20_000);
    expect(Math.hypot(foe.x - goal.x, foe.z - goal.z)).toBeLessThan(0.5);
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
