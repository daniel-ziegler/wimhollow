// What people changed about wild land. Only worlds with wild land have these tables, so the first valley and its
// save version stay as they are.
import type { Changes, Cleared } from '../rules/land';
import { isLandName, type LandName } from '../rules/lands';
import type { Database } from './save';

export class WildSave {
  /** The land this world was first made of, even if new worlds now start with another. */
  land: LandName;

  constructor(private readonly db: Database, fresh: LandName) {
    db.run('CREATE TABLE IF NOT EXISTS wild_land (name TEXT NOT NULL)');
    db.run('CREATE TABLE IF NOT EXISTS wild_felled (id INTEGER PRIMARY KEY)');
    // One row for each chunk rather than each tile, because the free plan counts rows written.
    db.run('CREATE TABLE IF NOT EXISTS wild_cleared (chunk INTEGER PRIMARY KEY, low INTEGER NOT NULL, high INTEGER NOT NULL)');
    const saved = db.run('SELECT name FROM wild_land')[0]?.name;
    if (saved !== undefined && !isLandName(saved)) throw new Error(`This version of the game can't make the land "${saved}"`);
    if (saved === undefined) db.run('INSERT INTO wild_land (name) VALUES (?)', fresh);
    this.land = saved ?? fresh;
  }

  changes(): Changes {
    return {
      felled: this.db.run('SELECT id FROM wild_felled ORDER BY id').map(row => Number(row.id)),
      cleared: this.db.run('SELECT chunk, low, high FROM wild_cleared ORDER BY chunk').map(row => [Number(row.chunk), Number(row.low), Number(row.high)]),
    };
  }

  /** Only for move-land.ts, which also takes care of what people built. */
  moveTo(land: LandName) { this.db.run('UPDATE wild_land SET name = ?', land); this.land = land; }

  fell(id: number) { this.db.run('INSERT OR IGNORE INTO wild_felled (id) VALUES (?)', id); }

  /** A tree that was cut is back, or, for move-land.ts, what stood in a place that is somewhere else now. */
  regrow(id: number) { this.db.run('DELETE FROM wild_felled WHERE id = ?', id); }

  clear(chunks: readonly Cleared[]) {
    for (const [chunk, low, high] of chunks)
      this.db.run('INSERT INTO wild_cleared (chunk, low, high) VALUES (?, ?, ?) ON CONFLICT (chunk) DO UPDATE SET low = excluded.low, high = excluded.high', chunk, low, high);
  }
}
