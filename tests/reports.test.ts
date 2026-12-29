// Strangers can send reports, so what they send is cut down to what the form says, and nobody can flood the list.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { MOST_LINE, MOST_WORDS, OFTEN, readReport, sentences, STARTERS } from '../src/rules/reports';
import { ReportSave } from '../src/server/report-save';
import type { Database, Row } from '../src/server/save';

const good = { text: 'The door is stuck', x: 71.6, z: 72.2, world: 'wide', build: 'abc1234' }, send = (more: object = {}) => JSON.stringify({ ...good, ...more });

it('takes only what the form says is sent', () => {
  expect(readReport(send({ name: 'Ada', email: 'a@b.c' }))).toEqual({ ...good, x: 71, z: 72 });
  for (const wrong of [{ text: ' \n ' }, { text: 'a'.repeat(MOST_WORDS + 1) }, { text: 5 }, { x: 'here' }, { z: 1e9 }, { world: 'a&b' }, { build: '<b>' }]) expect(readReport(send(wrong))).toBeNull();
  for (const body of ['', 'null', '[]', '{']) expect(readReport(body)).toBeNull();
});

it('stops one network that sends too many, and everyone at once', () => {
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  let now = 1e12;
  const save = new ReportSave(db, () => now);
  for (let i = 0; i < OFTEN.from; i++) expect(save.add(send(), 'a')).toBe('kept');
  expect(save.add(send(), 'a')).toBe('wait');
  expect(save.add(send(), 'b')).toBe('kept');
  now += OFTEN.withinMs + 1;
  expect(save.add(send(), 'a')).toBe('kept');
  for (let i = save.list(null)[0]!.id; i < OFTEN.aDay; i++) expect(save.add(send(), `n${i}`)).toBe('kept');
  expect(save.add(send(), 'new')).toBe('wait');
  now += 86_400_000;
  expect(save.add(send(), 'new')).toBe('kept');
});

it('sends a form that is full to the brim', () => {
  const text = sentences(STARTERS.map(() => 'a'.repeat(MOST_LINE)), true);
  expect(readReport(send({ text }))?.text).toBe(text);
});
