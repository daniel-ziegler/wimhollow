// The fence puzzles beside the road, and the chest that the last one opens.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { allFences, fenceText, GARDENS, isFence, isFinished, nextCorners, pulledBack, raids, reachOf, readFence, GROVE, toBoard, toLand, type Garden } from '../src/rules/features/puzzle-board';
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

const fences = [...allFences(GROVE)], good = fences.filter(f => !raids(GROVE, f).length), bad = fences.find(f => raids(GROVE, f).length)!;
const [first, second, GARDEN] = GARDENS as [Garden, Garden, Garden];
const answer = ({ board }: Garden) => [...allFences(board)].find(f => !raids(board, f).length)!;

describe('the boards', () => {
  it('start easy, with one answer from the second garden on', () => {
    const count = ({ board }: Garden) => { const all = [...allFences(board)]; return [all.length, all.filter(f => !raids(board, f).length).length]; };
    expect([first, second, GARDEN].map(count)).toEqual([[9, 5], [220, 1], [32413, 1]]);
  });
  it('has exactly one answer, and neither the shortest way nor the garden’s edge is it', () => {
    expect(fences.length).toBe(32413);
    expect(good.length).toBe(1);
    expect(good[0]!.length).toBeGreaterThan(Math.min(...fences.map(f => f.length)) + 3);
    const edge = new Set(GROVE.lines.filter(l => l.sides.includes(-1)).flatMap(l => [l.a, l.b]));
    expect(good[0]!.every(c => edge.has(c))).toBe(false);
  });
  it('shows in the second garden that mice need no way to the last post', () => {
    const { board } = second, fence = answer(second), fenced = new Set(fence.slice(1).map((c, i) => board.lines.findIndex(l => (l.a === fence[i] && l.b === c) || (l.b === fence[i] && l.a === c))));
    const beside = new Set(board.lines.filter(l => l.a === board.end || l.b === board.end).flatMap(l => l.sides));
    for (const home of board.mice) {
      const reached = new Set([home]);
      for (const bed of reached) board.lines.forEach(({ sides: [p, q] }, i) => { const to = p === bed ? q : q === bed ? p : -1; if (to >= 0 && !fenced.has(i)) reached.add(to); });
      expect([...reached].some(bed => beside.has(bed))).toBe(false);
    }
  });
  it.each(GARDENS)('is a whole garden: every bed is closed, and every furrow has its beds beside it ($id)', ({ board }) => {
    expect(board.at.length - board.lines.length + board.beds.length).toBe(1);
    board.beds.forEach(({ loop }, bed) => loop.forEach((c, i) => {
      const next = loop[(i + 1) % loop.length]!, line = board.lines.find(l => (l.a === c && l.b === next) || (l.b === c && l.a === next));
      expect(line?.sides).toContain(bed);
    }));
  });
  it('refuses anything that is not a fence', () => {
    const [a] = nextCorners(GROVE, [GROVE.start]);
    for (const wrong of [null, 'x', [], [a], [GROVE.start, GROVE.start], [GROVE.start, a, GROVE.start], [GROVE.start, '1'], [GROVE.start, 99], Array(400).fill(GROVE.start)]) expect(isFence(GROVE, wrong)).toBe(false);
    expect(isFence(GROVE, good[0])).toBe(true);
    expect(isFinished(GROVE, good[0]!)).toBe(true);
  });
  it.each(GARDENS)('lies on dry open ground, clear of the others, and only the first beside the road ($id)', garden => {
    const { wild, scenery, tiles, size } = LANDS[WORLDS.prototype]();
    for (const p of garden.board.at) {
      const { x, z } = toLand(garden, p), [bx, by] = toBoard(garden, x, z);
      expect(Math.hypot(bx - p[0], by - p[1])).toBeLessThan(0.1);
      expect(tiles[Math.floor(z) * size + Math.floor(x)]).toBe('grass');
      expect(Math.min(...scenery.map(s => Math.hypot(s.x - x, s.z - z) - s.radius))).toBeGreaterThan(0.4);
    }
    // Out of sight of the start, even on a wide screen.
    const { spawn } = LANDS[WORLDS.prototype](), dx = garden.x - spawn.x, dz = garden.z - spawn.z, right = Math.abs(dx * 0.7431 - dz * 0.6691), up = Math.abs(dx * 0.6691 + dz * 0.7431);
    expect(right - garden.wide / 2 > 14.3 || up - garden.deep / 2 > 12.5).toBe(true);
    if (garden === first) expect(wild!.path(garden.x, garden.z)).toBeLessThan(6);
    else expect(wild!.path(garden.x, garden.z)).toBeGreaterThan(14);
    for (const other of GARDENS) if (other !== garden) expect(Math.hypot(other.x - garden.x, other.z - garden.z)).toBeGreaterThan(reachOf(other) + reachOf(garden) + 1);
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
  // The second one is drawn only once the way there is open.
  it('keeps the clearing off a wide screen for someone on the road', () => {
    const { wild } = LANDS[WORLDS.prototype](), { x: gx, z: gz, wide, deep } = GARDEN;
    for (let x = 60; x < 76; x += 0.5) for (let z = 36; z < 60; z += 0.5) {
      if (wild!.path(x, z) > 1) continue;
      const dx = gx - x, dz = gz - z;
      expect(Math.max(Math.abs(dx * 0.7431 - dz * 0.6691) - wide / 2 - 14.2, Math.abs(dx * 0.6691 + dz * 0.7431) - deep / 2 - 12.4)).toBeGreaterThan(0);
    }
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
  /** As it was saved when there was only one garden. */
  const oneGarden = (fence: number[], solved: boolean) => rewrite((kind, { board, ...state }) => (small({ board }) ? null : kind === 'garden' ? { fence: fenceText(fence), solved } : { ...state, ...(solved && isOurs(kind, state) && { open: true, lock: '' }) }));
  beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); skipSmallOnes(); });
  function join(name: string, walk = true, to = GARDEN) {
    const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
    const say = (message: ClientMessage) => line.message(JSON.stringify(message));
    say({ t: 'hello', name });
    const last = <T extends ServerMessage['t']>(t: T) => heard.findLast(m => m.t === t) as Extract<ServerMessage, { t: T }> | undefined;
    const me = last('welcome')!.players.at(-1)!, far = Math.hypot(to.x - me.x, to.z - me.z);
    // Put beside the garden, because trees and brambles stand on the straight way there.
    if (walk && far > 6) { const at = last('welcome')!.you; Object.assign((room as unknown as { world: World }).world.players.get(at)!, { x: to.x - reachOf(to) - 1, z: to.z }); now += STEP_MS; room.step(); }
    return { heard, say, last, draw: (fence: number[], done = true, garden = to.id) => say({ t: 'ask', feature: 'puzzle', ask: { garden, fence, done } }), hangUp: () => line.closed() };
  }
  const garden = (guest: ReturnType<typeof join>) => guest.last('welcome')!.adventure!.things.find(t => t.kind === 'garden' && t.state.board === 'grove')!;

  it('shows everyone the fence as it is drawn, and saves it when the hand lets go', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.draw(good[0]!.slice(0, 2), false);
    expect(ben.last('news')).toEqual({ t: 'news', feature: 'puzzle', news: { garden: 'grove', drawing: good[0]!.slice(0, 2), by: ada.last('welcome')!.you } });
    expect(ben.last('thing')).toBeUndefined();
    ben.draw(bad.slice(0, 3)); // Ada's hand is on it
    expect(ada.last('thing')).toBeUndefined();
    ada.draw(good[0]!.slice(0, 3));
    expect(ben.last('thing')!.thing.state).toEqual({ board: 'grove', fence: fenceText(good[0]!.slice(0, 3)), solved: false });
    ada.hangUp(); ben.hangUp(); start();
    expect(garden(join('Cy')).state.fence).toBe(fenceText(good[0]!.slice(0, 3)));
  });
  it('lets the mice through a wrong fence, pulls it back by one stretch for everyone, and keeps the chest shut', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.draw(bad);
    for (const { heard, last } of [ada, ben]) {
      expect(heard.slice(-2).map(m => m.t)).toEqual(['news', 'thing']); // the mice first, so that the fence stays until they have eaten
      expect(last('thing')!.thing.state).toEqual({ board: 'grove', fence: fenceText(bad.slice(0, -1)), solved: false });
    }
    expect(ben.last('news')!.news).toEqual({ garden: 'grove', raid: bad });
    const chest = ada.last('welcome')!.adventure!.things.find(t => isOurs(t.kind, t.state))!;
    expect(useWord(chest)).toBeNull();
    ada.say({ t: 'use', id: chest.id });
    expect(ben.last('learned')).toBeUndefined();
    ada.draw(bad); // the same again still shows why
    expect(ben.heard.filter(m => m.t === 'news' && JSON.stringify(m.news).includes('raid')).length).toBe(2);
  });
  it('opens the chest and teaches everyone the wand and the sword once, for good', () => {
    const ada = join('Ada'), ben = join('Ben');
    ben.draw(good[0]!);
    expect(ada.heard.filter(m => m.t === 'thing').map(m => m.thing.state)).toEqual([{ board: 'grove', fence: fenceText(good[0]!), solved: true }, { open: true, lock: '', recipe: 'builders_wand' }]);
    expect(ada.heard.filter(m => m.t === 'learned')).toEqual([{ t: 'learned', recipe: 'builders_wand' }, { t: 'learned', recipe: 'thorn_sword' }]);
    ada.draw(bad); ada.draw(good[0]!);
    expect(ada.heard.filter(m => m.t === 'thing' || m.t === 'learned').length).toBe(4);
    ada.hangUp(); ben.hangUp(); start();
    const { things, recipes } = join('Cy').last('welcome')!.adventure!;
    expect(recipes).toEqual(['builders_wand', 'thorn_sword']);
    expect(things.filter(t => t.kind === 'garden' || isOurs(t.kind, t.state)).map(t => t.state.solved ?? t.state.open)).toEqual([true, true, true, true]);
  });
  it('ignores people far away, and frees the fence when its hand leaves', () => {
    const cy = join('Cy', false), ada = join('Ada');
    cy.draw(good[0]!);
    expect(ada.last('thing')).toBeUndefined();
    const ben = join('Ben');
    ada.draw(good[0]!.slice(0, 2), false); ada.hangUp();
    expect(ben.last('news')!.news).toEqual({ garden: 'grove', drawing: [GROVE.start], by: 0 });
    ben.draw(good[0]!.slice(0, 2));
    expect(ben.last('thing')!.thing.state.fence).toBe(fenceText(good[0]!.slice(0, 2)));
  });
  it('starts over for everyone from the test tools, and can be solved again', () => {
    const ada = join('Ada');
    ada.draw(good[0]!);
    const [stands] = (room as unknown as { world: World }).world.players.values();
    Object.assign(stands!, { x: GARDEN.x - 4.4, z: GARDEN.z });
    ada.say({ t: 'ask', feature: 'testing', ask: { gardens: true } });
    const { things, recipes } = join('Ben', false).last('welcome')!.adventure!;
    expect(things.filter(t => t.kind === 'garden').map(t => [t.state.solved, String(t.state.fence).split(' ').length])).toEqual([[false, 1], [false, 1], [false, 1]]);
    expect(things.find(t => t.kind === 'chest' && t.state.recipe === 'builders_wand')!.state).toMatchObject({ open: false, lock: 'garden' });
    expect(things.some(t => t.kind === 'bramble' && t.state.open)).toBe(false);
    expect(recipes).toContain('builders_wand');
    // Ada stood in the clearing, which is closed now.
    expect(Math.hypot(stands!.x - first.x, stands!.z - first.z)).toBeLessThan(5);
    const cy = join('Cy', true, first);
    cy.draw([...allFences(first.board)].find(f => !raids(first.board, f).length)!, true, 'first');
    expect(cy.last('thing')!.thing.state).toMatchObject({ board: 'first', solved: true });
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
    expect(ada.heard.flatMap(m => (m.t === 'learned' ? [m.recipe] : []))).toEqual(['builders_wand', 'thorn_sword']);
  });
  it('teaches the sword in a world where the last garden was solved before it did', () => {
    const known = () => join('Ada', false).last('welcome')!.adventure!.recipes;
    expect(known()).toEqual([]);
    db.run("INSERT INTO adventure_recipes (recipe) VALUES ('builders_wand')");
    rewrite((kind, state) => (kind === 'garden' ? { ...state, solved: true } : isOurs(kind, state) ? { ...state, open: true, lock: '' } : state));
    expect(known()).toEqual(['builders_wand', 'thorn_sword']);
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
    expect(toGrove(me)).toBeGreaterThan(0.2);
    expect(Math.hypot(me.x - first.x, me.z - first.z)).toBeLessThan(5);
  });
  it('moves gardens that were saved somewhere else, with their fences, the chest and the seeds', () => {
    const chestAt = (g: { x: number; z: number }) => { const [x, y] = GROVE.at[GROVE.end]!; return toLand({ ...GARDEN, x: g.x, z: g.z }, [x + 62, y]); };
    const old = { x: 73, z: 49.5 }, half = fenceText(good[0]!.slice(0, 4));
    for (const [state, open] of [[{ fence: half, solved: false }, false], [{ fence: fenceText(good[0]!), solved: true }, true]] as const) {
      rewrite((kind, was) => (was.board === 'grove' ? { ...was, ...state } : isOurs(kind, was) ? { ...was, open, lock: open ? '' : 'garden' } : was));
      const seeds = db.run("SELECT id FROM adventure_things WHERE kind = 'pickup' AND state LIKE '%gem_seed%'").length, chest = chestAt(old);
      db.run("UPDATE adventure_things SET x = ?, z = ? WHERE state LIKE '%grove%'", old.x, old.z);
      db.run("UPDATE adventure_things SET x = ?, z = ? WHERE kind = 'chest' AND state LIKE '%builders_wand%'", chest.x, chest.z);
      db.run("UPDATE adventure_things SET x = 60, z = 70 WHERE state LIKE '%gem_seed%'");
      start(); start();
      const things = join('Ada').last('welcome')!.adventure!.things, of = (kind: string) => things.filter(t => t.kind === kind), now = chestAt(GARDEN);
      expect(of('garden').length).toBe(3);
      expect(of('garden').find(t => t.state.board === 'grove')).toMatchObject({ x: GARDEN.x, z: GARDEN.z, state });
      const chests = of('chest').filter(t => isOurs(t.kind, t.state));
      expect(chests).toMatchObject([{ state: { open } }]);
      expect(Math.hypot(chests[0]!.x - now.x, chests[0]!.z - now.z)).toBeLessThan(0.01);
      const lying = of('pickup').filter(t => t.state.item === 'gem_seed');
      expect(lying.length).toBe(seeds);
      for (const s of lying) expect(toGrove(s)).toBeLessThan(-0.5);
    }
  });
  it('adds the gardens to a world saved when there was only one, which had another board', () => {
    for (const [id, x] of [[900, first.x + 1], [901, first.x + 9]] as const) new AdventureSave(db).thing({ id, kind: 'pickup', x, z: first.z, state: { item: 'branch', gone: false } });
    oneGarden(good[0]!, true);
    const state = join('Ada').last('welcome')!.adventure!.things;
    expect(state.filter(t => t.kind === 'garden').map(t => [t.state.board, Boolean(t.state.solved)]).sort()).toEqual([['first', false], ['grove', false], ['pen', false]]);
    expect(state.filter(t => isOurs(t.kind, t.state)).length).toBe(1);
    expect(state.filter(t => t.kind === 'pickup' && t.id >= 900).map(t => t.id)).toEqual([901]); // what lay inside is gone
    // A wrong fence that was left standing is shown pulled back.
    expect(readFence(GROVE, fenceText(bad))).toEqual(pulledBack(bad));
  });
  it('puts the new boards in place of the older ones, and locks the chest again', () => {
    rewrite((kind, state) => (kind === 'garden' ? { ...state, board: { first: 'first', pen: 'second', grove: 'thicket' }[String(state.board)], fence: '0.1', solved: true } : isOurs(kind, state) ? { ...state, open: true, lock: '' } : state));
    db.run("DELETE FROM adventure_notes WHERE key = 'puzzle:brambles'"); // planted elsewhere then
    start();
    const { things } = join('Ada', false).last('welcome')!.adventure!;
    expect(things.filter(t => t.kind === 'garden').map(t => [t.state.board, Boolean(t.state.solved), t.state.board === 'first' ? '' : t.state.fence]).sort()).toEqual([['first', true, ''], ['grove', false, fenceText([GROVE.start])], ['pen', false, fenceText([second.board.start])]]);
    expect(things.filter(t => isOurs(t.kind, t.state)).map(t => [Boolean(t.state.open), t.state.lock])).toEqual([[false, 'garden']]);
    const closed = (gate: string) => things.filter(t => t.kind === 'bramble' && t.state.gate === gate && !t.state.open).length;
    expect([closed('first'), closed('pen') > 0]).toEqual([0, true]);
  });
});
