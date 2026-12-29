// Which invite code opens which friends' world, all in one place. The world itself checks the code again, so an old line here opens nothing.
import { WORLDS_A_DAY } from '../rules/friends';
import type { Database } from './save';

const DAY = 86_400_000;

export class CodeSave {
  constructor(private readonly db: Database, private readonly now: () => number) {
    db.run('CREATE TABLE IF NOT EXISTS codes (code TEXT PRIMARY KEY, world TEXT NOT NULL) WITHOUT ROWID');
    db.run('CREATE TABLE IF NOT EXISTS opened (network TEXT NOT NULL, at INTEGER NOT NULL)');
  }
  /** Whether this network may open another world today, and counts it. The network is forgotten after a day. */
  mayOpen(network: string): boolean {
    this.tidy();
    if (Number(this.db.run('SELECT count(*) AS n FROM opened WHERE network = ?', network)[0]!.n) >= WORLDS_A_DAY) return false;
    this.db.run('INSERT INTO opened (network, at) VALUES (?, ?)', network, this.now());
    return true;
  }
  /** Says whether any network is left to forget. */
  tidy(): boolean {
    this.db.run('DELETE FROM opened WHERE at <= ?', this.now() - DAY);
    return this.db.run('SELECT at FROM opened LIMIT 1').length > 0;
  }
  /** False when another world has that code. */
  add(code: string, world: string): boolean { return this.db.run('INSERT OR IGNORE INTO codes (code, world) VALUES (?, ?) RETURNING code', code, world).length > 0; }
  find(code: string): string | null { const row = this.db.run('SELECT world FROM codes WHERE code = ?', code)[0]; return row ? String(row.world) : null; }
  drop(code: string) { this.db.run('DELETE FROM codes WHERE code = ?', code); }
}
