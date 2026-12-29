// Worlds for friends, as this browser knows them (docs/guide/friends.md): which ones it has been in, and the secret that makes its characters its own.
// The worlds themselves are on the server. A browser that loses the secret needs its host's help to get back in ("New device" in the menu).
import { FRIENDS_PATH, isSecret, isWorldId, newSecret, showCode, type FriendsAsk, type FriendsNo, type FriendsState } from '../rules/friends';
import type { Difficulty } from '../rules/features/difficulty';
import { START } from './address';
import { kept } from './ui/pane';

/** One world, as the front screen lists it. name: who they are in it. */
export interface Friend { readonly id: string; readonly title: string; readonly name: string; readonly host: boolean; readonly played: number }

/** Never change these: people's worlds are found by them. */
const LIST = 'friends', SECRET = 'friends-secret', NAME = 'friends-name';
const WORDS: Record<FriendsNo, string> = {
  'no-world': 'No world has that code. Your friend may have a newer one.',
  'name-taken': 'Someone in that world has this name already. Pick another. If it’s you on a new device, ask your host to press “New device” beside your name first.',
  'too-many': 'That world has no room for another character.',
  wait: 'That was a lot of tries. Wait a little, then try again.',
  'not-yours': 'You have no character in that world any more. Ask your friend for a new code.',
  wrong: 'That didn’t work. Load the page again, then try once more.',
  outside: 'On the prototype, only the team opens worlds. Enter the family code at the plain address first, then come back here.',
};
export class FriendsError extends Error { constructor(readonly why: FriendsNo | 'unreachable') { super(why === 'unreachable' ? 'The server can’t be reached. Check your connection, then try again.' : WORDS[why]); } }

let made = '';
/** One for all worlds of this browser. The server keeps only fingerprints of it, another one for each world. */
function secret(): string {
  const had = kept.read<string>(SECRET);
  if (isSecret(had)) return had;
  if (!made) { made = newSecret(many => crypto.getRandomValues(new Uint8Array(many))); kept.write(SECRET, made); }
  return made;
}
/** Whether they could come back tomorrow. */
export const remembers = () => { secret(); return isSecret(kept.read(SECRET)); };

async function ask<T extends object>(what: FriendsAsk, asks: object): Promise<T> {
  let answer: { state?: string } & T;
  try {
    const response = await fetch(`${FRIENDS_PATH}/${what}`, { method: 'POST', body: JSON.stringify({ ...asks, secret: secret() }), headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(30_000) });
    answer = await response.json() as { state?: string } & T;
  } catch { throw new FriendsError('unreachable'); }
  if (answer.state === 'done') return answer;
  throw new FriendsError(answer.state && Object.hasOwn(WORDS, answer.state) ? answer.state as FriendsNo : 'wrong');
}

const read = (): Friend[] => { const all = kept.read<Friend[]>(LIST); return Array.isArray(all) ? all.filter(f => isWorldId(f?.id)) : []; };
const write = (all: Friend[]) => kept.write(LIST, all);
function remember(friend: Friend) { write([friend, ...read().filter(f => f.id !== friend.id)]); return friend; }

export const friends = {
  /** The one played last comes first. */
  list: () => read().sort((a, b) => b.played - a.played),
  find: (id: string) => read().find(f => f.id === id) ?? null,
  get name() { const name = kept.read<string>(NAME); return typeof name === 'string' ? name : ''; },
  async make(title: string, name: string, difficulty: Difficulty): Promise<{ friend: Friend; code: string }> {
    const world = await ask<{ id: string; title: string; name: string; code: string }>('make', { title, name, difficulty });
    kept.write(NAME, name);
    return { friend: remember({ id: world.id, title: world.title, name: world.name, host: true, played: Date.now() }), code: world.code };
  },
  async join(code: string, name: string): Promise<Friend> {
    const world = await ask<{ id: string; title: string; name: string; host: boolean }>('join', { code, name });
    kept.write(NAME, name);
    return remember({ id: world.id, title: world.title, name: world.name, host: world.host, played: Date.now() });
  },
  played(id: string) { const friend = friends.find(id); if (friend) remember({ ...friend, played: Date.now() }); },
  /** Only takes it off this browser's list. */
  forget(id: string) { write(read().filter(f => f.id !== id)); },
  /** For everyone, by its host. One that is gone already is fine too. */
  async delete(id: string) { try { await ask('delete', { id }); } catch (error) { if (!(error instanceof FriendsError && error.why === 'no-world')) throw error; } friends.forget(id); },
  /** What the host does. state: only asks. */
  look: (id: string, what: 'state' | 'remove' | 'again' | 'renew' | 'difficulty', more: { name?: string; difficulty?: Difficulty } = {}) => ask<FriendsState>(what, { id, ...more }),
  /** What Connection says to come in. */
  secret,
};
/** What people send each other. The code is behind a #, which browsers never send to a server. */
export const inviteLink = (code: string) => `${location.origin}${START}#join=${showCode(code)}`;
/** The code that this page was opened with, once. */
export function invited(): string {
  const code = /^#join=([\w-]{1,20})$/.exec(location.hash)?.[1] ?? '';
  if (code) history.replaceState(null, '', location.pathname + location.search);
  return code;
}
export async function copy(text: string): Promise<boolean> { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
