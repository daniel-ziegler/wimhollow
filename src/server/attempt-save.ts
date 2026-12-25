// Where the attempts at the puzzles are written down, see rules/attempts.ts. Tables of their own, which nothing in the game reads
// and which a reset of the world leaves alone. When they grow too big, the oldest attempts go.
import { summarize, type Attempt, type AttemptEvent, type AttemptExport, type AttemptKeep, type Ending } from '../rules/attempts';
import type { Note } from '../rules/adventure';
import type { Database } from './save';

export const ATTEMPT_TABLES: readonly string[] = ['puzzle_attempts', 'puzzle_moves', 'puzzle_layouts'];
const MOST_LETTERS = 8_000_000; // of moves, several hundred long attempts

export class AttemptSave implements AttemptKeep {
  private letters: number;

  constructor(private readonly db: Database, private readonly most = MOST_LETTERS) {
    db.run('CREATE TABLE IF NOT EXISTS puzzle_attempts (id INTEGER PRIMARY KEY, puzzle TEXT NOT NULL, board TEXT NOT NULL, layout TEXT NOT NULL, began_at INTEGER NOT NULL, start TEXT NOT NULL, ended_at INTEGER, ending TEXT)');
    db.run('CREATE TABLE IF NOT EXISTS puzzle_moves (attempt INTEGER NOT NULL, part INTEGER NOT NULL, content TEXT NOT NULL, PRIMARY KEY (attempt, part)) WITHOUT ROWID');
    db.run('CREATE TABLE IF NOT EXISTS puzzle_layouts (id TEXT PRIMARY KEY, puzzle TEXT NOT NULL, board TEXT NOT NULL, content TEXT NOT NULL) WITHOUT ROWID');
    this.letters = Number(db.run('SELECT coalesce(sum(length(content)), 0) AS n FROM puzzle_moves')[0]!.n);
  }

  begin({ puzzle, board, layout, began, start }: Parameters<AttemptKeep['begin']>[0], content: string): number {
    this.db.run('INSERT OR IGNORE INTO puzzle_layouts (id, puzzle, board, content) VALUES (?, ?, ?, ?)', layout, puzzle, board, content);
    return Number(this.db.run('INSERT INTO puzzle_attempts (puzzle, board, layout, began_at, start) VALUES (?, ?, ?, ?, ?) RETURNING id', puzzle, board, layout, began, JSON.stringify(start))[0]!.id);
  }
  events(attempt: number, part: number, events: readonly AttemptEvent[]) {
    const content = JSON.stringify(events);
    this.makeRoom(content.length, attempt);
    this.db.run('INSERT INTO puzzle_moves (attempt, part, content) VALUES (?, ?, ?)', attempt, part, content);
    this.letters += content.length;
  }
  end(attempt: number, at: number | null, ending: Ending) { this.db.run('UPDATE puzzle_attempts SET ended_at = ?, ending = ? WHERE id = ?', at, ending, attempt); }
  failed(error: unknown) { console.error('Couldn’t write down an attempt at a puzzle', error); }

  private makeRoom(letters: number, current: number) {
    while (this.letters + letters > this.most) {
      const oldest = this.db.run('SELECT min(id) AS id FROM puzzle_attempts')[0]?.id;
      if (typeof oldest !== 'number' || oldest >= current) return;
      this.letters -= Number(this.db.run('SELECT coalesce(sum(length(content)), 0) AS n FROM puzzle_moves WHERE attempt = ?', oldest)[0]!.n);
      this.db.run('DELETE FROM puzzle_moves WHERE attempt = ?', oldest);
      this.db.run('DELETE FROM puzzle_attempts WHERE id = ?', oldest);
    }
  }

  /** Everything, for whoever wants to look at it. */
  all(world: string, now: number): AttemptExport {
    const { db } = this, events = new Map<number, AttemptEvent[]>();
    for (const { attempt, content } of db.run('SELECT attempt, content FROM puzzle_moves ORDER BY attempt, part')) {
      const id = Number(attempt), list = events.get(id) ?? [];
      list.push(...JSON.parse(String(content)) as AttemptEvent[]);
      events.set(id, list);
    }
    const attempts = db.run('SELECT id, puzzle, board, layout, began_at, start, ended_at, ending FROM puzzle_attempts ORDER BY id').map(row => {
      const id = Number(row.id), began = Number(row.began_at), ended = row.ended_at === null ? null : Number(row.ended_at), start = JSON.parse(String(row.start)) as Note[];
      const attempt = { puzzle: String(row.puzzle), board: String(row.board), layout: String(row.layout), ending: row.ending as Attempt['ending'], start, events: events.get(id) ?? [] };
      return { id, ...attempt, began: new Date(began).toISOString(), ended: ended === null ? null : new Date(ended).toISOString(), summary: summarize({ ...attempt, began, ended }) };
    });
    return {
      world, made: new Date(now).toISOString(), letGo: (attempts[0]?.id ?? 1) - 1,
      layouts: Object.fromEntries(db.run('SELECT id, puzzle, board, content FROM puzzle_layouts').map(({ id, puzzle, board, content }) => [String(id), { puzzle: String(puzzle), board: String(board), layout: JSON.parse(String(content)) as unknown }])),
      attempts,
    };
  }
}

/** Without it the world opens all the same. */
export function openAttempts(db: Database): AttemptSave | undefined {
  try { return new AttemptSave(db); } catch (error) { console.error('Attempts at the puzzles won’t be written down', error); return undefined; }
}
