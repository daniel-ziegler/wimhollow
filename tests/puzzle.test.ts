// The fence puzzles beside the road, and the chest that the last one opens.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { Fencing } from '../src/client/fencing';
import { STEP_MS } from '../src/rules/config';
import { allFences, fenceText, GARDENS, isFence, isFinished, nextCorners, raids, reachOf, GLEN, toLand, type Garden } from '../src/rules/features/puzzle-board';
import { bramblesOn, toGrove } from '../src/rules/features/grove';
import { Land } from '../src/rules/land';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import { useWord } from '../src/rules/things';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import type { World } from '../src/rules/world';
import { WildSave } from '../src/server/wild-save';

const fences = [...allFences(GLEN)], good = fences.filter(f => !raids(GLEN, f).length), bad = fences.find(f => raids(GLEN, f).length)!;
const [first, second, GARDEN] = GARDENS as [Garden, Garden, Garden];
const answer = ({ board }: Garden) => [...allFences(board)].find(f => !raids(board, f).length)!;

describe('the boards', () => {
  it('start easy, with one answer from the second garden on', () => {
    // A fence garden with a second answer can't be reasoned out, and one without any stops everyone.
    const answers = ({ board }: Garden) => [...allFences(board)].filter(f => !raids(board, f).length).length;
    expect(answers(first)).toBeGreaterThan(0);
    expect([second, GARDEN].map(answers)).toEqual([1, 1]);
  });
  it('refuses anything that is not a fence', () => {
    const [a] = nextCorners(GLEN, [GLEN.start]);
    for (const wrong of [null, 'x', [], [a], [GLEN.start, GLEN.start], [GLEN.start, a, GLEN.start], [GLEN.start, '1'], [GLEN.start, 99], Array(400).fill(GLEN.start)]) expect(isFence(GLEN, wrong)).toBe(false);
    expect(isFence(GLEN, good[0])).toBe(true);
    expect(isFinished(GLEN, good[0]!)).toBe(true);
  });
  it('lie on dry open ground', () => {
    const { scenery, tiles, size } = LANDS[WORLDS.prototype]();
    for (const garden of GARDENS) for (const p of garden.board.at) {
      const { x, z } = toLand(garden, p);
      expect(tiles[Math.floor(z) * size + Math.floor(x)], garden.id).toBe('grass');
      expect(Math.min(...scenery.map(s => Math.hypot(s.x - x, s.z - z) - s.radius)), garden.id).toBeGreaterThan(0.4);
    }
  });
});

describe('the way into the forest', () => {
  /** Whether people can walk from one spot to another past brambles, with these gardens solved. */
  function reaches(from: { x: number; z: number }, to: { x: number; z: number }, solved: string[]) {
    const land = new Land(LANDS[WORLDS.prototype]()), N = 0.1, key = (i: number, j: number) => i * 10000 + j;
    bramblesOn(land).forEach(({ x, z, gate }, id) => { if (!solved.includes(gate)) land.putThing({ id, kind: 'bramble', x, z, state: { gate, open: false } }); });
    const free = land.nearestFree(from.x, from.z), start = [Math.round(free.x / N), Math.round(free.z / N)] as const, seen = new Set([key(...start)]), todo = [start];
    for (let at = todo.pop(); at; at = todo.pop()) {
      if (Math.hypot(at[0] * N - to.x, at[1] * N - to.z) < 1) return true;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const next = [at[0] + dx, at[1] + dz] as const, x = next[0] * N, z = next[1] * N;
        if (x < 66 || x > 114 || z < 14 || z > 54 || seen.has(key(...next)) || !land.isFree(x, z)) continue;
        seen.add(key(...next)); todo.push(next);
      }
    }
    return false;
  }
  it('opens one garden at a time, and there is no other way in', () => {
    expect(reaches(first, second, [])).toBe(false);
    expect(reaches(first, GARDEN, [])).toBe(false);
    expect(reaches(first, second, ['first'])).toBe(true);
    expect(reaches(first, GARDEN, ['first'])).toBe(false);
    expect(reaches(second, GARDEN, ['first', 'pen'])).toBe(true);
  });
});

