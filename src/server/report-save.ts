// Where the problems that players report are kept (rules/reports.ts), apart from every world and from the notes to Claude.
import { AT_ONCE, KEEPS, OFTEN, readDone, readReport, type KeptReport } from '../rules/reports';
import type { Database } from './save';

const DAY = 86_400_000;

export class ReportSave {
  /** When each network sent something lately. Only in memory: it is never written down, and never handed out. */
  private readonly lately = new Map<string, number[]>();

  constructor(private readonly db: Database, private readonly now: () => number) {
    db.run('CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, came INTEGER NOT NULL, text TEXT NOT NULL, x INTEGER NOT NULL, z INTEGER NOT NULL, world TEXT NOT NULL, build TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0)');
  }

  add(body: string, from: string): 'kept' | 'wrong' | 'wait' {
    const report = readReport(body), now = this.now();
    if (!report) return 'wrong';
    for (const [who, times] of this.lately) if (times.at(-1)! <= now - OFTEN.withinMs) this.lately.delete(who);
    const mine = (this.lately.get(from) ?? []).filter(at => at > now - OFTEN.withinMs);
    if (mine.length >= OFTEN.from || Number(this.db.run('SELECT count(*) AS n FROM (SELECT came FROM reports ORDER BY id DESC LIMIT ?) WHERE came > ?', OFTEN.aDay, now - DAY)[0]!.n) >= OFTEN.aDay) return 'wait';
    const [row] = this.db.run('INSERT INTO reports (came, text, x, z, world, build) VALUES (?, ?, ?, ?, ?, ?) RETURNING id', now, report.text, report.x, report.z, report.world, report.build);
    this.db.run('DELETE FROM reports WHERE id <= ?', Number(row!.id) - KEEPS);
    this.lately.set(from, [...mine, now]);
    return 'kept';
  }
  /** The newest first. before: only older ones than this number. */
  list(before: number | null): KeptReport[] {
    return this.db.run('SELECT * FROM reports WHERE id < ? ORDER BY id DESC LIMIT ?', before ?? Number.MAX_SAFE_INTEGER, AT_ONCE)
      .map(r => ({ id: Number(r.id), came: Number(r.came), text: String(r.text), x: Number(r.x), z: Number(r.z), world: String(r.world), build: String(r.build), done: Number(r.done) === 1 }));
  }
  done(body: string): boolean {
    const mark = readDone(body);
    return !!mark && this.db.run('UPDATE reports SET done = ? WHERE id = ? RETURNING id', mark.done ? 1 : 0, mark.id).length > 0;
  }
}
