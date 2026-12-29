// What a world for friends keeps beside the world itself: its name, its invite code and who has a character in it. Plain SQLite, so tests run it without Cloudflare.
// These tables are only in such worlds. Nobody's secret is kept, only its fingerprint, so whoever reads the save can't play as anyone.
import type { Difficulty } from '../rules/features/difficulty';
import { isDifficulty } from '../rules/features/difficulty';
import { MOST_MEMBERS, type FriendsNo } from '../rules/friends';
import { isWorldName, type WorldName } from '../rules/lands';
import { nameKey } from '../rules/protocol';
import type { Database } from './save';

export interface FriendsWorld { readonly id: string; readonly title: string; readonly code: string; readonly difficulty: Difficulty; readonly world: WorldName; readonly used: number }
export interface Person { readonly key: string; readonly name: string; readonly host: boolean }

/** The fingerprint is another one in each world, so nobody can tell from two saves that somebody is in both. */
export async function fingerprint(id: string, secret: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`wimhollow friends:${id}:${secret}`)));
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
}

export const randomBytes = (many: number) => crypto.getRandomValues(new Uint8Array(many));

export class FriendsSave {
  private now: FriendsWorld | null = null;
  constructor(private readonly db: Database) {
    const [table] = db.run("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'friends_world'");
    if (!table) return;
    // The first worlds had no link for their host.
    if (!String(table.sql).includes('host_key')) db.run('ALTER TABLE friends_world ADD COLUMN host_key TEXT');
    const row = db.run('SELECT id, title, code, difficulty, world, used FROM friends_world')[0];
    if (!row) return;
    if (!isWorldName(row.world)) throw new Error(`No world ${String(row.world)}`);
    this.now = { id: String(row.id), title: String(row.title), code: String(row.code), difficulty: isDifficulty(row.difficulty) ? row.difficulty : 'normal', world: row.world, used: Number(row.used) };
  }

  /** null: nobody made this world, or it was deleted. */
  get world(): FriendsWorld | null { return this.now; }

  make(world: FriendsWorld, host: { name: string; print: string }) {
    this.db.together(() => {
      this.db.run('CREATE TABLE friends_world (id TEXT PRIMARY KEY, title TEXT NOT NULL, code TEXT NOT NULL, difficulty TEXT NOT NULL, world TEXT NOT NULL, made INTEGER NOT NULL, used INTEGER NOT NULL, host_key TEXT)');
      this.db.run('CREATE TABLE friends_people (key TEXT PRIMARY KEY, name TEXT NOT NULL, print TEXT UNIQUE, host INTEGER NOT NULL, gone INTEGER NOT NULL, came INTEGER NOT NULL)');
      this.db.run('INSERT INTO friends_world (id, title, code, difficulty, world, made, used) VALUES (?, ?, ?, ?, ?, ?, ?)', world.id, world.title, world.code, world.difficulty, world.world, world.used, world.used);
      this.db.run('INSERT INTO friends_people (key, name, print, host, gone, came) VALUES (?, ?, ?, 1, 0, ?)', nameKey(host.name), host.name, host.print, world.used);
    });
    this.now = world;
  }

  /** Whoever comes with the code. A browser that was here before gets its own character, whatever name it says now. A name that is taken stays with its owner. */
  join(code: string, name: string, print: string, now: number): Person | FriendsNo {
    if (code !== this.now?.code) return 'no-world';
    // Whoever was removed has only the old code. With the new one, somebody wants them back.
    this.db.run('UPDATE friends_people SET gone = 0 WHERE print = ?', print);
    const own = this.person(print);
    if (own) return own;
    const key = nameKey(name), [row] = this.db.run('SELECT print FROM friends_people WHERE key = ?', key);
    if (row && row.print !== null) return 'name-taken';
    // Also someone who was removed: whoever has the new code is wanted back.
    if (row) this.db.run('UPDATE friends_people SET print = ?, gone = 0 WHERE key = ?', print, key);
    // Whoever was removed leaves their place to others, or a stranger with a leaked code could fill the world for good.
    else if (Number(this.db.run('SELECT count(*) AS n FROM friends_people WHERE gone = 0')[0]!.n) >= MOST_MEMBERS) return 'too-many';
    else this.db.run('INSERT INTO friends_people (key, name, print, host, gone, came) VALUES (?, ?, ?, 0, 0, ?)', key, name, print, now);
    return this.person(print)!;
  }

  /** Who comes with this secret, unless they were removed. */
  person(print: string): Person | null {
    const row = this.db.run('SELECT key, name, host FROM friends_people WHERE print = ? AND gone = 0', print)[0];
    return row ? { key: String(row.key), name: String(row.name), host: Number(row.host) === 1 } : null;
  }
  people(): Person[] { return this.db.run('SELECT key, name, host FROM friends_people WHERE gone = 0 ORDER BY host DESC, came, key').map(row => ({ key: String(row.key), name: String(row.name), host: Number(row.host) === 1 })); }

  /** Never the host. Their character and its name stay theirs. */
  remove(name: string): boolean { return this.db.run('UPDATE friends_people SET gone = 1 WHERE key = ? AND host = 0 AND gone = 0 RETURNING key', nameKey(name)).length > 0; }
  /** For someone with a new device: whoever next brings the code and this name gets the character. */
  again(name: string): boolean { return this.db.run('UPDATE friends_people SET print = NULL WHERE key = ? AND host = 0 AND gone = 0 RETURNING key', nameKey(name)).length > 0; }

  /** The fingerprint of the key in the host's own link. One link at a time. */
  set key(print: string) { this.db.run('UPDATE friends_world SET host_key = ?', print); }
  /** Whoever brings that key is the host from now on, and the browser that was it no longer is. */
  back(key: string, print: string): Person | null {
    if (this.db.run('SELECT host_key FROM friends_world')[0]?.host_key !== key) return null;
    this.db.together(() => {
      // They may have joined as somebody new meanwhile. One browser is one person, so that character is free for whoever joins with its name.
      this.db.run('UPDATE friends_people SET print = NULL WHERE print = ? AND host = 0', print);
      this.db.run('UPDATE friends_people SET print = ? WHERE host = 1', print);
    });
    return this.person(print);
  }

  renew(code: string) { this.db.run('UPDATE friends_world SET code = ?', code); this.change({ code }); }
  set difficulty(difficulty: Difficulty) { this.db.run('UPDATE friends_world SET difficulty = ?', difficulty); this.change({ difficulty }); }
  visited(used: number) { this.db.run('UPDATE friends_world SET used = ?', used); this.change({ used }); }
  /** The tables are gone with the whole save. */
  forget() { this.now = null; }
  private change(what: Partial<FriendsWorld>) { if (this.now) this.now = { ...this.now, ...what }; }
}
