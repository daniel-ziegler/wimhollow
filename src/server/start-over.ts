// Makes a world new again: everything saved in it goes, for everyone. What was there is copied first, in the same save,
// so that a reset by mistake can be put right: the test tools can bring back the last one.
import { ATTEMPT_TABLES } from './attempt-save';
import type { Database, Row } from './save';

const KEPT = 10; // old worlds
const ROWS = 200; // in one part of a copy, because Cloudflare limits how much fits in one value

/** Finds the tables by itself, so what later features save goes too. Only the attempts at the puzzles stay. The next Save, WildSave and AdventureSave begin as in a new world. */
export function startOver(db: Database, now: number) {
  db.together(() => setAside(db, now));
}

/**
 * The world as it was before the last reset, instead of the one there is now. That one is set aside in the same way,
 * so doing this twice changes nothing. Says why, if it can't.
 */
export function bringBack(db: Database, now: number): string | null {
  const exists = (name: string) => db.run("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?", name).length > 0;
  const last = exists('old_worlds') ? db.run('SELECT max(world) AS world FROM old_worlds')[0]?.world : null;
  if (last === null || last === undefined) return 'There is no earlier world. This one was never reset.';
  const parts = db.run('SELECT name, content FROM old_worlds WHERE world = ? ORDER BY name, part', last)
    .map(({ name, content }) => ({ name: String(name), rows: JSON.parse(String(content)) as Row[] }));
  const version = (rows: Row[]) => Math.max(0, ...rows.map(row => Number(row.version)));
  // Its tables may be made differently. Upgrading copies takes code of its own, once there is a second version.
  if (version(parts.filter(p => p.name === 'save_version').flatMap(p => p.rows)) !== version(db.run('SELECT version FROM save_version'))) return 'The earlier world was saved by another version of the game, so it can’t come back like this.';
  db.together(() => {
    setAside(db, now);
    for (const { name, rows } of parts) {
      if (name === 'save_version' || !exists(name)) continue;
      const known = new Set(db.run(`PRAGMA table_info("${name}")`).map(row => String(row.name)));
      for (const row of rows) {
        const columns = Object.keys(row).filter(column => known.has(column));
        db.run(`INSERT INTO "${name}" (${columns.map(c => `"${c}"`).join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, ...columns.map(c => row[c]!));
      }
    }
  });
  return null;
}

/** The land that the world from before the last reset stands on, which takes long to make. */
export function landBefore(db: Database): unknown {
  if (!db.run("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'old_worlds'").length) return undefined;
  const content = db.run("SELECT content FROM old_worlds WHERE name = 'wild_land' AND world = (SELECT max(world) FROM old_worlds)")[0]?.content;
  return content === undefined ? undefined : (JSON.parse(String(content)) as Row[])[0]?.name;
}

/** A copy of the world as it is, among those that bringBack finds, before something that older code couldn't undo, such as a move to newer land. */
export const keepCopy = (db: Database, now: number) => setAside(db, now, false);

/** Copies the world there is and empties it. */
function setAside(db: Database, now: number, empties = true) {
  db.run('CREATE TABLE IF NOT EXISTS old_worlds (world INTEGER NOT NULL, ended_at INTEGER NOT NULL, name TEXT NOT NULL, part INTEGER NOT NULL, content TEXT NOT NULL, PRIMARY KEY (world, name, part)) WITHOUT ROWID');
  const world = Number(db.run('SELECT max(world) AS world FROM old_worlds')[0]?.world ?? 0) + 1;
  const names = db.run("SELECT name FROM sqlite_master WHERE type = 'table'").map(row => String(row.name))
    .filter(name => name !== 'old_worlds' && !ATTEMPT_TABLES.includes(name) && !/^(sqlite|_cf)_/.test(name));
  for (const name of names) {
    const rows = db.run(`SELECT * FROM "${name}"`);
    for (let part = 0; part * ROWS < rows.length; part++)
      db.run('INSERT INTO old_worlds (world, ended_at, name, part, content) VALUES (?, ?, ?, ?, ?)', world, now, name, part, JSON.stringify(rows.slice(part * ROWS, (part + 1) * ROWS)));
    // The tables stay, and so does the version that says how they are made.
    if (empties && name !== 'save_version') db.run(`DELETE FROM "${name}"`);
  }
  db.run('DELETE FROM old_worlds WHERE world <= ?', world - KEPT);
}
