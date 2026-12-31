// Notes that people write while they play (docs/notes.md): what a browser sends and what the server accepts. The game itself never reads any of it.
import { ALPHA } from './alpha';
import { cleanName } from './protocol';

/** Where the server takes notes, and hands them to Claude. */
export const NOTES_PATH = '/api/notes';
/** Letters: in what someone wrote, in what the page adds about the moment, and in the picture. */
export const MOST = { text: 30_000, about: 16_000, picture: 700_000 } as const;
/** Notes are for the prototype and test copies, and never for the alpha. The live game's address is the only one that begins like this. */
export const takesNotes = (host: string) => !ALPHA && !host.startsWith('wimhollow.');
/** The prototype's address for a test copy of the same game, or null for any other address. Comments from a copy go there, where Claude reads them. */
export const prototypeOf = (host: string): string | null => { const main = /^(?!prototype-wimhollow\.)[a-z0-9-]+-(wimhollow\.[a-z0-9-]+\.workers\.dev)$/.exec(host)?.[1]; return main ? `prototype-${main}` : null; };
/** The small page there that lets a copy send them. */
export const PASS_ON_PAGE = '/pass-on';
/** Where that page gets a note pass for a copy: it writes comments from that copy and does nothing else (server/door.ts). */
export const NOTE_PASS_PATH = '/api/notes/pass';
/** The test copy that a request comes from, by its Origin, if it belongs to the prototype at this address. */
export function copyFrom(origin: string | null, host: string): string | null {
  const from = /^https:\/\/([a-z0-9.-]+)$/.exec(origin ?? '')?.[1];
  return from !== undefined && prototypeOf(from) === host ? from : null;
}
/** The fingerprint (SHA-256) of the key that reads notes. The key itself is long and random, isn't in the repository, and opens nothing else but the list of what there is to try. */
export const READER = '087a9603b30e6030fe4dcf466d98ed6e64d9b3e94a34c9c9035eaa7a83d854b6';

export interface Note { name: string; text: string; /** What was going on, as the page saw it. */ about: Record<string, unknown>; /** A JPEG in base64, or nothing. */ picture: string; /** The secret of the browser that wrote it, which shows what became of it. */ mine: string; /** Its own random mark, so that the same note sent twice is kept once. */ once?: string }
/** As it is handed out: with its number, and when it came. */
export interface KeptNote extends Omit<Note, 'picture' | 'mine' | 'once'> { id: number; came: number; picture: boolean; /** The beginning of that secret: notes with the same one come from the same browser. */ device: string; state: NoteState }

/** A browser can send anything, so this takes only what has the right shape. */
export function readNote(body: string): Note | null {
  if (body.length > MOST.text * 6 + MOST.about + MOST.picture + 1000) return null;
  let sent: Record<string, unknown>;
  try { const all: unknown = JSON.parse(body); if (typeof all !== 'object' || all === null) return null; sent = all as Record<string, unknown>; } catch { return null; }
  const { about, picture } = sent, name = cleanName(sent.name), text = typeof sent.text === 'string' ? sent.text.trim() : '';
  if (!name || !text || text.length > MOST.text || typeof about !== 'object' || about === null || Array.isArray(about) || JSON.stringify(about).length > MOST.about) return null;
  if (typeof picture !== 'string' || picture.length > MOST.picture || !/^[A-Za-z0-9+/]*={0,2}$/.test(picture)) return null;
  return { name, text, about: about as Record<string, unknown>, picture, mine: isMine(sent.mine) ? sent.mine : '', once: isMine(sent.once) ? sent.once : '' };
}

/** Something that is ready to be tried. The game shows it to whoever it is for, with buttons that answer (client/ui/to-test.ts). Claude puts it there with the key. */
export interface ToTest {
  id: string; title: string; /** What to try or look for, in a sentence. */ line: string;
  /** Whether Claude is still looking for mistakes in it. */ checked: boolean;
  /** The name of the player it is for, or empty for everyone. */ who: string;
}
/** changed: when it last changed, so that an answer counts only for what was tried. */
export interface OpenTest extends ToTest { changed: number }
export const TESTS_PATH = `${NOTES_PATH}/tests`;
export const MOST_TESTS = 30;

/** What Claude sends: a test to put there, or only its id to take it away. */
export function readTest(body: string): ToTest | { id: string; gone: true } | null {
  let sent: Record<string, unknown>;
  try { const all: unknown = JSON.parse(body.slice(0, 5000)); if (typeof all !== 'object' || all === null) return null; sent = all as Record<string, unknown>; } catch { return null; }
  const { id, title, line, checked, who, gone } = sent;
  if (typeof id !== 'string' || !/^[\w-]{1,40}$/.test(id)) return null;
  if (gone === true) return { id, gone };
  if (typeof title !== 'string' || !title.trim() || title.length > 80 || typeof line !== 'string' || line.length > 300 || typeof who !== 'string' || who.length > 40) return null;
  return { id, title, line, checked: checked === true, who };
}

/** What became of a note, and what its writer sees of it (client/ui/comments.ts). The key changes it. */
export const ANSWERS_PATH = `${NOTES_PATH}/answers`;
/** The header with the browser's own secret. */
export const MINE = 'X-Notes-Of';
export const isMine = (text: unknown): text is string => typeof text === 'string' && /^[0-9a-f]{32}$/.test(text);
/** answered: nothing has to change, or it was a question. */
export const STATES = ['sent', 'seen', 'working', 'ready', 'answered'] as const;
export type NoteState = (typeof STATES)[number];
/** made: when the version with the change was built, so that a page knows whether it has it. 0 if any version will do. */
export interface NoteAnswer {
  id: number; state: NoteState; answer: string; made: number;
  /** What it is about, such as “Spear: faster dash”. Empty leaves what was there. */ title: string;
  /** The entry of the list of what to try that shows it too, so that it stands in one place only. Empty if there is none. */ entry: string;
}
export interface Followed extends NoteAnswer { came: number; text: string }
/** looked: when Claude last looked for notes, or 0. */
export interface MyNotes { looked: number; notes: Followed[] }
/** For Claude: who is trying something right now, and what still waits for an answer. */
export interface Waiting { testing: { at: number; what: string } | null; notes: Followed[] }

export function readAnswer(body: string): NoteAnswer | null {
  let sent: Record<string, unknown>;
  try { const all: unknown = JSON.parse(body.slice(0, 5000)); if (typeof all !== 'object' || all === null) return null; sent = all as Record<string, unknown>; } catch { return null; }
  const { id, state, answer, made, title = '', entry = '' } = sent, known = STATES.find(s => s === state);
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1 || !known || typeof answer !== 'string' || answer.length > 400 || typeof made !== 'number' || !(made >= 0)) return null;
  if (typeof title !== 'string' || title.length > 80 || typeof entry !== 'string' || !/^[\w-]{0,40}$/.test(entry)) return null;
  return { id, state: known, answer, made, title: title.trim(), entry };
}
