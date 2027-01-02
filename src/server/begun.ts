// What a new world begins with, kept together in a few rows. Written out it is about 9,000 rows, one for each thing and each piece of land, and Cloudflare counts rows:
// about ten new worlds used up a whole day of the free plan. Only what changed since has a row of its own, in the same tables as ever, and goes before what is here.
// A world without this table has everything in rows, as all did before it. So nothing has to be moved, and both kinds open.
import type { Database } from './save';

/** Cloudflare takes at most 2 MB in one value, and a copy of an old world (start-over.ts) has all of these in one, with more signs around them. */
const MOST = 1_200_000;
const exists = (db: Database) => db.run("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'begun'").length > 0;

/** One part of it, or an empty list. */
export function begun<T>(db: Database, part: string): T[] {
  const text = exists(db) ? db.run('SELECT content FROM begun WHERE part = ?', part)[0]?.content : undefined;
  return text === undefined ? [] : JSON.parse(String(text)) as T[];
}
/** Returns whether it fits. If not, nothing is written. Only for a save that has nothing yet. */
export function keepBegun(db: Database, parts: Readonly<Record<string, readonly unknown[]>>): boolean {
  const texts = Object.entries(parts).map(([part, list]) => [part, JSON.stringify(list)] as const);
  if (texts.reduce((sum, [, text]) => sum + text.length, 0) > MOST) return false;
  db.run('CREATE TABLE IF NOT EXISTS begun (part TEXT PRIMARY KEY, content TEXT NOT NULL) WITHOUT ROWID');
  for (const [part, text] of texts) db.run('INSERT INTO begun (part, content) VALUES (?, ?)', part, text);
  return true;
}
