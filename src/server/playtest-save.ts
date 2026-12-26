// Recordings of playtests, see rules/playtest.ts. They have a database of their own, away from every world,
// so nothing here can reach what people have built, and a reset of a world leaves the recordings alone.
import { MOST_IN_PART, type PlaytestDevice, type PlaytestHead, type PlaytestInfo, type PlaytestList, type PlaytestPart, type PlaytestState } from '../rules/playtest';
import { cleanName } from '../rules/protocol';
import type { Database, Row } from './save';

/** One that nobody stops ends by itself. */
const LONGEST = 8 * 3600_000;
/** After the end, pages may still send what they had. */
const LATE = 10 * 60_000;
const MOST_LETTERS = 300_000_000, MOST_DEVICES = 60, MOST_MARKS = 200;
const ABOUT = 'A recorded Wimhollow playtest. scripts/playtest/read.mjs in the repository reads it, see docs/playtests.md.';

const ID = /^[\w-]{8,40}$/;
const num = (row: Row | undefined, field: string) => Number(row?.[field] ?? 0);

export class PlaytestSave {
  constructor(private readonly db: Database, private readonly now: () => number, private readonly newKey: () => string) {
    db.run('CREATE TABLE IF NOT EXISTS playtests (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL, started INTEGER NOT NULL, stopped INTEGER, letters INTEGER NOT NULL DEFAULT 0)');
    db.run('CREATE TABLE IF NOT EXISTS playtest_devices (test INTEGER NOT NULL, number INTEGER NOT NULL, device TEXT NOT NULL, name TEXT NOT NULL, alone INTEGER NOT NULL, touch INTEGER NOT NULL, PRIMARY KEY (test, number)) WITHOUT ROWID');
    db.run('CREATE TABLE IF NOT EXISTS playtest_parts (test INTEGER NOT NULL, number INTEGER NOT NULL, run TEXT NOT NULL, part INTEGER NOT NULL, came INTEGER NOT NULL, content TEXT NOT NULL, PRIMARY KEY (test, number, run, part))');
    db.run('CREATE TABLE IF NOT EXISTS playtest_marks (test INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (test, at)) WITHOUT ROWID');
  }

  /** The one that is on right now. */
  private on(): Row | undefined {
    const row = this.db.run('SELECT * FROM playtests WHERE stopped IS NULL ORDER BY id DESC LIMIT 1')[0];
    if (!row || this.now() - num(row, 'started') < LONGEST) return row;
    this.db.run('UPDATE playtests SET stopped = ? WHERE id = ?', num(row, 'started') + LONGEST, num(row, 'id'));
    return undefined;
  }
  /** inside: they have the family code. Anyone else needs the playtest's key. */
  state(inside: boolean, key: string | null): PlaytestState {
    const on = this.on();
    return { id: on && (inside || on.key === key) ? num(on, 'id') : null, now: this.now() };
  }

  start() { if (!this.on()) this.db.run('INSERT INTO playtests (key, started) VALUES (?, ?)', this.newKey(), this.now()); }
  stop() { this.db.run('UPDATE playtests SET stopped = ? WHERE stopped IS NULL', this.now()); }
  mark(at: number) {
    const on = this.on();
    if (!on || !Number.isSafeInteger(at) || Math.abs(at - this.now()) > 60_000) return false;
    if (num(this.db.run('SELECT count(*) AS n FROM playtest_marks WHERE test = ?', num(on, 'id'))[0], 'n') >= MOST_MARKS) return false;
    this.db.run('INSERT OR IGNORE INTO playtest_marks (test, at) VALUES (?, ?)', num(on, 'id'), at);
    return true;
  }
  /** Not the one that is on. */
  delete(id: number) {
    const row = this.db.run('SELECT id FROM playtests WHERE id = ? AND stopped IS NOT NULL', id)[0];
    if (row) this.db.together(() => { for (const [table, field] of [['playtest_parts', 'test'], ['playtest_devices', 'test'], ['playtest_marks', 'test'], ['playtests', 'id']]) this.db.run(`DELETE FROM ${table} WHERE ${field} = ?`, id); });
    return row !== undefined;
  }

