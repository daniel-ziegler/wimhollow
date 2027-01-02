// The cairn puzzle in the Hollow.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { after, allowed, fresh, isWon, lastGood, move, movesFrom, movesText, readMoves, solve, STEPS, type Move, type Step } from '../src/rules/features/cairn-stones';
import { FOOD, hintFor, hintsAt } from '../src/rules/features/crow';
import { CAIRN_PLACE_IDS, stepsAt } from '../src/rules/features/puzzle-places';
import { beside, CAIRNS, cairnsSpot, fromMiddle, slabAcross } from '../src/rules/features/cairns';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

const ways = STEPS.map(step => solve(step, fresh(step))!);

describe('the stones', () => {
  it('has every stone once in each step, and can be won', () => {
    for (const { marks, sizes, spots } of STEPS) expect(spots.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: marks * sizes }, (_, i) => Math.floor(i / sizes) * 10 + (i % sizes) + 1));
    ways.forEach((way, i) => expect(isWon(way.reduce((s, by) => move(STEPS[i]!, s, by), fresh(STEPS[i]!)))).toBe(true));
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

/** Any moves, until the stones can't be won any more. null: that didn't happen. */
function lose(step: Step, seed: number): Move[] | null {
  const moves: Move[] = [];
  for (let n = 0, stones = fresh(step); n < 60; n++) {
    const all = movesFrom(stones);
    if (!all.length) return null;
    const by = all[(seed = (seed * 48271) % 2147483647) % all.length]!;
    moves.push(by); stones = move(step, stones, by);
    if (isWon(stones)) return null;
    if (!solve(step, stones)) return moves;
  }
  return null;
}
describe('the crow’s hints', () => {
  const all = CAIRN_PLACE_IDS.flatMap(place => stepsAt(place).filter((_, i) => hintsAt(place, i)));
  it('lead from the start to the end without a refusal, in every puzzle', () => {
    for (const step of all) {
      const moves: Move[] = [];
      for (let left = solve(step, fresh(step))!.length; left > 0; left--) {
        const good = lastGood(step, moves)!;
        expect([good.kept, good.way.length, allowed(after(step, moves), good.way[0]!)]).toEqual([moves.length, left, true]);
        moves.push(good.way[0]!);
      }
      expect(isWon(after(step, moves))).toBe(true);
    }
  });
  it('go back exactly to before the move that lost the stones, however much came after it', () => {
    let lost = 0;
    for (const step of all) for (let seed = 1; seed <= 4; seed++) {
      const moves = lose(step, seed);
      if (!moves) continue;
      lost++;
      const more = [...moves];
      for (let n = 0; n < 5; n++) { const next = movesFrom(after(step, more))[0]; if (next) more.push(next); }
      expect(lastGood(step, more)!.kept).toBe(moves.length - 1);
    }
    expect(lost).toBeGreaterThan(8);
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
    return { heard, seen, slabs, say, ask: (ask: Record<string, unknown>) => say({ t: 'ask', feature: 'cairns', ask }), testing: (ask: Record<string, unknown>) => say({ t: 'ask', feature: 'testing', ask }), hangUp: () => line.closed() };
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
  it('teaches everyone the Wooden Sword once it is finished, also where that happened before it did', () => {
    const ada = join('Ada'), ben = join('Ben'), learned = (who: typeof ada) => who.heard.flatMap(m => (m.t === 'learned' ? [m.recipe] : [])), known = (who: typeof ada) => who.heard.flatMap(m => (m.t === 'welcome' ? m.adventure!.recipes : []));
    play(ada, 0); play(ben, 1);
    expect(learned(ada)).toEqual([]);
    play(ada, 2);
    expect([learned(ada), learned(ben)]).toEqual([['thorn_sword'], ['thorn_sword']]);
    ada.hangUp(); ben.hangUp(); db.run('DELETE FROM adventure_recipes'); start();
    expect(known(join('Cy'))).toEqual(['thorn_sword']);
  });
  it('takes lost stones back for a hint, for nothing, and takes an acorn only for a move it hasn’t shown', () => {
    const ada = join('Ada'), place = 'cairns6', step = stepsAt(place)[2]!, crow = (ask: Record<string, unknown>) => ada.say({ t: 'ask', feature: 'crow', ask: { place, ...ask } });
    // These can be lost, which the last ones of the first place can't.
    const thing = [...room['adventure']!.thingsOf('cairns')][0]!;
    room['adventure']!.change(thing, { place, step: 2, moves: '' });
    const acorns = () => room['adventure']!.bag([...room['world'].players.values()][0]!)[FOOD.cairns] ?? 0, give = (n: number) => room['adventure']!.give([...room['world'].players.values()][0]!, { [FOOD.cairns]: n });
    const lost = Array.from({ length: 50 }, (_, i) => lose(step, i + 1)).find(m => m !== null)!, { kept, way } = lastGood(step, lost)!, lay = (from: number) => lost.slice(from).forEach((by, i) => ada.ask({ place, step: 2, at: from + i, move: by }));
    give(2);
    // The free one is used up at the start.
    crow({ made: 0, way: solve(step, fresh(step)) });
    lay(0);
    const ask = () => crow({ made: lost.length, way, back: kept });
    ask();
    expect(ada.seen().moves).toBe(movesText(lost.slice(0, kept)));
    expect(hintFor(after(step, lost.slice(0, kept)), ada.seen().hint)).toEqual(way[0]);
    const left = acorns();
    expect(left).toBe(kept ? 1 : 2);
    lay(kept); ask();
    expect([ada.seen().moves, acorns()]).toEqual([movesText(lost.slice(0, kept)), left]);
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

