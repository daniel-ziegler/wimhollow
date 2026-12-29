// The worlds of one's own that this browser keeps, in its IndexedDB. The front screen lists, makes and deletes them here, and solo.ts plays one.
// A world is one entry in `worlds` and many in `rows`. Whatever is written goes in together or not at all.
import type { Note } from '../../rules/adventure';
import { HOME, type WorldName } from '../../rules/lands';
import type { Picks } from '../../rules/features/look';
import { ALPHA } from '../../rules/alpha';
import { AS_ALPHA } from '../address';
import { realTime } from '../pace';
import { FORMAT } from './keep';

export interface SoloWorld {
  id: string;
  /** What the player calls it. */
  title: string;
  world: WorldName;
  /** When it was made and last played, in milliseconds since 1970, and how long it was played in all. */
  made: number; played: number; spent: number;
  /** Whatever the front screen wants to keep with it, such as the difficulty. `look` is what the player last picked. */
  about: Record<string, unknown>;
}
/** With what only this folder needs. */
export interface Entry extends SoloWorld {
  format: number;
  /** How far its time of day is ahead of the clock. */
  ahead: number;
  /** The page that has it open. Another one's writes are refused. */
  holder: string;
  /** The notes of the rules that it began with (adventure.ts), and begins with again after a reset. */
  notes: Record<string, Note>;
}
/** A copy from before something changed all of a world. */
interface Copy { id: string; at: number; why: string; build: string; entry: Entry; rows: [string, string][] }

export type Why = 'full' | 'blocked' | 'gone' | 'elsewhere' | 'newer';
const WORDS: Record<Why, string> = {
  full: 'Your browser has no room left for the game to save. Free some space on this device, then try again.',
  blocked: 'Your browser doesn’t let the game save. Some private windows do that, and so does blocking cookies or website data. Allow them for this page, then try again.',
  gone: 'This world isn’t in this browser. It may have been deleted, or made in another browser.',
  elsewhere: 'This world is open in another tab or window.',
  newer: 'This world was last played in a newer version of the game than this page.',
};
/** Why something about a saved world didn't work. The message is for the player. */
export class NoSaving extends Error { constructor(readonly why: Why, options?: ErrorOptions) { super(WORDS[why], options); } }

/** Never change this: worlds are kept under it. */
const NAME = 'wimhollow-solo', VERSION = 1;
const nameOf = (error: unknown) => (error as { name?: string } | null)?.name ?? '';
const inWords = (error: unknown) => (error instanceof NoSaving ? error : new NoSaving(nameOf(error) === 'QuotaExceededError' ? 'full' : nameOf(error) === 'VersionError' ? 'newer' : 'blocked', { cause: error }));

let opening: Promise<IDBDatabase> | null = null;
export function database(): Promise<IDBDatabase> {
  return opening ??= new Promise<IDBDatabase>((done, fail) => {
    const asked = indexedDB.open(NAME, VERSION);
    asked.onupgradeneeded = () => { const db = asked.result; db.createObjectStore('worlds', { keyPath: 'id' }); db.createObjectStore('rows'); db.createObjectStore('copies', { keyPath: 'id' }); };
    asked.onsuccess = () => {
      const db = asked.result, over = () => { opening = null; };
      // Browsers close it by themselves now and then, and the next one asks again.
      db.onclose = over; db.onversionchange = () => { db.close(); over(); };
      done(db);
    };
    asked.onerror = () => fail(asked.error);
  }).catch((error: unknown) => { opening = null; throw error; });
}

/** Does all of the work or none of it. The work must ask for everything at once or in answer to something it asked. */
async function together<T>(mode: IDBTransactionMode, work: (tx: IDBTransaction, stop: (why: Why) => void) => { result: T }): Promise<T> {
  try {
    let db = await database(), tx: IDBTransaction;
    try { tx = db.transaction(['worlds', 'rows', 'copies'], mode); } catch { opening = null; db = await database(); tx = db.transaction(['worlds', 'rows', 'copies'], mode); }
    return await run(tx, work);
  } catch (error) { throw inWords(error); }
}
function run<T>(tx: IDBTransaction, work: (tx: IDBTransaction, stop: (why: Why) => void) => { result: T }): Promise<T> {
  return new Promise<T>((done, fail) => {
    let stopped: NoSaving | null = null;
    const stop = (why: Why) => { stopped = new NoSaving(why); tx.abort(); };
    tx.onabort = () => fail(stopped ?? tx.error ?? new Error('The browser gave up'));
    const answer = work(tx, stop);
    tx.oncomplete = () => done(answer.result);
  });
}
const rowsOf = (id: string) => IDBKeyRange.bound([id], [id, []]);
function entryIn(tx: IDBTransaction, id: string, use: (entry: Entry | undefined) => void) { const asked = tx.objectStore('worlds').get(id) as IDBRequest<Entry | undefined>; asked.onsuccess = () => use(asked.result); }
const forOutside = ({ id, title, world, made, played, spent, about }: Entry): SoloWorld => ({ id, title, world, made, played, spent, about });
const newId = () => [...crypto.getRandomValues(new Uint8Array(8))].map(n => n.toString(16).padStart(2, '0')).join('');

