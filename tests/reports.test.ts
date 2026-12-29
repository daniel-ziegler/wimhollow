// Strangers can send reports, so what they send is cut down to what the form says, and nobody can flood the list.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { isPicture, MOST_LINE, MOST_PICTURES, MOST_WORDS, OFTEN, readReport, sentences, STARTERS } from '../src/rules/reports';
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
  for (let i = 0; i < OFTEN.from; i++) expect(save.add(send(), 'a').state).toBe('kept');
  expect(save.add(send(), 'a').state).toBe('wait');
  expect(save.add(send(), 'b').state).toBe('kept');
  now += OFTEN.withinMs + 1;
  expect(save.add(send(), 'a').state).toBe('kept');
  for (let i = save.list(null)[0]!.id; i < OFTEN.aDay; i++) expect(save.add(send(), `n${i}`).state).toBe('kept');
  expect(save.add(send(), 'new').state).toBe('wait');
  now += 86_400_000;
  expect(save.add(send(), 'new').state).toBe('kept');
});

it('sends a form that is full to the brim', () => {
  const text = sentences(STARTERS.map(() => 'a'.repeat(MOST_LINE)), true);
  expect(readReport(send({ text }))?.text).toBe(text);
});

/** The smallest that passes for one: its size, then the picture itself. */
const jpeg = (wide = 800, high = 600) => new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, high >> 8, high & 255, wide >> 8, wide & 255, 1, 1, 0x11, 0, 0xff, 0xda, 0, 8, ...new Uint8Array(100), 0xff, 0xd9]);

it('takes pictures only as JPEGs, only from who sent the report, and only a few', () => {
  const page = new TextEncoder().encode(`<svg onload="alert(1)">${' '.repeat(200)}</svg>`);
  for (const wrong of [page, new Uint8Array([0xff, 0xd8, ...page, 0xff, 0xd9]), jpeg(20_000), jpeg().slice(0, -1), new Uint8Array(0)]) expect(isPicture(wrong)).toBe(false);
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  // The list from before there were pictures stays, and takes them now.
  db.run('CREATE TABLE reports (id INTEGER PRIMARY KEY AUTOINCREMENT, came INTEGER NOT NULL, text TEXT NOT NULL, x INTEGER NOT NULL, z INTEGER NOT NULL, world TEXT NOT NULL, build TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0)');
  db.run("INSERT INTO reports (came, text, x, z, world, build) VALUES (1, 'Old', 1, 1, 'wide', 'abc')");
  const save = new ReportSave(db, () => 1e12), { key } = save.add(send(), 'a');
  for (const no of ['', 'guess']) expect(save.addPicture(no, jpeg())).toBe(false);
  for (let i = 0; i < MOST_PICTURES; i++) expect(save.addPicture(key!, jpeg())).toBe(true);
  expect(save.addPicture(key!, jpeg())).toBe(false);
  const [mine, old] = save.list(null);
  expect(mine!.pictures).toEqual([1, 2, 3]); expect(old).toMatchObject({ text: 'Old', pictures: [] }); expect(mine).not.toHaveProperty('key');
  expect(save.picture(2)).toBe(Buffer.from(jpeg()).toString('base64'));
  // With room for only two of them, the oldest go and the words stay.
  const tight = new ReportSave(db, () => 1e12, 400);
  expect(tight.addPicture(tight.add(send(), 'b').key!, jpeg())).toBe(true);
  expect(tight.list(null).map(r => r.pictures)).toEqual([[4], [3], []]); expect(tight.picture(1)).toBeNull();
});
