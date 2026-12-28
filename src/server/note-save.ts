// Where notes from inside the game are kept (rules/notes.ts), apart from every world. When there are too many, the oldest pictures go, and then the oldest notes.
import { MOST_TESTS, readAnswer, readNote, readTest, type Followed, type KeptNote, type MyNotes, type NoteState, type OpenTest, type Waiting } from '../rules/notes';
import type { Database, Row } from './save';

const MOST_LETTERS = 100_000_000; // several hundred notes with a picture
const AT_ONCE = 50, FOLLOWS = 20, OFTEN_MS = 45_000;
const followed = (r: Row): Followed => ({ id: Number(r.id), came: Number(r.came), text: String(r.text), state: String(r.state) as NoteState, answer: String(r.answer), made: Number(r.made), title: String(r.title ?? ''), entry: String(r.entry ?? '') });

export class NoteSave {
  private letters: number;

  constructor(private readonly db: Database, private readonly now: () => number, private readonly most = MOST_LETTERS) {
    db.run('CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, came INTEGER NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL, about TEXT NOT NULL, picture TEXT NOT NULL)');
    db.run('CREATE TABLE IF NOT EXISTS tests (id TEXT PRIMARY KEY, changed INTEGER NOT NULL, content TEXT NOT NULL)');
    db.run('CREATE TABLE IF NOT EXISTS answers (note INTEGER PRIMARY KEY, owner TEXT NOT NULL, state TEXT NOT NULL, answer TEXT NOT NULL, made INTEGER NOT NULL)');
    db.run('CREATE TABLE IF NOT EXISTS titles (note INTEGER PRIMARY KEY, title TEXT NOT NULL, entry TEXT NOT NULL)');
    db.run('CREATE TABLE IF NOT EXISTS sent_once (once TEXT PRIMARY KEY, note INTEGER NOT NULL)');
    db.run('CREATE TABLE IF NOT EXISTS moments (what TEXT PRIMARY KEY, at INTEGER NOT NULL, detail TEXT NOT NULL)');
    this.letters = Number(db.run('SELECT coalesce(sum(length(text) + length(about) + length(picture)), 0) AS n FROM notes')[0]!.n);
  }

