// Where notes from inside the game are kept (rules/notes.ts), apart from every world. When there are too many, the oldest go.
import { readNote, type KeptNote } from '../rules/notes';
import type { Database } from './save';

const MOST_LETTERS = 100_000_000; // several hundred notes with a picture
const AT_ONCE = 50;

export class NoteSave {
  private letters: number;

  constructor(private readonly db: Database, private readonly now: () => number, private readonly most = MOST_LETTERS) {
    db.run('CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, came INTEGER NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL, about TEXT NOT NULL, picture TEXT NOT NULL)');
    this.letters = Number(db.run('SELECT coalesce(sum(length(text) + length(about) + length(picture)), 0) AS n FROM notes')[0]!.n);
  }

  /** The number of the note, or null if it isn't one. */
  add(body: string): number | null {
    const note = readNote(body);
    if (!note) return null;
    const about = JSON.stringify(note.about), [row] = this.db.run('INSERT INTO notes (came, name, text, about, picture) VALUES (?, ?, ?, ?, ?) RETURNING id', this.now(), note.name, note.text, about, note.picture);
    this.letters += note.text.length + about.length + note.picture.length;
    while (this.letters > this.most) {
      const [gone] = this.db.run('DELETE FROM notes WHERE id = (SELECT min(id) FROM notes) RETURNING length(text) + length(about) + length(picture) AS n');
      if (!gone) break;
      this.letters -= Number(gone.n);
    }
    return Number(row!.id);
  }
  /** The next ones after this number, the oldest first, without their pictures. */
  after(id: number): KeptNote[] {
    return this.db.run('SELECT id, came, name, text, about, length(picture) AS drawn FROM notes WHERE id > ? ORDER BY id LIMIT ?', id, AT_ONCE)
      .map(r => ({ id: Number(r.id), came: Number(r.came), name: String(r.name), text: String(r.text), about: JSON.parse(String(r.about)) as Record<string, unknown>, picture: Number(r.drawn) > 0 }));
  }
  /** In base64. */
  picture(id: number): string | null { return String(this.db.run('SELECT picture FROM notes WHERE id = ?', id)[0]?.picture ?? '') || null; }
}
