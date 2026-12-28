// The words that people wrote for Wim on the page /wim (rules/wim-lines.ts), apart from every world. Nothing is written over, so older words can be found again.
import { isWimLine, readRewrites, wimLine, type Rewrite, type Rewrites } from '../rules/wim-lines';
import type { Database } from './save';

export class WimSave {
  constructor(private readonly db: Database, private readonly now: () => number) {
    db.run('CREATE TABLE IF NOT EXISTS wim_lines (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL, text TEXT NOT NULL, over TEXT NOT NULL, at INTEGER NOT NULL)');
  }
  /** The newest words of each line that has any. */
  all(): Rewrites {
    const all: Record<string, Rewrite> = {};
    for (const r of this.db.run('SELECT id, text, over, at FROM wim_lines WHERE n IN (SELECT max(n) FROM wim_lines GROUP BY id)'))
      if (r.text !== '' && isWimLine(String(r.id))) all[String(r.id)] = { text: String(r.text), over: String(r.over), at: Number(r.at) };
    return all;
  }
  /** All of them or none. */
  write(body: string): boolean {
    const sent = readRewrites(body);
    if (!sent) return false;
    const had = this.all();
    this.db.together(() => {
      for (const { id, text } of sent) if (text !== (had[id]?.text ?? '')) this.db.run('INSERT INTO wim_lines (id, text, over, at) VALUES (?, ?, ?, ?)', id, text, wimLine(id).text, this.now());
    });
    return true;
  }
}