  /** The number of the note, or null if it isn't one. */
  add(body: string): number | null {
    const note = readNote(body);
    if (!note) return null;
    // A browser that never heard back sends it again.
    const [had] = note.once ? this.db.run('SELECT note FROM sent_once WHERE once = ?', note.once) : [];
    if (had) return Number(had.note);
    const about = JSON.stringify(note.about), [row] = this.db.run('INSERT INTO notes (came, name, text, about, picture) VALUES (?, ?, ?, ?, ?) RETURNING id', this.now(), note.name, note.text, about, note.picture);
    if (note.once) this.db.run('INSERT INTO sent_once (once, note) VALUES (?, ?)', note.once, Number(row!.id));
    // Without a secret nobody could see what became of it.
    if (note.mine) this.db.run("INSERT INTO answers (note, owner, state, answer, made) VALUES (?, ?, 'sent', '', 0)", Number(row!.id), note.mine);
    this.letters += note.text.length + about.length + note.picture.length;
    while (this.letters > this.most) {
      const [old] = this.db.run("SELECT id, length(picture) AS n FROM notes WHERE picture != '' ORDER BY id LIMIT 1");
      if (old && Number(old.id) !== Number(row!.id)) { this.db.run("UPDATE notes SET picture = '' WHERE id = ?", Number(old.id)); this.letters -= Number(old.n); continue; }
      const [gone] = this.db.run('DELETE FROM notes WHERE id = (SELECT min(id) FROM notes) RETURNING id, length(text) + length(about) + length(picture) AS n');
      if (!gone) break;
      this.letters -= Number(gone.n);
      for (const table of ['answers', 'titles', 'sent_once']) this.db.run(`DELETE FROM ${table} WHERE note = ?`, Number(gone.id));
    }
    return Number(row!.id);
  }
  /** The next ones after this number, the oldest first, without their pictures. */
  after(id: number): KeptNote[] {
    return this.db.run('SELECT id, came, name, text, about, length(picture) AS drawn, owner, state FROM notes LEFT JOIN answers ON note = id WHERE id > ? ORDER BY id LIMIT ?', id, AT_ONCE)
      .map(r => ({ id: Number(r.id), came: Number(r.came), name: String(r.name), text: String(r.text), about: JSON.parse(String(r.about)) as Record<string, unknown>, picture: Number(r.drawn) > 0, device: String(r.owner ?? '').slice(0, 8), state: String(r.state ?? 'seen') as NoteState }));
  }
  /** What became of the notes of one browser, the newest first. what: the thing that it is trying, or empty. */
  mine(owner: string, what: string): MyNotes {
    if (what) this.moment('testing', what);
    return { looked: this.when('looked')?.at ?? 0, notes: this.db.run('SELECT id, came, substr(text, 1, 200) AS text, state, answer, made, title, entry FROM answers JOIN notes ON answers.note = id LEFT JOIN titles ON titles.note = id WHERE owner = ? ORDER BY id DESC LIMIT ?', owner, FOLLOWS).map(followed) };
  }
  /** For Claude. Asking is also what tells everyone that Claude looked. */
  waiting(): Waiting {
    this.moment('looked', '');
    const testing = this.when('testing');
    return { testing: testing && { at: testing.at, what: testing.detail }, notes: this.db.run("SELECT id, came, substr(text, 1, 200) AS text, state, answer, made, title, entry FROM answers JOIN notes ON answers.note = id LEFT JOIN titles ON titles.note = id WHERE state IN ('sent', 'seen', 'working') ORDER BY id LIMIT ?", AT_ONCE).map(followed) };
  }
  /** False if there is no such note. */
  answer(body: string): boolean {
    const a = readAnswer(body);
    if (!a || !this.db.run('UPDATE answers SET state = ?, answer = ?, made = ? WHERE note = ? RETURNING note', a.state, a.answer, a.made, a.id).length) return false;
    if (a.title) this.db.run('INSERT INTO titles (note, title, entry) VALUES (?, ?, ?) ON CONFLICT (note) DO UPDATE SET title = excluded.title, entry = excluded.entry', a.id, a.title, a.entry);
    return true;
  }
  private when(what: string) { const [r] = this.db.run('SELECT at, detail FROM moments WHERE what = ?', what); return r ? { at: Number(r.at), detail: String(r.detail) } : null; }
  /** Not every time, because each one is a row written. */
  private moment(what: string, detail: string) {
    const last = this.when(what), now = this.now();
    if (!last || last.detail !== detail || now - last.at > OFTEN_MS) this.db.run('INSERT INTO moments (what, at, detail) VALUES (?, ?, ?) ON CONFLICT (what) DO UPDATE SET at = excluded.at, detail = excluded.detail', what, now, detail);
  }
  /** What there is to try, the oldest first. */
  tests(): OpenTest[] { return this.db.run('SELECT changed, content FROM tests ORDER BY rowid').map(r => ({ ...JSON.parse(String(r.content)) as OpenTest, changed: Number(r.changed) })); }
  /** Puts one there, changes it or takes it away. The same again changes nothing. */
  test(body: string): boolean {
    const test = readTest(body);
    if (!test) return false;
    if ('gone' in test) { this.db.run('DELETE FROM tests WHERE id = ?', test.id); return true; }
    const there = this.tests();
    if (there.length >= MOST_TESTS && !there.some(t => t.id === test.id)) return false;
    this.db.run('INSERT INTO tests (id, changed, content) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET changed = excluded.changed, content = excluded.content WHERE content <> excluded.content', test.id, this.now(), JSON.stringify(test));
    return true;
  }
  /** In base64. */
  picture(id: number): string | null { return String(this.db.run('SELECT picture FROM notes WHERE id = ?', id)[0]?.picture ?? '') || null; }
}
