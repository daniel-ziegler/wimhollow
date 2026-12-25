// A world that people already live in has to open after every change to UPGRADES. A broken one can't be undone.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { Save, type Database, type Row } from '../src/server/save';

it('opens a save from version 1 with people and things in it, and keeps them', () => {
  const sqlite = new DatabaseSync(':memory:');
  const db: Database = {
    run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[],
    together(work) { sqlite.exec('BEGIN'); try { work(); sqlite.exec('COMMIT'); } catch (error) { sqlite.exec('ROLLBACK'); throw error; } },
  };
  // Written out here, not taken from UPGRADES: this is what the live world looked like at version 1.
  sqlite.exec(`
    CREATE TABLE save_version (version INTEGER NOT NULL);
    INSERT INTO save_version VALUES (1);
    CREATE TABLE players (
      key TEXT PRIMARY KEY, name TEXT NOT NULL, look INTEGER NOT NULL,
      x REAL NOT NULL, z REAL NOT NULL, facing REAL NOT NULL, seen_at INTEGER NOT NULL
    ) WITHOUT ROWID;
    CREATE TABLE objects (
      id INTEGER PRIMARY KEY, kind TEXT NOT NULL, x INTEGER NOT NULL, z INTEGER NOT NULL,
      placed_by TEXT NOT NULL, placed_at INTEGER NOT NULL
    );
    INSERT INTO players VALUES ('ada', 'Ada', 2, 60.5, 61.5, 0, 1), ('ben', 'Ben', 3, 64, 64, 1, 2);
    INSERT INTO objects VALUES (1, 'crate', 60, 60, 'Ada', 1), (2, 'lantern', 62, 60, 'Ben', 2);
  `);
  const save = new Save(db);
  expect(save.objects()).toMatchObject([{ id: 1, kind: 'crate', x: 60, z: 60 }, { id: 2, kind: 'lantern', x: 62, z: 60 }]);
  expect(save.player('ada')).toMatchObject({ name: 'Ada', x: 60.5, z: 61.5 });
});
