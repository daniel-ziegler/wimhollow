// The cairn puzzle in the Hollow.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { allowed, fresh, isWon, liftable, move, movesText, perched, readMoves, showing, solve, STEPS, type Move } from '../src/rules/features/cairn-stones';
import { planFor } from '../src/rules/features/building-plan';
import { beside, CAIRNS, cairnsSpot, fromMiddle, slabAcross } from '../src/rules/features/cairns';
import { gardenAt, gardensIn } from '../src/rules/features/imps';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

const ways = STEPS.map(step => solve(step, fresh(step))!);

describe('the stones', () => {
  it('has every stone once in each step, and can be won in 3, 7 and 18 moves', () => {
    for (const { marks, sizes, spots } of STEPS) expect(spots.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: marks * sizes }, (_, i) => Math.floor(i / sizes) * 10 + (i % sizes) + 1));
    expect(ways.map(w => w.length)).toEqual([3, 7, 18]);
    ways.forEach((way, i) => expect(isWon(way.reduce((s, by) => move(STEPS[i]!, s, by), fresh(STEPS[i]!)))).toBe(true));
  });
  it('lets a stone rest on any bigger one, and lifts only stones that lock', () => {
    const stones = { spots: [[3, 2, 1], [13, 2], [12], []], gone: [] };
    expect(stones.spots.map(liftable)).toEqual([3, 1, 1, 0]);
    expect(allowed(stones, [0, 1, 1])).toBe(true); // 1 on 2, its own mark
    expect(allowed(stones, [0, 1, 2])).toBe(true); // 1 on 12, another mark
    expect(allowed(stones, [0, 2, 2])).toBe(false); // the same size
    expect(allowed(stones, [1, 2, 3])).toBe(false); // two marks don't lock
    expect(allowed(stones, [0, 3, 3])).toBe(true);
    for (const wrong of [[0, 0, 3], [0, 4, 3], [0, 1, 0], [3, 1, 0], [9, 1, 0], [0, 1, 9]] as Move[]) expect(allowed(stones, wrong)).toBe(false);
  });
  it('finishes a cairn only on a slab of its own', () => {
    const step = STEPS[1]!, stones = { spots: [[1, 13, 12], [11], []], gone: [] };
    const whole = move(step, stones, [1, 1, 0]);
    expect(whole).toEqual({ spots: [[1, 13, 12, 11], [], []], gone: [] });
    expect(whole.spots.map(pile => perched(step, pile))).toEqual([true, false, false]);
    expect(move(step, whole, [0, 3, 2])).toEqual({ spots: [[1], [], []], gone: [1] });
  });
  it('shows itself without finishing a cairn, and ends with stones that move as one', () => {
    for (const step of STEPS.slice(0, 2)) {
      const show = showing(step), end = show.reduce((s, by) => move(step, s, by), fresh(step));
      expect(show.at(-1)![1]).toBeGreaterThan(1);
      expect(end.gone).toEqual([]);
    }
  });
  it('reads back saved moves, and stops at anything that can’t be', () => {
    expect(readMoves(STEPS[2]!, movesText(ways[2]!))).toEqual(ways[2]);
    expect(readMoves(STEPS[0]!, `${movesText(ways[0]!.slice(0, 1))} 999 x`)).toEqual(ways[0]!.slice(0, 1));
    expect(readMoves(STEPS[0]!, '')).toEqual([]);
  });
  it('lies on dry open ground', () => {
    const map = LANDS[WORLDS.prototype](), { scenery, tiles, size } = map, middle = cairnsSpot(map)!;
    for (let slab = 0; slab < 4; slab++) for (const down of [0, -CAIRNS.back]) {
      const { x, z } = beside(middle, slabAcross(slab), down);
      expect(fromMiddle(middle, x, z).across).toBeCloseTo(slabAcross(slab), 3);
      expect(tiles[Math.floor(z) * size + Math.floor(x)]).toBe('grass');
      expect(Math.min(...scenery.map(s => Math.hypot(s.x - x, s.z - z) - s.radius))).toBeGreaterThan(0.6);
    }
  });
});