// ---- for the front screen. All of these throw NoSaving when they can't. ----
/** The one played last comes first. */
export async function listWorlds(): Promise<SoloWorld[]> {
  const all = await together('readonly', tx => tx.objectStore('worlds').getAll() as IDBRequest<Entry[]>);
  return all.map(forOutside).sort((a, b) => b.played - a.played);
}
/** What a world has before anyone was in it. */
export const firstRows = (notes: Record<string, Note>) => new Map(Object.entries(notes).map(([key, note]) => [`note ${key}`, JSON.stringify(note)]));
/** notes: what the rules shall find in it from the beginning, such as the difficulty. */
export async function makeWorld({ title, about = {}, notes = {} }: { title: string; about?: Record<string, unknown>; notes?: Record<string, Note> }): Promise<SoloWorld> {
  const now = realTime(), entry: Entry = { id: newId(), title, world: HOME, made: now, played: now, spent: 0, about, format: FORMAT, ahead: 0, holder: '', notes };
  await together('readwrite', tx => { tx.objectStore('worlds').add(entry); for (const [key, text] of firstRows(notes)) tx.objectStore('rows').put(text, [entry.id, key]); return { result: null }; });
  return forOutside(entry);
}
/** What `about` doesn't name stays as it is. */
export async function changeWorld(id: string, { title, about }: { title?: string; about?: Record<string, unknown> }): Promise<void> {
  await together('readwrite', (tx, stop) => {
    entryIn(tx, id, entry => { if (entry) tx.objectStore('worlds').put({ ...entry, ...(title !== undefined && { title }), ...(about && { about: { ...entry.about, ...about } }) }); else stop('gone'); });
    return { result: null };
  });
}
/** For good, with its copy. A page that has it open notices and stops. */
export async function deleteWorld(id: string): Promise<void> {
  await together('readwrite', tx => { tx.objectStore('worlds').delete(id); tx.objectStore('rows').delete(rowsOf(id)); tx.objectStore('copies').delete(id); return { result: null }; });
}
/** Where a world opens. */
export const addressOf = (id: string) => `/?solo=${encodeURIComponent(id)}${AS_ALPHA && !ALPHA ? '&alpha' : ''}`;

