// The record of how people go about the puzzles: complete enough to replay, and never in the way of the game.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, expect, it } from 'vitest';
import { summarize, type AttemptExport } from '../src/rules/attempts';
import { STEP_MS } from '../src/rules/config';
import { after, isWon, solve, STEPS, type Move } from '../src/rules/features/cairn-stones';
import { cairnsSpot } from '../src/rules/features/cairns';
import { allFences, FIRST, GARDENS, raids } from '../src/rules/features/puzzle-board';
import { RESET_WORD } from '../src/rules/features/testing';
import { LANDS } from '../src/rules/lands';
import { AdventureSave } from '../src/server/adventure-save';
import { AttemptSave, openAttempts } from '../src/server/attempt-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { startOver } from '../src/server/start-over';
import { WildSave } from '../src/server/wild-save';

const LAND = 'forest-7', map = LANDS[LAND](), garden = GARDENS[0]!, stones = cairnsSpot(map)!;
let sqlite: DatabaseSync, now: number, room: Room, full: boolean;
const db: Database = {
  run: (sql, ...values) => { if (full && /INTO puzzle_/.test(sql)) throw new Error('Full'); return sqlite.prepare(sql).all(...values) as Row[]; },
  together: work => { sqlite.exec('BEGIN'); try { work(); sqlite.exec('COMMIT'); } catch (error) { sqlite.exec('ROLLBACK'); throw error; } },
};
const open = (): Room => {
  const wild = new WildSave(db, LAND), save = new Save(db);
  return new Room(map, save, () => now, wild, { save: new AdventureSave(db), testing: true, random: () => 0.5, attempts: openAttempts(db), startOver: () => { startOver(db, now); const old = room; room = open(); old.end('Started over'); } });
};
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; full = false; room = open(); });

function join(name: string, at: { x: number; z: number }) {
  new Save(db).putPlayer(name.toLowerCase(), { name, look: 0, facing: 0, ...at }, now);
  const guest = { closed: 0, ask: (_feature: string, _ask: object) => {}, hangUp: () => {} };
  const line = room.connect({ send: () => {}, close: code => { guest.closed = code; } });
  line.message(JSON.stringify({ t: 'hello', name }));
  guest.ask = (feature, ask) => line.message(JSON.stringify({ t: 'ask', feature, ask }));
  guest.hangUp = () => line.closed();
  return guest;
}
const wait = (ms: number) => { for (let i = 0; i < ms / STEP_MS; i++) { now += STEP_MS; room.step(); } };
const all = (): AttemptExport => JSON.parse(JSON.stringify(room.attempts('prototype')));
const beside = { x: garden.x - 2, z: garden.z + 1.8 }, atStones = { x: stones.x, z: stones.z + 3 };
const whats = (attempt: AttemptExport['attempts'][number]) => attempt.events.map(([, , ...what]) => what);
const good = [...allFences(FIRST)].find(f => !raids(FIRST, f).length)!, bad = [...allFences(FIRST)].find(f => raids(FIRST, f).length)!;

it('keeps every corner of a fence, also those between two messages, and when', () => {
  const ada = join('Ada', beside);
  wait(3000);
  // Out along one furrow, back, and on along the bad fence, all since the last message.
  const s = FIRST.start, other = good[1] === bad[1] ? [0, 4, 5, 2].find(c => c !== bad[1] && c !== s)! : good[1]!;
  ada.ask('puzzle', { garden: 'first', fence: bad, done: true, from: [s], trail: [900, other, 700, -1, ...bad.slice(1).flatMap((c, i) => [500 - i * 100, c])] });
  wait(4000);
  ada.ask('puzzle', { garden: 'first', fence: good, done: true });
  const [one, ...rest] = all().attempts;
  expect(rest).toEqual([]);
  expect(one).toMatchObject({ puzzle: 'fence', board: 'first', start: [], ending: 'solved', summary: { people: ['Ada'], wrong: 1 } });
  expect(whats(one!).slice(0, 4 + bad.length - 1)).toEqual([['come', 'Ada'], ['move', other], ['again'], ...bad.slice(1).map(c => ['move', c]), ['wrong']]);
  expect(one!.events[2]![0] - one!.events[1]![0]).toBe(200);
  expect(one!.events[1]![0]).toBeGreaterThan(1900);
  // The moves that stand at the end are the fence that solved it.
  let stand: unknown[] = [...one!.start];
  for (const [what, more] of whats(one!) as [string, unknown][]) stand = what === 'move' ? [...stand, more] : what === 'undo' ? stand.slice(0, Number(more)) : what === 'again' ? [] : what === 'wrong' ? stand.slice(0, -1) : stand;
  expect(stand).toEqual(good.slice(1));
  expect(all().layouts[one!.layout]!.layout).toEqual(JSON.parse(JSON.stringify(FIRST)));
});

it('takes a trail that lies for what it is worth', () => {
  const ada = join('Ada', beside);
  for (const trail of [[1, 99], ['x', 1], [1], Array(400).fill(1), 'no', [0, -1e9]]) ada.ask('puzzle', { garden: 'first', fence: good.slice(0, 2), from: [FIRST.start], trail });
  expect(whats(all().attempts[0]!)).toEqual([['come', 'Ada'], ['move', good[1]]]);
});

