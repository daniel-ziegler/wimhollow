// The puzzles of the world `wide`: one on the first trail, three outside it, and the rest in rings around the start. And worlds that were saved before they lay so.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { cairnsIn } from '../src/rules/features/cairns';
import { GUIDE_NOTE, guideStep } from '../src/rules/features/guide-steps';
import { allFences, fenceText, GARDENS, holds, type Garden } from '../src/rules/features/puzzle-board';
import { CAIRN_PLACE_IDS, gardensOf, LESSON } from '../src/rules/features/puzzle-places';
import { inFrontOf, puzzleGround } from '../src/rules/features/views';
import { LANDS, WORLDS } from '../src/rules/lands';
import { tileAt } from '../src/rules/map';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

const map = LANDS[WORLDS.wide](), gardens = gardensOf(map, true), byId = (id: string) => gardens.find(g => g.id === id)!;
const answer = ({ board }: Garden) => [...allFences(board)].find(f => holds(board, f))!;
function world() {
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  let now = 1e12;
  const open = () => new Room(map, new Save(db), () => now, new WildSave(db, WORLDS.wide), { save: new AdventureSave(db), testing: true, gear: true, random: () => 0.5 });
  let room = open();
  return {
    get adventure() { return room['adventure']!; }, get land() { return room['world'].land; }, again() { room = open(); },
    wait(ms: number) { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; room.step(); } },
    join() { const line = room.connect({ send: () => {}, close: () => {} }); line.message(JSON.stringify({ t: 'hello', name: 'Ada' })); return line; },
    draw(line: ReturnType<Room['connect']>, garden: Garden) {
      room['world'].moveTo([...room['world'].players.values()][0]!, garden.x + 3, garden.z + 3);
      line.message(JSON.stringify({ t: 'ask', feature: 'puzzle', ask: { garden: garden.id, fence: answer(garden), done: true } }));
    },
  };
}
const solved = (w: ReturnType<typeof world>) => w.adventure.thingsOf('garden').filter(t => t.state.solved === true).map(t => t.state.board).sort();

it('has one answer for every garden but the first two, on dry open ground', () => {
  const { land } = world();
  for (const { id, board, x, z, wide } of gardens) {
    if (x < 0) continue; // On the mountain, which has no tiles of its own.
    const answers = [...allFences(board)].filter(f => holds(board, f)).length;
    if (id === LESSON || id === 'first') expect(answers, id).toBeGreaterThan(1); else expect(answers, id).toBe(1);
    for (let turn = 0; turn < 24; turn++) for (const out of [0.2, 0.42]) {
      const at = { x: x + Math.cos(turn / 24 * Math.PI * 2) * wide * out, z: z + Math.sin(turn / 24 * Math.PI * 2) * wide * out };
      expect(tileAt(map, at.x, at.z), id).toBe('grass');
      expect(land.isFree(at.x, at.z, 0.1), id).toBe(true);
    }
  }
}, 60_000);

