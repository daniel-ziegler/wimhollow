// Notes that people write while they play (docs/notes.md): what a browser sends and what the server accepts. The game itself never reads any of it.
import { cleanName } from './protocol';

/** Where the server takes notes, and hands them to Claude. */
export const NOTES_PATH = '/api/notes';
/** Letters: in what someone wrote, in what the page adds about the moment, and in the picture. */
export const MOST = { text: 4000, about: 16_000, picture: 700_000 } as const;
/** Notes are for the prototype and test copies. The live game's address is the only one that begins like this. */
export const takesNotes = (host: string) => !host.startsWith('wimhollow.');
/** The fingerprint (SHA-256) of the key that reads notes. The key itself is long and random, isn't in the repository, and opens nothing else. */
export const READER = '087a9603b30e6030fe4dcf466d98ed6e64d9b3e94a34c9c9035eaa7a83d854b6';

export interface Note { name: string; text: string; /** What was going on, as the page saw it. */ about: Record<string, unknown>; /** A JPEG in base64, or nothing. */ picture: string }
/** As it is handed out: with its number, and when it came. */
export interface KeptNote extends Omit<Note, 'picture'> { id: number; came: number; picture: boolean }

/** A browser can send anything, so this takes only what has the right shape. */
export function readNote(body: string): Note | null {
  if (body.length > MOST.text * 6 + MOST.about + MOST.picture + 1000) return null;
  let sent: Record<string, unknown>;
  try { const all: unknown = JSON.parse(body); if (typeof all !== 'object' || all === null) return null; sent = all as Record<string, unknown>; } catch { return null; }
  const { about, picture } = sent, name = cleanName(sent.name), text = typeof sent.text === 'string' ? sent.text.trim() : '';
  if (!name || !text || text.length > MOST.text || typeof about !== 'object' || about === null || Array.isArray(about) || JSON.stringify(about).length > MOST.about) return null;
  if (typeof picture !== 'string' || picture.length > MOST.picture || !/^[A-Za-z0-9+/]*={0,2}$/.test(picture)) return null;
  return { name, text, about: about as Record<string, unknown>, picture };
}
