// Strangers' browsers send this, so nothing gets in but what the privacy text says, and a no and 90 days really delete it.
import { DatabaseSync } from 'node:sqlite';
import { expect, it, vi } from 'vitest';
import { KEPT_DAYS, MOST_PLAY, readPlay, sumUp, type KeptPlay } from '../src/rules/plays';
import { PlaySave } from '../src/server/play-save';
import type { Database, Row } from '../src/server/save';

const A = 'a'.repeat(24), B = 'b'.repeat(24);
const good = { who: A, run: B, part: 0, build: 'abc', land: 'divided-6', browser: 'Chrome on Windows', chip: 'Intel UHD', seconds: 120, timed: 100, gaps: [[16, 6000]], places: [[16, 32, 120]], at: [20, 40], goal: 'Find the Seamantis', did: [['beat', 'imp', 3]], when: [[12.5, 'took', 'ladybird', 20, 40]], board: [[12, 'set', [], [['ladybird', 3, 4, 1]], 1], [13, 'rest', 'mosquito', 800]], link: { late: [[0, 2000], [30, 12]], back: [90, 140, 600], slow: 20, shown: 80, put: 3, breaks: 1 } };
const send = (more: object = {}) => JSON.stringify({ ...good, ...more });

it('takes only what the privacy text says', () => {
  expect(readPlay(send({ name: 'Ada', title: 'My hollow', did: [['beat', 'imp', 3], ['typed', 'hello', 1]], when: [...good.when, [1, 'typed', 'hello', 0, 0]], board: [...good.board, [1, 'typed', 'hello']] }))).toEqual(good);
  for (const wrong of [{ who: 'Ada' }, { run: '' }, { part: -1 }, { seconds: 0 }, { goal: 'x'.repeat(MOST_PLAY) }]) expect(readPlay(send(wrong))).toBeNull();
});

it('keeps each message once, and deletes it after a no or when it is old', () => {
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  let now = 1e12;
  const save = new PlaySave(db, () => now), all = () => [...save.lines(90)].map(line => JSON.parse(line) as KeptPlay);
  save.add(send()); save.add(send()); save.add(send({ part: 1 })); save.add(send({ who: B }));
  expect(all()).toHaveLength(3);
  save.forget(JSON.stringify({ who: A }));
  expect(all().map(p => p.who)).toEqual([B]);
  expect(sumUp(all())).toMatchObject({ players: 1, computers: [{ rate: 60, runs: 'well' }], steps: [{ came: 1, stopped: 1 }] });
  now += KEPT_DAYS * 86_400_000;
  expect(save.tidy()).toBe(false);
  expect(all()).toEqual([]);
});

it('sends XP, what beat someone and friends near only after a yes to the newest wording', async () => {
  const kept = new Map<string, string>([['wimhollow-plays', JSON.stringify(A)]]), sent: string[] = [], nowhere = { addEventListener() {} };
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) });
  vi.stubGlobal('window', nowhere); vi.stubGlobal('document', { ...nowhere, hidden: true, getElementById: () => null, querySelector: () => null });
  vi.stubGlobal('matchMedia', () => ({ matches: false, ...nowhere })); vi.stubGlobal('__BUILD__', 'test');
  vi.stubGlobal('fetch', async (_: string, { body }: { body: string }) => { sent.push(body); return { ok: true, status: 200 }; });
  vi.doMock('../src/client/board-watch', () => ({ boardShows: () => false, BoardWatch: class { look() {} add() {} take() { return []; } forget() {} } }));
  vi.doMock('../src/client/goals', () => ({ goalsLeft: () => [] })); vi.doMock('../src/client/speed', () => ({ chipName: () => 'chip' })); vi.doMock('../src/client/fight', () => ({ fightOf: () => ({ imps: new Map() }) }));
  const { consent } = await import('../src/client/consent'), { PlayWatch } = await import('../src/client/play-watch');
  const people = new Map([[1, { id: 1, shown: { x: 0, z: 0 } }], [2, { id: 2, shown: { x: 5, z: 0 } }]]), game = { you: 1, people, position: { x: 0, z: 0 }, landName: 'divided-6', land: { things: new Map() } };
  const watch = new PlayWatch(game as never, {} as never);
  const play = async () => {
    watch.hear({ t: 'news', feature: 'levels', news: { xp: 9, used: [], gain: 9, why: 'fight' } } as never);
    watch.hear({ t: 'news', feature: 'combat', news: { bit: 1, health: 0, felledBy: 'imp' } } as never);
    watch.hear({ t: 'news', feature: 'combat', news: { down: false, health: 5 } } as never);
    for (let i = 0; i < 13; i++) watch.frame(9999, true, true);
    await new Promise(done => setTimeout(done));
    return readPlay(sent.pop()!)!.did;
  };
  expect(await play()).toEqual([['lost', '', 1]]);
  consent.all = true;
  const did = await play();
  expect(did).toEqual(expect.arrayContaining([['xp', 'fight together', 9], ['lost', 'imp', 1]]));
  expect(did.some(([what, , seconds]) => what === 'near' && seconds > 100)).toBe(true);
  consent.on = false;
  expect(consent.all).toBe(false);
  vi.unstubAllGlobals();
});
