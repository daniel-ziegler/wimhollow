// Makes a world new again: everything saved in it goes, for everyone. What was there is copied first, in the same save,
// so that a reset by mistake can be put right. Nothing in the game reads the copies.
import { ATTEMPT_TABLES } from './attempt-save';
import type { Database } from './save';

const KEPT = 10; // old worlds
const ROWS = 200; // in one part of a copy, because Cloudflare limits how much fits in one value

/** Finds the tables by itself, so what later features save goes too. Only the attempts at the puzzles stay. The next Save, WildSave and AdventureSave begin as in a new world. */
export function startOver(db: Database, now: number) {
  db.together(() => {
    db.run('CREATE TABLE IF NOT EXISTS old_worlds (world INTEGER NOT NULL, ended_at INTEGER NOT NULL, name TEXT NOT NULL, part INTEGER NOT NULL, content TEXT NOT NULL, PRIMARY KEY (world, name, part)) WITHOUT ROWID');
    const world = Number(db.run('SELECT max(world) AS world FROM old_worlds')[0]?.world ?? 0) + 1;
    const names = db.run("SELECT name FROM sqlite_master WHERE type = 'table'").map(row => String(row.name))
      .filter(name => name !== 'old_worlds' && !ATTEMPT_TABLES.includes(name) && !/^(sqlite|_cf)_/.test(name));
    for (const name of names) {
      const rows = db.run(`SELECT * FROM "${name}"`);
      for (let part = 0; part * ROWS < rows.length; part++)
        db.run('INSERT INTO old_worlds (world, ended_at, name, part, content) VALUES (?, ?, ?, ?, ?)', world, now, name, part, JSON.stringify(rows.slice(part * ROWS, (part + 1) * ROWS)));
      // The tables stay, and so does the version that says how they are made.
      if (name !== 'save_version') db.run(`DELETE FROM "${name}"`);
    }
    db.run('DELETE FROM old_worlds WHERE world <= ?', world - KEPT);
  });
}