it('keeps the moves of the cairns with who made them, undos, and moves that aren’t allowed', () => {
  const ada = join('Ada', atStones), ben = join('Ben', atStones), way = solve(STEPS[0]!, after(STEPS[0]!, []))!;
  wait(1000);
  ada.ask('cairns', { step: 0, at: 0, move: way[0] });
  ben.ask('cairns', { step: 0, at: 1, undo: true });
  ben.ask('cairns', { step: 0, at: 0, move: [0, 1, 0], no: true });
  ben.ask('cairns', { step: 0, at: 0, move: way[0], no: true }); // allowed, so this one lies
  way.forEach((move, at) => ada.ask('cairns', { step: 0, at, move }));
  wait(20_000);
  const [first, second, ...rest] = all().attempts;
  expect(rest).toEqual([]);
  expect(first).toMatchObject({ board: '1', ending: 'solved', summary: { people: ['Ada', 'Ben'], moves: way.length + 1, startedAgain: 1, notAllowed: 1, sameAgain: 1 } });
  expect(first!.events.find(e => e[2] === 'again')![1]).toBe(1);
  const played = first!.events.filter(e => e[2] === 'move').slice(1).map(e => e[3] as unknown as Move);
  expect(isWon(after(first!.layout ? STEPS[0]! : STEPS[1]!, played))).toBe(true);
  expect(second).toMatchObject({ board: '2', ending: null, summary: { moves: 0 } });
});

it('ends when everyone has gone for a while, and starts the next from what stood', () => {
  const ada = join('Ada', beside);
  wait(1000);
  ada.ask('puzzle', { garden: 'first', fence: good.slice(0, 2), done: true });
  ada.hangUp();
  now += 30_000;
  const again = join('Ada', beside);
  wait(1000);
  expect(all().attempts).toMatchObject([{ ending: null, ended: null }]);
  again.hangUp();
  now += 3600_000;
  join('Ada', beside); wait(20_000);
  expect(all().attempts).toMatchObject([{ ending: 'left', summary: { seconds: 1.9 } }, { ending: null, start: [good[1]] }]);
});

it('leaves out people who only come past', () => {
  const ada = join('Ada', beside);
  wait(5000); ada.hangUp();
  expect(all().attempts).toEqual([]);
});

it('writes seldom, and keeps what it wrote when the world restarts', () => {
  const ada = join('Ada', beside);
  wait(500);
  for (let i = 0; i < 100; i++) { ada.ask('puzzle', { garden: 'first', fence: good.slice(0, 1 + (i % 2)) }); wait(200); }
  expect(Number(db.run('SELECT count(*) AS n FROM puzzle_moves')[0]!.n)).toBeLessThanOrEqual(3);
  room = open();
  const [one] = all().attempts;
  expect(one).toMatchObject({ ending: null });
  expect(one!.events.length).toBeGreaterThan(40);
});

it('outlasts a reset of the puzzle and of the whole world', () => {
  const ada = join('Ada', beside);
  wait(500);
  ada.ask('puzzle', { garden: 'first', fence: good.slice(0, 2), done: true });
  ada.ask('testing', { gardens: true });
  wait(500);
  ada.ask('puzzle', { garden: 'first', fence: good.slice(0, 3), done: true });
  ada.ask('testing', { world: RESET_WORD });
  expect(all().attempts).toMatchObject([{ ending: 'reset', start: [] }, { ending: 'reset', start: [], summary: { moves: 2 } }]);
  expect(db.run("SELECT name FROM old_worlds WHERE name LIKE 'puzzle_%'")).toEqual([]);
});

it('never stops a puzzle or the world when it can’t write', () => {
  full = true;
  const ada = join('Ada', beside);
  wait(500);
  ada.ask('puzzle', { garden: 'first', fence: good, done: true });
  wait(20_000);
  expect(ada.closed).toBe(0);
  expect(new AdventureSave(db).load().things.find(t => t.state.board === 'first')!.state.solved).toBe(true);
  expect(openAttempts({ ...db, run: () => { throw new Error('Broken'); } })).toBeUndefined();
});

it('lets the oldest go when there is no more room', () => {
  const save = new AttemptSave(db, 300), attempt = { puzzle: 'x', board: '1', layout: 'l', began: 0, start: [] };
  for (let i = 0; i < 10; i++) save.events(save.begin(attempt, '{}'), 0, Array(5).fill([1000, 0, 'move', 1]));
  const { attempts, letGo } = save.all('w', 0);
  expect(attempts.length + letGo).toBe(10);
  expect(attempts.at(-1)!.id).toBe(10);
  expect(Number(db.run('SELECT sum(length(content)) AS n FROM puzzle_moves')[0]!.n)).toBeLessThanOrEqual(300);
});

it('counts time only while someone is there', () => {
  expect(summarize({ start: [], began: 0, ended: 60_000, events: [[0, 0, 'come', 'Ada'], [10_000, 0, 'move', 1], [12_000, 0, 'go'], [50_000, 0, 'come', 'Ada'], [51_000, 0, 'undo', 0], [51_000, 0, 'hint', { line: 3 }], [60_000, 0, 'go']] }))
    .toMatchObject({ seconds: 22, secondsToFirstMove: 10, longestPauseSeconds: 10, moves: 1, undos: 1, hints: 1 });
});
