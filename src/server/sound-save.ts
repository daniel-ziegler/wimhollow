// The sound files that the team put on the server (rules/sound-files.ts), apart from every world. The last few of each stay, so that an older one can come back.
import { isMp3, isSoundFile, MOST_SOUND, type SoundList } from '../rules/sound-files';
import type { Database } from './save';

const KEEPS = 4;

export class SoundSave {
  constructor(private readonly db: Database, private readonly now: () => number) {
    db.run('CREATE TABLE IF NOT EXISTS sound_files (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL, mp3 TEXT NOT NULL, at INTEGER NOT NULL)');
  }
  list(): SoundList {
    return Object.fromEntries(this.db.run('SELECT id, max(n) AS n FROM sound_files GROUP BY id').filter(r => isSoundFile(r.id)).map(r => [r.id, Number(r.n)]));
  }
  /** As base64, or null. */
  file(n: number): string | null { const mp3 = this.db.run('SELECT mp3 FROM sound_files WHERE n = ?', n)[0]?.mp3; return typeof mp3 === 'string' ? mp3 : null; }
  add(id: string | null, bytes: Uint8Array): boolean {
    if (!isSoundFile(id) || bytes.length > MOST_SOUND || !isMp3(bytes)) return false;
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    this.db.together(() => {
      this.db.run('INSERT INTO sound_files (id, mp3, at) VALUES (?, ?, ?)', id, btoa(text), this.now());
      this.db.run('DELETE FROM sound_files WHERE id = ? AND n NOT IN (SELECT n FROM sound_files WHERE id = ? ORDER BY n DESC LIMIT ?)', id, id, KEEPS);
    });
    return true;
  }
}

/** What the Durable Object that is named `sounds` answers. index.ts has already checked who asks. */
export async function answerSounds(sounds: SoundSave, request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams, headers = { 'Cache-Control': 'no-store' };
  if (request.method === 'POST') { const kept = sounds.add(query.get('id'), new Uint8Array(await request.arrayBuffer())); return Response.json(kept ? sounds.list() : { state: 'not-kept' }, { status: kept ? 200 : 400, headers }); }
  if (!query.has('n')) return Response.json(sounds.list(), { headers });
  // A number never gets another sound, so a browser asks for each only once.
  const mp3 = sounds.file(Number(query.get('n')) || 0);
  return mp3 === null ? Response.json({ state: 'not-found' }, { status: 404, headers }) : new Response(Uint8Array.from(atob(mp3), c => c.charCodeAt(0)), { headers: { 'Cache-Control': 'private, max-age=31536000, immutable', 'Content-Type': 'audio/mpeg', 'Cross-Origin-Resource-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff' } });
}
