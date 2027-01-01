// Which lines of the list of things to try were answered, for each person, so that an answer on one device counts on all of theirs (rules/marks.ts). There are no words in it: those are comments (note-save.ts).
import { MOST_MARKS, readMarks, type Marks } from '../rules/marks';
import type { Database } from './save';

const MOST_PEOPLE = 40;

export class MarkSave {
  constructor(private readonly db: Database, private readonly now: () => number) {
    db.run('CREATE TABLE IF NOT EXISTS marks (who TEXT NOT NULL, mark TEXT NOT NULL, gone INTEGER NOT NULL, changed INTEGER NOT NULL, PRIMARY KEY (who, mark))');
  }

  /** Keeps what is new and says all there is for whoever it is, or null if it isn't from our page. */
  sync(body: string): Marks | null {
    const sent = readMarks(body);
    if (!sent) return null;
    const { who, did, undid } = sent, now = this.now();
    this.db.together(() => {
      const known = this.db.run('SELECT who FROM marks WHERE who = ? LIMIT 1', who).length > 0;
      if (!known && Number(this.db.run('SELECT count(DISTINCT who) AS n FROM marks')[0]!.n) >= MOST_PEOPLE) return;
      for (const [marks, gone] of [[did, 0], [undid, 1]] as const) for (const mark of marks) this.db.run('INSERT INTO marks (who, mark, gone, changed) VALUES (?, ?, ?, ?) ON CONFLICT (who, mark) DO UPDATE SET gone = excluded.gone, changed = excluded.changed WHERE gone != excluded.gone', who, mark, gone, now);
      this.db.run('DELETE FROM marks WHERE who = ? AND mark NOT IN (SELECT mark FROM marks WHERE who = ? ORDER BY changed DESC LIMIT ?)', who, who, MOST_MARKS);
    });
    return this.of(who);
  }
  /** All there is for somebody, which changes nothing. */
  of(who: string): Marks {
    const all = this.db.run('SELECT mark, gone FROM marks WHERE who = ? ORDER BY changed', who.toLowerCase()), those = (gone: number) => all.filter(r => Number(r.gone) === gone).map(r => String(r.mark));
    return { did: those(0), undid: those(1) };
  }
}
