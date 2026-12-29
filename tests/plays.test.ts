// Strangers' browsers send this, so nothing gets in but what the privacy text says, and a no and 90 days really delete it.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { KEPT_DAYS, readPlay, sumUp, type KeptPlay } from '../src/rules/plays';
import { PlaySave } from '../src/server/play-save';
import type { Database, Row } from '../src/server/save';

const A = 'a'.repeat(24), B = 'b'.repeat(24);
const good = { who: A, run: B, part: 0, build: 'abc', land: 'divided-6', browser: 'Chrome on Windows', chip: 'Intel UHD', seconds: 120, timed: 100, gaps: [[16, 6000]], places: [[16, 32, 120]], at: [20, 40], goal: 'Find the Seamantis', did: [['beat', 'imp', 3]] };
const send = (more: object = {}) => JSON.stringify({ ...good, ...more });

it('takes only what the privacy text says', () => {
  expect(readPlay(send({ name: 'Ada', title: 'My hollow', did: [['beat', 'imp', 3], ['typed', 'hello', 1]] }))).toEqual(good);
  for (const wrong of [{ who: 'Ada' }, { run: '' }, { part: -1 }, { seconds: 0 }, { goal: 'x'.repeat(9000) }]) expect(readPlay(send(wrong))).toBeNull();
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