// ---- for solo.ts ----
/** Two tabs can't both play one world. Whoever opens it last has it, as with the same name on a server, and the other one saves and stops. */
const calls = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(NAME);
type Call = { comes: string; holder: string } | { left: string };
const ANSWERS_WITHIN = 1500;
export function whenWanted(id: string, holder: string, leave: () => Promise<void>) {
  calls?.addEventListener('message', ({ data }: MessageEvent<Call>) => { if ('comes' in data && data.comes === id && data.holder !== holder) void leave().finally(() => calls.postMessage({ left: id } satisfies Call)); });
}
/** Held for as long as the page is there, so that others know whether anyone has the world open. A page that is gone can't answer. */
const lockOf = (id: string) => `${NAME}:${id}`;
export function stayHere(id: string) { void navigator.locks?.request(lockOf(id), { mode: 'shared' }, () => new Promise<void>(() => {})).catch(() => {}); }
async function isOpen(id: string) { try { return (await navigator.locks.query()).held?.some(l => l.name === lockOf(id)) ?? true; } catch { return true; } }
/** Gives the other tab time to save. One that is asleep saved when it was put away. */
function askOthers(id: string, holder: string) {
  return new Promise<void>(done => {
    if (!calls) { done(); return; }
    const over = () => { clearTimeout(timer); calls.removeEventListener('message', hear); done(); };
    const hear = ({ data }: MessageEvent<Call>) => { if ('left' in data && data.left === id) over(); };
    const timer = setTimeout(over, ANSWERS_WITHIN);
    calls.addEventListener('message', hear);
    calls.postMessage({ comes: id, holder } satisfies Call);
  });
}
export interface Opened { entry: Entry; rows: [string, string][] }
/** From now on only this page can save it. */
export async function takeWorld(id: string, holder: string): Promise<Opened> {
  const before = await together('readonly', tx => tx.objectStore('worlds').get(id) as IDBRequest<Entry | undefined>);
  if (!before) throw new NoSaving('gone');
  if (before.holder && before.holder !== holder && await isOpen(id)) await askOthers(id, holder);
  return together('readwrite', (tx, stop) => {
    const answer = { result: { rows: [] } as unknown as Opened };
    entryIn(tx, id, entry => {
      if (!entry) { stop('gone'); return; }
      answer.result.entry = { ...entry, holder };
      tx.objectStore('worlds').put(answer.result.entry);
      const keys = tx.objectStore('rows').getAllKeys(rowsOf(id)), texts = tx.objectStore('rows').getAll(rowsOf(id));
      texts.onsuccess = () => { answer.result.rows = keys.result.map((key, i) => [(key as [string, string])[1], texts.result[i] as string]); };
    });
    return answer;
  });
}
export type Changed = Partial<Pick<Entry, 'played' | 'spent' | 'ahead' | 'format'>>;
/** Everything that changed, together. Refused when another page has the world by now, or it was deleted. */
export async function writeWorld(id: string, holder: string, rows: ReadonlyMap<string, string | null>, changed: Changed, look?: Picks): Promise<void> {
  await together('readwrite', (tx, stop) => {
    entryIn(tx, id, entry => {
      if (!entry || entry.holder !== holder) { stop(entry ? 'elsewhere' : 'gone'); return; }
      tx.objectStore('worlds').put({ ...entry, ...changed, ...(look && { about: { ...entry.about, look } }) });
      const store = tx.objectStore('rows');
      for (const [key, text] of rows) if (text === null) store.delete([id, key]); else store.put(text, [id, key]);
    });
    return { result: null };
  });
}
/** The same while the page goes away. Nobody waits for an answer then, so the browser is told that this is all, and gets nothing but the rows. Only for a page that still had the world a moment ago. */
export function writeAtLast(db: IDBDatabase, id: string, rows: ReadonlyMap<string, string | null>) {
  const tx = db.transaction('rows', 'readwrite'), store = tx.objectStore('rows');
  for (const [key, text] of rows) if (text === null) store.delete([id, key]); else store.put(text, [id, key]);
  tx.commit();
}
/** Keeps a copy of the whole world as it is saved now, in place of the one before. */
export async function copyWorld({ entry, rows }: Opened, why: string): Promise<void> {
  await together('readwrite', tx => { tx.objectStore('copies').put({ id: entry.id, at: realTime(), why, build: __BUILD__, entry, rows } satisfies Copy); return { result: null }; });
}
/** Swaps the world with its copy, so doing it twice changes nothing. Whoever has it open has to load it again. Says whether there was one. */
export async function bringBackCopy(id: string): Promise<boolean> {
  return together('readwrite', (tx, stop) => {
    const answer = { result: false }, copy = tx.objectStore('copies').get(id) as IDBRequest<Copy | undefined>;
    copy.onsuccess = () => entryIn(tx, id, entry => {
      const old = copy.result;
      if (!entry) { stop('gone'); return; }
      if (!old) return;
      answer.result = true;
      const store = tx.objectStore('rows'), keys = store.getAllKeys(rowsOf(id)), texts = store.getAll(rowsOf(id));
      texts.onsuccess = () => {
        const rows = keys.result.map((key, i): [string, string] => [(key as [string, string])[1], texts.result[i] as string]);
        tx.objectStore('copies').put({ id, at: realTime(), why: 'Swapped', build: __BUILD__, entry, rows } satisfies Copy);
        store.delete(rowsOf(id));
        for (const [key, text] of old.rows) store.put(text, [id, key]);
        tx.objectStore('worlds').put({ ...old.entry, title: entry.title, about: entry.about, played: realTime(), holder: '' });
      };
    });
    return answer;
  });
}
