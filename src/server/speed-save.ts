// Where everyone's frame rates are kept (rules/speeds.ts), apart from every world. When they grow too big, the oldest go.
import { readReport, Speeds, type Period, type SpeedReport } from '../rules/speeds';
import type { Database } from './save';

const ALWAYS: Period = { from: 0, to: Number.MAX_SAFE_INTEGER };
const MOST_LETTERS = 8_000_000; // well over a hundred hours of play

export class SpeedSave {
  private letters: number;

  constructor(private readonly db: Database, private readonly now: () => number, private readonly most = MOST_LETTERS) {
    db.run('CREATE TABLE IF NOT EXISTS speeds (id INTEGER PRIMARY KEY, came INTEGER NOT NULL, run TEXT NOT NULL, part INTEGER NOT NULL, content TEXT NOT NULL, UNIQUE (run, part))');
    this.letters = Number(db.run('SELECT coalesce(sum(length(content)), 0) AS n FROM speeds')[0]!.n);
  }

  /** The same report can come twice when the answer got lost, and is kept once. */
  add(body: string): boolean {
    const report = readReport(body);
    if (!report) return false;
    const content = JSON.stringify(report);
    if (!this.db.run('INSERT OR IGNORE INTO speeds (came, run, part, content) VALUES (?, ?, ?, ?) RETURNING id', this.now(), report.run, report.part, content).length) return true;
    this.letters += content.length;
    while (this.letters > this.most) {
      const gone = this.db.run('DELETE FROM speeds WHERE id IN (SELECT id FROM speeds ORDER BY id LIMIT 50) RETURNING length(content) AS n');
      if (!gone.length) break;
      for (const { n } of gone) this.letters -= Number(n);
    }
    return true;
  }

  private *rows({ from, to }: Period): Generator<{ came: number; content: string }> {
    for (let last = 0; ;) {
      const rows = this.db.run('SELECT id, came, content FROM speeds WHERE id > ? AND came >= ? AND came < ? ORDER BY id LIMIT 200', last, from, to);
      if (!rows.length) return;
      for (const row of rows) { last = Number(row.id); yield { came: Number(row.came), content: String(row.content) }; }
    }
  }
  /** In words, short enough to paste somewhere. */
  words(period = ALWAYS): string {
    const speeds = new Speeds();
    for (const { came, content } of this.rows(period)) speeds.add(JSON.parse(content) as SpeedReport, came);
    return speeds.words(this.now());
  }
  /** Every report, one on each line, after the time when it came. */
  *all(period = ALWAYS): Generator<string> {
    for (const { came, content } of this.rows(period)) yield `{"came":"${new Date(came).toISOString()}",${content.slice(1)}\n`;
  }
}
