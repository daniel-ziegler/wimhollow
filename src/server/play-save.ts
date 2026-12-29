// Where the alpha keeps how people play it (rules/plays.ts), from those who agreed. No network address is written down.
import { KEPT_DAYS, PLAYS_A_DAY, PLAYS_KEPT, readForget, readPlay } from '../rules/plays';
import type { Database } from './save';

const DAY = 86_400_000;

export class PlaySave {
  constructor(private readonly db: Database, private readonly now: () => number) {
    db.run('CREATE TABLE IF NOT EXISTS plays (id INTEGER PRIMARY KEY AUTOINCREMENT, came INTEGER NOT NULL, who TEXT NOT NULL, run TEXT NOT NULL, part INTEGER NOT NULL, content TEXT NOT NULL, UNIQUE (who, run, part))');
  }
  /** The same can come twice when the answer got lost, and is kept once. */
  add(body: string): 'kept' | 'wrong' | 'wait' {
    const play = readPlay(body), now = this.now();
    if (!play) return 'wrong';
    const last = Number(this.db.run('SELECT coalesce(max(id), 0) AS n FROM plays')[0]!.n), then = this.db.run('SELECT came FROM plays WHERE id = ?', last - PLAYS_A_DAY + 1)[0];
    if (then && Number(then.came) > now - DAY) return 'wait';
    const [row] = this.db.run('INSERT OR IGNORE INTO plays (came, who, run, part, content) VALUES (?, ?, ?, ?, ?) RETURNING id', now, play.who, play.run, play.part, JSON.stringify(play));
    if (row) this.db.run('DELETE FROM plays WHERE id <= ?', Number(row.id) - PLAYS_KEPT);
    return 'kept';
  }
  forget(body: string): boolean {
    const who = readForget(body);
    if (who) this.db.run('DELETE FROM plays WHERE who = ?', who);
    return who !== null;
  }
  /** Deletes what is too old, and says whether anything is left. */
  tidy(): boolean {
    this.db.run('DELETE FROM plays WHERE came <= ?', this.now() - KEPT_DAYS * DAY);
    return this.db.run('SELECT id FROM plays LIMIT 1').length > 0;
  }
  /** Those of the last days, one on each line, the oldest first. */
  *lines(days: number): Generator<string> {
    const from = this.now() - Math.min(days, KEPT_DAYS) * DAY;
    for (let last = 0; ;) {
      const rows = this.db.run('SELECT id, came, content FROM plays WHERE id > ? AND came > ? ORDER BY id LIMIT 200', last, from);
      if (!rows.length) return;
      for (const row of rows) { last = Number(row.id); yield `{"came":${Number(row.came)},${String(row.content).slice(1)}\n`; }
    }
  }
}
