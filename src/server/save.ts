// What is kept when nobody is playing. Plain SQLite, so any host with SQLite can run it.
import type { ObjectKind, PlacedObject } from '../rules/objects';
import { isObjectKind } from '../rules/objects';

type Value = string | number | null;
export type Row = Record<string, Value>;
export interface Database {
  run(sql: string, ...values: Value[]): Row[];
  /** Runs all of it or none of it. */
  together(work: () => void): void;
}

export interface SavedPlayer { name: string; look: number; x: number; z: number; facing: number }

/**
 * Each entry upgrades the saved world by one version. The live world has already run the earlier ones,
 * so only ever add to the end. Never edit or remove an entry that has been merged.
 */
const UPGRADES: readonly string[][] = [
  [
    `CREATE TABLE players (
      key TEXT PRIMARY KEY, name TEXT NOT NULL, look INTEGER NOT NULL,
      x REAL NOT NULL, z REAL NOT NULL, facing REAL NOT NULL, seen_at INTEGER NOT NULL
    ) WITHOUT ROWID`,
    `CREATE TABLE objects (
      id INTEGER PRIMARY KEY, kind TEXT NOT NULL, x INTEGER NOT NULL, z INTEGER NOT NULL,
      placed_by TEXT NOT NULL, placed_at INTEGER NOT NULL
    )`,
  ],
];

export class Save {
  constructor(private readonly db: Database) {
    db.run('CREATE TABLE IF NOT EXISTS save_version (version INTEGER NOT NULL)');
    const version = Number(db.run('SELECT max(version) AS version FROM save_version')[0]?.version ?? 0);
    if (version > UPGRADES.length) throw new Error(`The save is version ${version}, newer than this code (${UPGRADES.length})`);
    for (let next = version; next < UPGRADES.length; next++) db.together(() => {
      for (const sql of UPGRADES[next]!) db.run(sql);
      db.run('INSERT INTO save_version (version) VALUES (?)', next + 1);
    });
  }

  objects(): PlacedObject[] {
    // Skips kinds this version of the game doesn't know, and leaves them in the save.
    return this.db.run('SELECT id, kind, x, z, placed_by FROM objects ORDER BY id')
      .filter(row => isObjectKind(row.kind))
      .map(row => ({ id: Number(row.id), kind: row.kind as ObjectKind, x: Number(row.x), z: Number(row.z), by: String(row.placed_by) }));
  }

  nextObjectId(): number {
    return Number(this.db.run('SELECT max(id) AS id FROM objects')[0]?.id ?? 0) + 1;
  }

  addObject(object: PlacedObject, now: number) {
    this.db.run('INSERT INTO objects (id, kind, x, z, placed_by, placed_at) VALUES (?, ?, ?, ?, ?, ?)',
      object.id, object.kind, object.x, object.z, object.by, now);
  }

  deleteObject(id: number) { this.db.run('DELETE FROM objects WHERE id = ?', id); }

  player(key: string): SavedPlayer | null {
    const row = this.db.run('SELECT name, look, x, z, facing FROM players WHERE key = ?', key)[0];
    return row ? { name: String(row.name), look: Number(row.look), x: Number(row.x), z: Number(row.z), facing: Number(row.facing) } : null;
  }

  /** Everyone who has been there, for a move to other land. */
  playerKeys(): string[] { return this.db.run('SELECT key FROM players').map(r => String(r.key)); }
  playerCount(): number { return Number(this.db.run('SELECT count(*) AS n FROM players')[0]!.n); }

  putPlayer(key: string, p: SavedPlayer, now: number) {
    this.db.run(`INSERT INTO players (key, name, look, x, z, facing, seen_at) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (key) DO UPDATE SET name = excluded.name, x = excluded.x, z = excluded.z, facing = excluded.facing, seen_at = excluded.seen_at`,
      key, p.name, p.look, p.x, p.z, p.facing, now);
  }
}