describe('playing it together', () => {
  let sqlite: DatabaseSync, now: number, room: Room;
  const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  const start = () => {
    const wild = new WildSave(db, WORLDS.prototype);
    // Everyone arrives beside the stones.
    const land = LANDS[wild.land]();
    room = new Room({ ...land, wild: { ...land.wild!, falls: undefined }, spawn: beside(cairnsSpot(land)!, 0, 3) }, new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, random: () => 0.5 });
  };
  beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); });
  function join(name: string) {
    const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
    const say = (message: ClientMessage) => line.message(JSON.stringify(message));
    say({ t: 'hello', name });
    now += STEP_MS; room.step();
    const seen = () => heard.flatMap(m => (m.t === 'welcome' ? m.adventure!.things : m.t === 'thing' ? [m.thing] : [])).filter(t => t.kind === 'cairns').at(-1)!.state;
    const slabs = () => new Set(heard.flatMap(m => (m.t === 'welcome' ? m.adventure!.things : m.t === 'thing' ? [m.thing] : [])).filter(t => t.kind === 'cairn_slab').map(t => t.id)).size;
    return { heard, seen, slabs, ask: (ask: Record<string, unknown>) => say({ t: 'ask', feature: 'cairns', ask }), testing: (ask: Record<string, unknown>) => say({ t: 'ask', feature: 'testing', ask }), hangUp: () => line.closed() };
  }
  const play = (who: ReturnType<typeof join>, step: number) => ways[step]!.forEach((by, at) => who.ask({ step, at, move: by }));

  it('shows a move to everyone, lets anyone undo it, and saves it', () => {
    const ada = join('Ada'), ben = join('Ben'), [first, second] = ways[0]!;
    ada.ask({ step: 0, at: 0, move: first });
    expect(ben.seen()).toMatchObject({ step: 0, moves: movesText([first!]), solved: false });
    ben.ask({ step: 0, at: 0, move: first }); // Ada was quicker
    expect(ada.seen().moves).toBe(movesText([first!]));
    ben.ask({ step: 0, at: 1, move: second });
    ada.ask({ step: 0, at: 2, undo: true });
    expect(ben.seen().moves).toBe(movesText([first!]));
    ada.hangUp(); ben.hangUp(); start();
    const cy = join('Cy');
    expect(cy.seen().moves).toBe(movesText([first!]));
    cy.ask({ step: 0, at: 1, again: true });
    expect(cy.seen().moves).toBe('');
  });
  it('goes on to the next stones, adds the fourth slab, and stays solved', () => {
    const ada = join('Ada'), ben = join('Ben');
    play(ada, 0);
    expect(ben.seen()).toMatchObject({ step: 1, moves: '', solved: false });
    play(ben, 1);
    expect([ada.slabs(), ada.seen().step]).toEqual([4, 2]);
    play(ada, 2);
    expect(ben.seen()).toMatchObject({ step: 2, moves: movesText(ways[2]!), solved: true });
    ben.ask({ step: 2, at: ways[2]!.length, again: true });
    ada.hangUp(); ben.hangUp(); start();
    expect(join('Cy').seen().solved).toBe(true);
    expect(join('Di').slabs()).toBe(4);
    const eve = join('Eve');
    eve.testing({ cairns: true });
    expect(eve.seen()).toMatchObject({ step: 0, moves: '', solved: false });
    expect(join('Flo').slabs()).toBe(3);
  });
  it('teaches everyone the Thorn Sword once it is finished, also where that happened before it did', () => {
    const ada = join('Ada'), ben = join('Ben'), learned = (who: typeof ada) => who.heard.flatMap(m => (m.t === 'learned' ? [m.recipe] : [])), known = (who: typeof ada) => who.heard.flatMap(m => (m.t === 'welcome' ? m.adventure!.recipes : []));
    play(ada, 0); play(ben, 1);
    expect(learned(ada)).toEqual([]);
    play(ada, 2);
    expect([learned(ada), learned(ben)]).toEqual([['thorn_sword'], ['thorn_sword']]);
    ada.hangUp(); ben.hangUp(); db.run('DELETE FROM adventure_recipes'); start();
    expect(known(join('Cy'))).toEqual(['thorn_sword']);
  });
  it('keeps enemies and walls away from the stones and whoever stands in front of them', () => {
    join('Ada');
    const { land } = room['world'], middle = cairnsSpot(land.map)!, front = beside(middle, 0, 3), away = beside(middle, 0, 12);
    expect(gardenAt(gardensIn(land.things.values()), front)).toBe('in');
    expect(gardenAt(gardensIn(land.things.values()), away)).toBeNull();
    expect(planFor(land, [], 'floor', front.x, front.z)).toBeNull();
  });
  it('ignores moves that break the rules, and anything that isn’t a move', () => {
    const ada = join('Ada');
    for (const wrong of [null, 'x', [], [0, 1], [0, 2, 2], [0, 1, 1, 1], [1.5, 1, 2], [-1, 1, 2], [0, 1, '2'], [0, 1, 7]]) ada.ask({ step: 0, at: 0, move: wrong });
    ada.ask({ step: 1, at: 0, move: [0, 1, 2] });
    ada.ask({ step: 0, move: [0, 1, 2] });
    ada.ask({ step: 0, at: 0, undo: true });
    expect(ada.seen()).toMatchObject({ step: 0, moves: '', solved: false });
  });
});

describe('touching a locked cairn', () => {
  it('lifts the stone you see there, and gives the bottom one the edge', async () => {
    const { heights, touched } = await import('../src/client/view/features/cairns');
    const pile = [4, 3, 2, 1], ys = heights(pile);
    // The edge between two stones looks this high: the upper stone's front foot.
    const edge = (i: number) => ys[i]! + 0.14 - [0, 0.32, 0.42, 0.52, 0.63][pile[i]!]! * 0.901 * 0.8391;
    for (const i of [1, 2, 3]) {
      expect(touched(pile, edge(i) + 0.03)).toBe(i - 1);
      expect(touched(pile, edge(i) + 0.12)).toBe(i);
    }
    expect(touched(pile, -0.5)).toBe(0);
  });
});
