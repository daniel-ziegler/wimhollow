// Where the problems that players report are kept (rules/reports.ts), apart from every world and from the notes to Claude.
import { AT_ONCE, isPicture, KEEPS, KEEPS_PICTURES, MOST_PICTURES, OFTEN, PICTURES_WITHIN_MS, readDone, readReport, type KeptReport } from '../rules/reports';
import type { Database } from './save';

const DAY = 86_400_000;

export class ReportSave {
  /** When each network sent something lately. Only in memory: it is never written down, and never handed out. */
  private readonly lately = new Map<string, number[]>();

  constructor(private readonly db: Database, private readonly now: () => number, private readonly most = KEEPS_PICTURES) {
    db.run('CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, came INTEGER NOT NULL, text TEXT NOT NULL, x INTEGER NOT NULL, z INTEGER NOT NULL, world TEXT NOT NULL, build TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0)');
    // Which report a picture belongs to is told by a key that only its sender got. Reports from before pictures have none.
    if (!db.run('PRAGMA table_info(reports)').some(column => column.name === 'key')) db.run("ALTER TABLE reports ADD COLUMN key TEXT NOT NULL DEFAULT ''");
    db.run('CREATE TABLE IF NOT EXISTS pictures (id INTEGER PRIMARY KEY AUTOINCREMENT, report INTEGER NOT NULL, letters INTEGER NOT NULL, picture TEXT NOT NULL)');
    db.run('CREATE INDEX IF NOT EXISTS pictures_of ON pictures (report, letters)');
  }

  add(body: string, from: string): { state: 'kept' | 'wrong' | 'wait'; /** Lets the sender add pictures. */ key?: string } {
    const report = readReport(body), now = this.now();
    if (!report) return { state: 'wrong' };
    for (const [who, times] of this.lately) if (times.at(-1)! <= now - OFTEN.withinMs) this.lately.delete(who);
    const mine = (this.lately.get(from) ?? []).filter(at => at > now - OFTEN.withinMs);
    if (mine.length >= OFTEN.from || Number(this.db.run('SELECT count(*) AS n FROM (SELECT came FROM reports ORDER BY id DESC LIMIT ?) WHERE came > ?', OFTEN.aDay, now - DAY)[0]!.n) >= OFTEN.aDay) return { state: 'wait' };
    const key = crypto.randomUUID(), [row] = this.db.run('INSERT INTO reports (came, text, x, z, world, build, key) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id', now, report.text, report.x, report.z, report.world, report.build, key);
    this.db.run('DELETE FROM reports WHERE id <= ?', Number(row!.id) - KEEPS);
    this.db.run('DELETE FROM pictures WHERE report <= ?', Number(row!.id) - KEEPS);
    this.lately.set(from, [...mine, now]);
    return { state: 'kept', key };
  }
  /** A picture for the report with this key. */
  addPicture(key: string, bytes: Uint8Array): boolean {
    const [report] = key && isPicture(bytes) ? this.db.run('SELECT id FROM reports WHERE key = ? AND came > ? ORDER BY id DESC LIMIT 1', key, this.now() - PICTURES_WITHIN_MS) : [];
    if (!report || Number(this.db.run('SELECT count(*) AS n FROM pictures WHERE report = ?', Number(report.id))[0]!.n) >= MOST_PICTURES) return false;
    let letters = ''; for (let at = 0; at < bytes.length; at += 8192) letters += String.fromCharCode(...bytes.subarray(at, at + 8192));
    const picture = btoa(letters);
    this.db.run('INSERT INTO pictures (report, letters, picture) VALUES (?, ?, ?)', Number(report.id), picture.length, picture);
    let all = Number(this.db.run('SELECT sum(letters) AS n FROM pictures')[0]!.n);
    while (all > this.most) all -= Number(this.db.run('DELETE FROM pictures WHERE id = (SELECT min(id) FROM pictures) RETURNING letters')[0]!.letters);
    return true;
  }
  /** In base64, or null if there is none with this number. */
  picture(id: number): string | null { const [row] = this.db.run('SELECT picture FROM pictures WHERE id = ?', id); return row ? String(row.picture) : null; }
  /** The newest first. before: only older ones than this number. */
  list(before: number | null): KeptReport[] {
    const rows = this.db.run('SELECT * FROM reports WHERE id < ? ORDER BY id DESC LIMIT ?', before ?? Number.MAX_SAFE_INTEGER, AT_ONCE);
    const pictures = rows.length ? this.db.run('SELECT id, report FROM pictures WHERE report BETWEEN ? AND ? ORDER BY id', Number(rows.at(-1)!.id), Number(rows[0]!.id)) : [];
    return rows.map(r => ({ id: Number(r.id), came: Number(r.came), text: String(r.text), x: Number(r.x), z: Number(r.z), world: String(r.world), build: String(r.build), done: Number(r.done) === 1, pictures: pictures.filter(p => p.report === r.id).map(p => Number(p.id)) }));
  }
  done(body: string): boolean {
    const mark = readDone(body);
    return !!mark && this.db.run('UPDATE reports SET done = ? WHERE id = ? RETURNING id', mark.done ? 1 : 0, mark.id).length > 0;
  }
}