  /** Keeps a part. The same one can come again when the answer got lost, and is kept once. */
  add(inside: boolean, query: URLSearchParams, content: string): PlaytestState {
    const state = this.state(inside, query.get('key')), id = Number(query.get('test')), part = Number(query.get('part')), run = query.get('run') ?? '', device = query.get('device') ?? '';
    const test = this.db.run('SELECT * FROM playtests WHERE id = ?', Number.isSafeInteger(id) ? id : 0)[0];
    if (!test || !(inside || test.key === query.get('key')) || (test.stopped !== null && this.now() - num(test, 'stopped') > LATE)) return state;
    if (!ID.test(run) || !ID.test(device) || !Number.isSafeInteger(part) || part < 0 || !content || content.length > MOST_IN_PART) return state;
    let number = num(this.db.run('SELECT number FROM playtest_devices WHERE test = ? AND device = ?', id, device)[0], 'number');
    if (num(test, 'letters') + content.length > MOST_LETTERS) return { ...state, id: null };
    if (!number) {
      number = num(this.db.run('SELECT max(number) AS n FROM playtest_devices WHERE test = ?', id)[0], 'n') + 1;
      if (number > MOST_DEVICES) return { ...state, id: null };
      this.db.run('INSERT INTO playtest_devices (test, number, device, name, alone, touch) VALUES (?, ?, ?, ?, ?, ?)', id, number, device, cleanName(query.get('name')) ?? '', query.has('alone') ? 1 : 0, query.has('touch') ? 1 : 0);
    }
    if (!this.db.run('SELECT 1 AS one FROM playtest_parts WHERE test = ? AND number = ? AND run = ? AND part = ?', id, number, run, part).length) this.db.together(() => {
      this.db.run('INSERT INTO playtest_parts (test, number, run, part, came, content) VALUES (?, ?, ?, ?, ?, ?)', id, number, run, part, this.now(), content);
      this.db.run('UPDATE playtests SET letters = letters + ? WHERE id = ?', content.length, id);
    });
    return { ...state, number };
  }

  private info(row: Row): PlaytestInfo {
    const id = num(row, 'id'), last = new Map(this.db.run('SELECT number, max(came) AS last FROM playtest_parts WHERE test = ? GROUP BY number', id).map(r => [num(r, 'number'), num(r, 'last')]));
    const devices = this.db.run('SELECT number, name, alone, touch FROM playtest_devices WHERE test = ? ORDER BY number', id)
      .map((r): PlaytestDevice => ({ number: num(r, 'number'), name: String(r.name), alone: r.alone === 1, touch: r.touch === 1, last: last.get(num(r, 'number')) ?? 0 }));
    return { id, started: num(row, 'started'), stopped: row.stopped === null ? null : num(row, 'stopped'), letters: num(row, 'letters'), devices, marks: this.db.run('SELECT at FROM playtest_marks WHERE test = ? ORDER BY at', id).map(r => num(r, 'at')) };
  }
  list(): PlaytestList {
    const on = this.on();
    return { now: this.now(), on: on ? { ...this.info(on), key: String(on.key) } : null, past: this.db.run('SELECT * FROM playtests WHERE stopped IS NOT NULL ORDER BY id DESC').map(row => this.info(row)) };
  }

  /** A whole recording, line by line, so that a long one never has to fit in memory. */
  *file(id: number): Generator<string> {
    const row = this.db.run('SELECT * FROM playtests WHERE id = ?', id)[0];
    if (!row) return;
    yield `${JSON.stringify({ format: 'wimhollow-playtest-1', about: ABOUT, made: this.now(), playtest: this.info(row) } satisfies PlaytestHead)}\n`;
    let after = 0;
    for (;;) {
      const next = this.db.run('SELECT rowid AS at, number, run, part, came, content FROM playtest_parts WHERE test = ? AND rowid > ? ORDER BY rowid LIMIT 1', id, after)[0];
      if (!next) return;
      after = num(next, 'at');
      yield `${JSON.stringify({ number: num(next, 'number'), run: String(next.run), part: num(next, 'part'), came: num(next, 'came'), content: String(next.content) } satisfies PlaytestPart)}\n`;
    }
  }
}