describe('playing them together', () => {
  let sqlite: DatabaseSync, now: number, room: Room;
  const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  const start = () => {
    const wild = new WildSave(db, WORLDS.prototype);
    room = new Room(LANDS[wild.land](), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, random: () => 0.5 });
  };
  /** Changes what is saved, as if it had happened earlier, and starts again. */
  const rewrite = (change: (kind: string, state: Record<string, unknown>) => Record<string, unknown> | null) => {
    for (const { id, kind, state } of db.run('SELECT id, kind, state FROM adventure_things')) {
      const next = change(String(kind), JSON.parse(String(state)) as Record<string, unknown>);
      if (next) db.run('UPDATE adventure_things SET state = ? WHERE id = ?', JSON.stringify(next), id!); else db.run('DELETE FROM adventure_things WHERE id = ?', id!);
    }
    start();
  };
  const small = (state: Record<string, unknown>) => state.board === 'first' || state.board === 'pen';
  const skipSmallOnes = () => rewrite((_, state) => (small(state) ? { ...state, solved: true } : state));
  /** The chest that the last garden opens. The one in the Hollow has nothing to do with the gardens. */
  const isOurs = (kind: string, state: Record<string, unknown>) => kind === 'chest' && state.recipe === 'builders_wand';
  beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); skipSmallOnes(); });
  function join(name: string, walk = true, to = GARDEN) {
    const heard: ServerMessage[] = [], line = room.connect({ /* Not the extra sticks and stones that come while two people play. */ send: text => { const m = JSON.parse(text) as ServerMessage; if (m.t !== 'thing' || m.thing.kind !== 'pickup') heard.push(m); }, close: () => {} });
    const say = (message: ClientMessage) => line.message(JSON.stringify(message));
    say({ t: 'hello', name });
    const last = <T extends ServerMessage['t']>(t: T) => heard.findLast(m => m.t === t) as Extract<ServerMessage, { t: T }> | undefined;
    const me = last('welcome')!.players.at(-1)!, far = Math.hypot(to.x - me.x, to.z - me.z);
    // Put beside the garden, because trees and brambles stand on the straight way there.
    if (walk && far > 6) { const at = last('welcome')!.you; Object.assign((room as unknown as { world: World }).world.players.get(at)!, { x: to.x - reachOf(to) - 1, z: to.z }); now += STEP_MS; room.step(); }
    return { heard, say, last, draw: (fence: number[], done = true, garden = to.id) => say({ t: 'ask', feature: 'puzzle', ask: { garden, fence, done } }), hangUp: () => line.closed() };
  }
  const garden = (guest: ReturnType<typeof join>) => guest.last('welcome')!.adventure!.things.find(t => t.kind === 'garden' && t.state.board === 'glen')!;

  it('shows everyone the fence as it is drawn, and saves it when the hand lets go', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.draw(good[0]!.slice(0, 2), false);
    expect(ben.last('news')).toEqual({ t: 'news', feature: 'puzzle', news: { garden: 'glen', drawing: good[0]!.slice(0, 2), by: ada.last('welcome')!.you } });
    expect(ben.last('thing')).toBeUndefined();
    ben.draw(bad.slice(0, 3)); // Ada's hand is on it
    expect(ada.last('thing')).toBeUndefined();
    ada.draw(good[0]!.slice(0, 3));
    expect(ben.last('thing')!.thing.state).toMatchObject({ board: 'glen', fence: fenceText(good[0]!.slice(0, 3)), solved: false });
    ada.hangUp(); ben.hangUp(); start();
    expect(garden(join('Cy')).state.fence).toBe(fenceText(good[0]!.slice(0, 3)));
  });
  it('starts over and gives a hint in one step, and takes an acorn only for a hint', () => {
    const ada = join('Ada'), ben = join('Ben'), state = () => ada.last('thing')!.thing.state, hint = (who: typeof ada, clues: unknown) => who.say({ t: 'ask', feature: 'crow', ask: { garden: 'glen', clues, again: true } });
    const acorns = (who: typeof ada) => who.last('bag')?.bag.golden_acorn ?? 0;
    ada.draw(bad.slice(0, 3)); hint(ada, state().clues);
    const first = state().clues;
    expect(state().fence).toBe(String(GLEN.start)); expect(first).toBeTruthy();
    // The second costs one, and without it nothing is wiped.
    ada.draw(bad.slice(0, 3)); hint(ada, first);
    expect(state()).toMatchObject({ fence: fenceText(bad.slice(0, 3)), clues: first });
    for (let i = 0; i < 3; i++) ada.say({ t: 'ask', feature: 'testing', ask: { give: 'golden_acorn' } });
    const had = acorns(ada);
    hint(ada, first); hint(ada, first); hint(ben, first); // pressed twice, and a friend at the same time
    expect(had - acorns(ada)).toBe(1); expect(state().fence).toBe(String(GLEN.start));
    expect(String(state().clues).split(',')).toHaveLength(2);
  });
  it('lets the mice through a wrong fence, pulls it back by one stretch for everyone, and keeps the chest shut', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.draw(bad);
    for (const { heard, last } of [ada, ben]) {
      expect(heard.slice(-2).map(m => m.t)).toEqual(['news', 'thing']); // the mice first, so that the fence stays until they have eaten
      expect(last('thing')!.thing.state).toMatchObject({ board: 'glen', fence: fenceText(bad.slice(0, -1)), solved: false });
    }
    expect(ben.last('news')!.news).toEqual({ garden: 'glen', raid: bad });
    const chest = ada.last('welcome')!.adventure!.things.find(t => isOurs(t.kind, t.state))!;
    expect(useWord(chest)).toBeNull();
    ada.say({ t: 'use', id: chest.id });
    expect(ben.last('learned')).toBeUndefined();
    ada.draw(bad); // the same again still shows why
    expect(ben.heard.filter(m => m.t === 'news' && JSON.stringify(m.news).includes('raid')).length).toBe(2);
  });
  it('goes on when a friend draws the fence while the hand still shows how', () => {
    for (const garden of GARDENS) {
      const fencing = new Fencing(garden), fence = [...allFences(garden.board)].find(f => f.length > 3)!; fencing.open = true;
      const shows = () => { fencing.show(1000, fence[1]); fencing.show(3500, fence[1]); expect(fencing.shown!.share).toBeGreaterThan(0); expect(fencing.flag).not.toBeNull(); };
      shows(); fencing.watch(fence.slice(0, 4), 2); expect(fencing.flag).not.toBeNull();
      fencing.forget(); shows(); fencing.sync({ fence: fenceText(fence.slice(0, 4)) }); expect(fencing.flag).not.toBeNull();
    }
  });
  it('opens the chest and teaches everyone the recipe once, for good', () => {
    const ada = join('Ada'), ben = join('Ben');
    ben.draw(good[0]!);
    expect(ada.heard.filter(m => m.t === 'thing').map(m => m.thing.state)).toMatchObject([{ board: 'glen', fence: fenceText(good[0]!), solved: true }, { open: true, lock: '', recipe: 'builders_wand' }]);
    expect(ada.heard.filter(m => m.t === 'learned')).toEqual([{ t: 'learned', recipe: 'workbench' }, { t: 'learned', recipe: 'storage_chest' }, { t: 'learned', recipe: 'builders_wand' }]);
    // Only so does everyone's screen know who solved it: whoever didn't gets no big card over their game.
    const said = ada.heard.findIndex(m => m.t === 'news' && 'solved' in (m.news as object));
    expect(ada.heard[said]).toEqual({ t: 'news', feature: 'bag', news: { solved: ben.last('welcome')!.you } });
    expect(said).toBeLessThan(ada.heard.findIndex(m => m.t === 'learned'));
    ada.draw(bad); ada.draw(good[0]!);
    expect(ada.heard.filter(m => m.t === 'thing' || m.t === 'learned').length).toBe(5);
    ada.hangUp(); ben.hangUp(); start();
    const { things, recipes } = join('Cy').last('welcome')!.adventure!;
    expect(recipes).toEqual(['builders_wand', 'storage_chest', 'workbench']);
    expect(things.filter(t => t.kind === 'garden' || isOurs(t.kind, t.state)).map(t => t.state.solved ?? t.state.open)).toEqual([true, true, true, true]);
  });
  it('ignores people far away, and frees the fence when its hand leaves', () => {
    const cy = join('Cy', false), ada = join('Ada');
    cy.draw(good[0]!);
    expect(ada.last('thing')).toBeUndefined();
    const ben = join('Ben');
    ada.draw(good[0]!.slice(0, 2), false); ada.hangUp();
    expect(ben.last('news')!.news).toEqual({ garden: 'glen', drawing: [GLEN.start], by: 0 });
    ben.draw(good[0]!.slice(0, 2));
    expect(ben.last('thing')!.thing.state.fence).toBe(fenceText(good[0]!.slice(0, 2)));
  });
  it('takes the gardens in order, and only the last one opens the chest', () => {
    rewrite((_, state) => (small(state) ? { ...state, solved: false } : state));
    const ada = join('Ada', true, first), ben = join('Ben', true, second), cy = join('Cy');
    ben.draw(answer(second)); cy.draw(good[0]!);
    expect(ada.last('thing')).toBeUndefined();
    ada.draw(answer(first)); ben.draw(answer(second));
    expect(cy.heard.flatMap(m => (m.t === 'thing' ? [[m.thing.state.board, m.thing.state.solved]] : []))).toEqual([['first', true], ['pen', true]]);
    expect(cy.last('learned')).toBeUndefined();
    cy.draw(good[0]!);
    expect(ada.last('learned')).toEqual({ t: 'learned', recipe: 'builders_wand' });
  });
  it('draws the brambles back ahead of the flag, and leaves them open after a restart', () => {
    rewrite((kind, state) => (small(state) ? { ...state, solved: false } : kind === 'bramble' ? { ...state, open: false } : state));
    const ada = join('Ada', true, first), closed = (guest: ReturnType<typeof join>, gate: string) => guest.last('welcome')!.adventure!.things.filter(t => t.kind === 'bramble' && t.state.gate === gate && !t.state.open).length;
    const count = closed(ada, 'first'), opened = () => ada.heard.filter(m => m.t === 'thing' && m.thing.kind === 'bramble').length;
    expect(count).toBeGreaterThan(3);
    ada.draw(answer(first));
    now += 500; room.step();
    expect(opened()).toBe(0);
    for (let i = 0; i < 200; i++) { now += STEP_MS; room.step(); }
    expect(opened()).toBe(count);
    ada.hangUp(); start();
    expect([closed(join('Ben', false), 'first'), closed(join('Cy', false), 'pen') > 0]).toEqual([0, true]);
  });
  it('puts someone who last stood behind the brambles in front of them', () => {
    rewrite((kind, state) => (small(state) ? { ...state, solved: false } : kind === 'bramble' ? { ...state, open: false } : state));
    join('Ada', false).hangUp();
    db.run('UPDATE players SET x = ?, z = ? WHERE name = ?', GARDEN.x, GARDEN.z, 'Ada');
    start();
    const ada = join('Ada', false), { players } = join('Ben', false).last('welcome')!, me = players.find(p => p.id === ada.last('welcome')!.you)!;
    expect(toGrove(LANDS[WORLDS.prototype](), me)).toBeGreaterThan(0.2);
    expect(Math.hypot(me.x - first.x, me.z - first.z)).toBeLessThan(5);
  });
  it('moves gardens that were saved somewhere else, with their fences, the chest and the seeds', () => {
    const chestAt = (g: { x: number; z: number }) => { const [x, y] = GLEN.at[GLEN.end]!; return toLand({ ...GARDEN, x: g.x, z: g.z }, [x + 62, y]); };
    const old = { x: 73, z: 49.5 }, half = fenceText(good[0]!.slice(0, 4));
    for (const [state, open] of [[{ fence: half, solved: false }, false], [{ fence: fenceText(good[0]!), solved: true }, true]] as const) {
      rewrite((kind, was) => (was.board === 'glen' ? { ...was, ...state } : isOurs(kind, was) ? { ...was, open, lock: open ? '' : 'garden' } : was));
      const seeds = db.run("SELECT id FROM adventure_things WHERE kind = 'pickup' AND state LIKE '%gem_seed%'").length, chest = chestAt(old);
      db.run("UPDATE adventure_things SET x = ?, z = ? WHERE state LIKE '%glen%'", old.x, old.z);
      db.run("UPDATE adventure_things SET x = ?, z = ? WHERE kind = 'chest' AND state LIKE '%builders_wand%'", chest.x, chest.z);
      db.run("UPDATE adventure_things SET x = 60, z = 70 WHERE state LIKE '%gem_seed%'");
      start(); start();
      const things = join('Ada').last('welcome')!.adventure!.things, of = (kind: string) => things.filter(t => t.kind === kind), now = chestAt(GARDEN);
      expect(of('garden').length).toBe(3);
      expect(of('garden').find(t => t.state.board === 'glen')).toMatchObject({ x: GARDEN.x, z: GARDEN.z, state });
      const chests = of('chest').filter(t => isOurs(t.kind, t.state));
      expect(chests).toMatchObject([{ state: { open } }]);
      expect(Math.hypot(chests[0]!.x - now.x, chests[0]!.z - now.z)).toBeLessThan(0.01);
      const lying = of('pickup').filter(t => t.state.item === 'gem_seed');
      expect(lying.length).toBe(seeds);
      const map = LANDS[WORLDS.prototype](); for (const s of lying) expect(toGrove(map, s)).toBeLessThan(-0.5);
    }
  });
});