it('has nothing tall in front of any puzzle, also after a restart', () => {
  const w = world(), felled = new Set(w.land.felled);
  expect(felled.size).toBeGreaterThan(0);
  w.again();
  expect(w.land.felled).toEqual(felled);
  for (const puzzle of puzzleGround(w.adventure)) if (puzzle.middle.x > 0) expect(inFrontOf(w.adventure, puzzle), `at ${puzzle.middle.x}, ${puzzle.middle.z}`).toEqual([]);
  // Trees are part of the hedge around the start. Without them people could walk out before the first puzzle.
  const step = 0.25, seen = new Set<string>(), next: [number, number][] = [[59 / step, 71 / step]], start = byId(LESSON);
  let farthest = 0;
  while (next.length && farthest < 60) {
    const [i, j] = next.pop()!, key = `${i},${j}`, x = i * step, z = j * step;
    if (seen.has(key) || !w.land.isFree(x, z, 0.28)) continue;
    seen.add(key); farthest = Math.max(farthest, Math.hypot(x - start.x, z - start.z));
    next.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  expect(seen.size).toBeGreaterThan(1000);
  expect(farthest).toBeLessThan(40);
}, 60_000);

it('opens the first trail with one puzzle, once Wim is awake, and then the three outside one after the other', () => {
  const w = world(), line = w.join(), lesson = byId(LESSON), [first, pen, glen] = GARDENS.map(g => byId(g.id)) as [Garden, Garden, Garden];
  w.draw(line, lesson);
  expect(solved(w)).toEqual([]);
  w.adventure.change(w.adventure.thingsOf('wim_lantern')[0]!, { lit: true });
  w.wait(6000);
  expect(guideStep(w.adventure)).toBe('puzzle');
  expect(w.adventure.thingsOf('bramble').every(t => !t.state.open)).toBe(true);
  w.draw(line, lesson);
  w.wait(12_000);
  expect(w.adventure.thingsOf('bramble').every(t => t.state.open === true)).toBe(true);
  expect([guideStep(w.adventure), w.adventure.knows('thorn_sword'), w.adventure.thingsOf('gem_plant').length]).toEqual(['bench', true, 2]);
  w.draw(line, glen); w.draw(line, pen);
  expect(solved(w)).toEqual([LESSON]);
  for (const garden of [first, pen, glen]) w.draw(line, garden);
  expect(solved(w)).toEqual([LESSON, 'first', 'glen', 'pen'].sort());
  expect(w.adventure.knows('builders_wand')).toBe(true);
}, 60_000);

it('keeps what people solved before the puzzles moved', () => {
  const w = world(), { adventure } = w, of = (id: string) => adventure.thingsOf('garden').find(t => t.state.board === id)!;
  // As it was: the old last garden and its open chest, more-2 where another one lies now, and the cairns that were closer.
  adventure.remember(GUIDE_NOTE, 'done');
  for (const id of ['glen', LESSON, 'even-1', 'more-2']) adventure.remove(of(id));
  const glen = byId('glen'), old = byId('more-2'), at = byId('even-1');
  adventure.add('garden', glen.x, glen.z, { board: 'grove', fence: '26 19', solved: true });
  adventure.add('garden', at.x, at.z, { board: old.id, fence: fenceText(answer(old)), solved: true });
  for (const chest of adventure.thingsOf('chest')) if (chest.state.recipe === 'builders_wand') adventure.change(chest, { open: true, lock: '' });
  const far = cairnsIn(adventure.thingsOf('cairns'), 'cairns5')!, place = { x: far.x, z: far.z };
  adventure.remove(cairnsIn(adventure.thingsOf('cairns'), 'cairns6')!); adventure.remove(far);
  adventure.add('cairns', 176, 196, { ...far.state, step: 2, solved: true });
  // Two that change places, and a solved garden whose new spot has a wall on it.
  const crow = cairnsIn(adventure.thingsOf('cairns'), 'cairns3')!, crowAt = { x: crow.x, z: crow.z }, blocked = byId('hogs-2');
  adventure.remove(crow); adventure.add('cairns', place.x, place.z, { ...crow.state, step: 3, solved: true });
  adventure.remove(of('hogs-2')); adventure.add('garden', 130, 428, { board: 'hogs-2', fence: fenceText(answer(blocked)), solved: true });
  const wall = adventure.add('wall', Math.round(blocked.x), Math.round(blocked.z) + 0.5, { turn: 1 });
  w.again();
  expect(w.adventure.thingsOf('garden').filter(t => t.state.board === 'hogs-2')).toEqual([]);
  w.adventure.remove(w.adventure.things.get(wall.id)!);
  w.again(); w.again();
  const things = w.adventure.thingsOf('garden'), now = (id: string) => things.filter(t => t.state.board === id);
  expect(things.length).toBe(gardens.length);
  expect(now('grove')).toEqual([]);
  expect(now('glen')).toMatchObject([{ state: { solved: true, fence: fenceText(answer(glen)) } }]);
  expect(now('more-2')).toMatchObject([{ x: old.x, z: old.z, state: { solved: true } }]);
  expect(now('even-1')).toMatchObject([{ x: at.x, z: at.z, state: { solved: false } }]);
  expect(w.adventure.thingsOf('chest').filter(c => c.state.recipe === 'builders_wand')).toMatchObject([{ state: { open: true } }]);
  expect(w.adventure.thingsOf('cairns').length).toBe(CAIRN_PLACE_IDS.length);
  expect(cairnsIn(w.adventure.thingsOf('cairns'), 'cairns5')).toMatchObject({ ...place, state: { solved: true, step: 2 } });
  expect(cairnsIn(w.adventure.thingsOf('cairns'), 'cairns3')).toMatchObject({ ...crowAt, state: { solved: true, step: 3 } });
  expect(now('hogs-2')).toMatchObject([{ x: blocked.x, z: blocked.z, state: { solved: true } }]);
  expect(cairnsIn(w.adventure.thingsOf('cairns'), 'cairns6')).toMatchObject({ x: 176, z: 196, state: { solved: false } });
  expect(guideStep(w.adventure)).toBe('done');
}, 60_000);
