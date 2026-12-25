// The fence puzzle beside the road, and the chest it opens.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { allFences, fenceText, GARDEN, isFence, isFinished, nextCorners, raids, THICKET, toBoard, toLand } from '../src/rules/features/puzzle-board';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import { useWord } from '../src/rules/things';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

const fences = [...allFences(THICKET)], good = fences.filter(f => !raids(THICKET, f).length), bad = fences.find(f => raids(THICKET, f).length)!;

describe('the board', () => {
  it('has exactly one answer, and neither the shortest way nor the garden’s edge is it', () => {
    expect(fences.length).toBe(655);
    expect(good.length).toBe(1);
    expect(good[0]!.length).toBeGreaterThan(Math.min(...fences.map(f => f.length)) + 3);
    const edge = new Set(THICKET.lines.filter(l => l.sides.includes(-1)).flatMap(l => [l.a, l.b]));
    expect(good[0]!.every(c => edge.has(c))).toBe(false);
  });
  it('is a whole garden: every bed is closed, and every furrow has its beds beside it', () => {
    expect(THICKET.at.length - THICKET.lines.length + THICKET.beds.length).toBe(1);
    THICKET.beds.forEach(({ loop }, bed) => loop.forEach((c, i) => {
      const next = loop[(i + 1) % loop.length]!, line = THICKET.lines.find(l => (l.a === c && l.b === next) || (l.b === c && l.a === next));
      expect(line?.sides).toContain(bed);
    }));
  });
  it('refuses anything that is not a fence', () => {
    const [a] = nextCorners(THICKET, [THICKET.start]);
    for (const wrong of [null, 'x', [], [a], [THICKET.start, THICKET.start], [THICKET.start, a, THICKET.start], [THICKET.start, '1'], [THICKET.start, 99], Array(400).fill(THICKET.start)]) expect(isFence(THICKET, wrong)).toBe(false);
    expect(isFence(THICKET, good[0])).toBe(true);
    expect(isFinished(THICKET, good[0]!)).toBe(true);
  });
  it('lies on dry open ground beside the road', () => {
    const { wild, scenery, tiles, size } = LANDS['forest-1']();
    for (const p of THICKET.at) {
      const { x, z } = toLand(p), [bx, by] = toBoard(x, z);
      expect(Math.hypot(bx - p[0], by - p[1])).toBeLessThan(0.1);
      expect(tiles[Math.floor(z) * size + Math.floor(x)]).toBe('grass');
      expect(Math.min(...scenery.map(s => Math.hypot(s.x - x, s.z - z) - s.radius))).toBeGreaterThan(0.4);
    }
    expect(wild!.path(GARDEN.x, GARDEN.z)).toBeLessThan(6);
  });
});

describe('playing it together', () => {
  let sqlite: DatabaseSync, now: number, room: Room;
  const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  const start = () => {
    const wild = new WildSave(db, WORLDS.prototype);
    room = new Room(LANDS[wild.land](), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, random: () => 0.5 });
  };
  beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); });
  function join(name: string, walk = true) {
    const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
    const say = (message: ClientMessage) => line.message(JSON.stringify(message));
    say({ t: 'hello', name });
    const last = <T extends ServerMessage['t']>(t: T) => heard.findLast(m => m.t === t) as Extract<ServerMessage, { t: T }> | undefined;
    const me = last('welcome')!.players.at(-1)!, far = Math.hypot(GARDEN.x - me.x, GARDEN.z - me.z);
    if (walk && far > 6) for (let seq = 1; seq <= 55; seq++) { say({ t: 'walk', seq, moves: [{ dx: (GARDEN.x - me.x) / far, dz: (GARDEN.z - me.z) / far }] }); now += STEP_MS; room.step(); }
    return { heard, say, last, draw: (fence: number[], done = true) => say({ t: 'ask', feature: 'puzzle', ask: { fence, done } }), hangUp: () => line.closed() };
  }
  const garden = (guest: ReturnType<typeof join>) => guest.last('welcome')!.adventure!.things.find(t => t.kind === 'garden')!;

  it('shows everyone the fence as it is drawn, and saves it when the hand lets go', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.draw(good[0]!.slice(0, 2), false);
    expect(ben.last('news')).toEqual({ t: 'news', feature: 'puzzle', news: { drawing: good[0]!.slice(0, 2), by: ada.last('welcome')!.you } });
    expect(ben.last('thing')).toBeUndefined();
    ben.draw(bad.slice(0, 3)); // Ada's hand is on it
    expect(ada.last('thing')).toBeUndefined();
    ada.draw(good[0]!.slice(0, 3));
    expect(ben.last('thing')!.thing.state).toEqual({ fence: fenceText(good[0]!.slice(0, 3)), solved: false });
    ada.hangUp(); ben.hangUp(); start();
    expect(garden(join('Cy')).state.fence).toBe(fenceText(good[0]!.slice(0, 3)));
  });
  it('lets the mice through a wrong fence, and keeps the chest shut', () => {
    const ada = join('Ada'), ben = join('Ben');
    ada.draw(bad);
    expect(ben.last('news')!.news).toEqual({ raid: bad });
    const chest = ada.last('welcome')!.adventure!.things.find(t => t.kind === 'chest')!;
    expect(useWord(chest)).toBeNull();
    ada.say({ t: 'use', id: chest.id });
    expect(ben.last('learned')).toBeUndefined();
    ada.draw(bad); // the same again still shows why
    expect(ben.heard.filter(m => m.t === 'news' && JSON.stringify(m.news).includes('raid')).length).toBe(2);
  });
  it('opens the chest and teaches everyone the recipe once, for good', () => {
    const ada = join('Ada'), ben = join('Ben');
    ben.draw(good[0]!);
    expect(ada.heard.filter(m => m.t === 'thing').map(m => m.thing.state)).toEqual([{ fence: fenceText(good[0]!), solved: true }, { open: true, lock: '', recipe: 'builders_wand' }]);
    expect(ada.heard.filter(m => m.t === 'learned')).toEqual([{ t: 'learned', recipe: 'builders_wand' }]);
    ada.draw(bad); ada.draw(good[0]!);
    expect(ada.heard.filter(m => m.t === 'thing' || m.t === 'learned').length).toBe(3);
    ada.hangUp(); ben.hangUp(); start();
    const { things, recipes } = join('Cy').last('welcome')!.adventure!;
    expect(recipes).toEqual(['builders_wand']);
    expect(things.filter(t => t.kind === 'garden' || t.kind === 'chest').map(t => t.state.solved ?? t.state.open)).toEqual([true, true]);
  });
  it('ignores people far away, and frees the fence when its hand leaves', () => {
    const cy = join('Cy', false), ada = join('Ada');
    cy.draw(good[0]!);
    expect(ada.last('thing')).toBeUndefined();
    const ben = join('Ben');
    ada.draw(good[0]!.slice(0, 2), false); ada.hangUp();
    expect(ben.last('news')!.news).toEqual({ drawing: [THICKET.start], by: 0 });
    ben.draw(good[0]!.slice(0, 2));
    expect(ben.last('thing')!.thing.state.fence).toBe(fenceText(good[0]!.slice(0, 2)));
  });
});
