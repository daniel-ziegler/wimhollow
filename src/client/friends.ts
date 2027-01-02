// Worlds for friends, as this browser knows them (docs/guide/friends.md): which ones it has been in, and the secret that makes its characters its own.
// The worlds themselves are on the server. A browser that loses the secret needs its host's help to get back in ("New device" in the menu).
import { FRIENDS_PATH, isSecret, isWorldId, newSecret, showCode, type FriendsAsk, type FriendsNo, type FriendsState } from '../rules/friends';
import type { Difficulty } from '../rules/features/difficulty';
import { START } from './address';
import { kept } from './ui/pane';

/** One world, as the front screen lists it. name: who they are in it. */
export interface Friend { readonly id: string; readonly title: string; readonly name: string; readonly host: boolean; readonly played: number; /** The host's: what makes another browser the host. */ readonly key?: string }

/** Never change these: people's worlds are found by them. */
const LIST = 'friends', TEAM = 'friends-team', SECRET = 'friends-secret', NAME = 'friends-name';
const WORDS: Record<FriendsNo, string> = {
  'no-world': 'No world has that code. Your friend may have a newer one.',
  'name-taken': 'Someone in that world has this name already. Pick another. If it’s you on a new device, ask your host to press “New device” beside your name first.',
  'too-many': 'That world has no room for another character.',
  wait: 'That was a lot of tries. Wait a little, then try again.',
  'not-yours': 'You have no character in that world any more. Ask your friend for a new code.',
  'wrong-link': 'This host link doesn’t fit any more. The host may have made a newer one, or deleted the world.',
  wrong: 'That didn’t work. Load the page again, then try once more.',
  outside: 'On the prototype, only the team opens worlds. Enter the family code first.',
};
export class FriendsError extends Error { constructor(readonly why: FriendsNo | 'unreachable') { super(why === 'unreachable' ? 'The server can’t be reached. Check your connection, then try again.' : WORDS[why]); } }

const random = () => newSecret(many => crypto.getRandomValues(new Uint8Array(many)));
let made = '';
/** One for all worlds of this browser. The server keeps only fingerprints of it, another one for each world. */
function secret(): string {
  const had = kept.read<string>(SECRET);
  if (isSecret(had)) return had;
  if (!made) { made = random(); kept.write(SECRET, made); }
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

/** Cloudflare puts a world to sleep again after about 10 seconds without anybody. */
const AWAKE_MS = 8000;
let woken = { id: '', at: 0 };
export const friends = {
  /** Lets a world that may be asleep get up just before somebody comes in, so that they wait less. */
  wake(id: string) { const now = performance.now(); if (woken.id === id && now - woken.at < AWAKE_MS) return; woken = { id, at: now }; void ask('state', { id }).catch(() => { /* coming in says what is wrong */ }); },
  /** The one played last comes first. */
  list: () => read().sort((a, b) => b.played - a.played),
  find: (id: string) => read().find(f => f.id === id) ?? null,
  get name() { const name = kept.read<string>(NAME); return typeof name === 'string' ? name : ''; },
  async make(title: string, name: string, difficulty: Difficulty): Promise<{ friend: Friend; code: string }> {
    const key = random(), world = await ask<{ id: string; title: string; name: string; code: string }>('make', { title, name, difficulty, key, team: kept.read<string>(TEAM) });
    kept.write(NAME, name);
    return { friend: remember({ id: world.id, title: world.title, name: world.name, host: true, played: Date.now(), key }), code: world.code };
  },
  /** With the host's own link, in a browser that isn't the host's yet. */
  async back({ id, key }: HostLink): Promise<Friend> {
    const world = await ask<{ id: string; title: string; name: string }>('back', { id, key });
    return remember({ id: world.id, title: world.title, name: world.name, host: true, played: Date.now(), key });
  },
  /** The host's own link. Whoever has none yet, because their world is older than the links, gets one. */
  async hostLink(id: string): Promise<string> {
    const friend = friends.find(id);
    if (friend?.key) return hostLink({ id, key: friend.key });
    const key = random();
    await ask('key', { id, key });
    if (friend) remember({ ...friend, key });
    return hostLink({ id, key });
  },
  async join(code: string, name: string): Promise<Friend> {
    const world = await ask<{ id: string; title: string; name: string; host: boolean }>('join', { code, name });
    kept.write(NAME, name);
    return remember({ ...friends.find(world.id), id: world.id, title: world.title, name: world.name, host: world.host, played: Date.now() });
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
export interface HostLink { readonly id: string; readonly key: string }
export const hostLink = ({ id, key }: HostLink) => `${location.origin}${START}#host=${id}-${key}`;
/** The host's own link, if this page was opened with it, once. */
export function returning(): HostLink | null {
  const [, id, key] = /^#host=([0-9a-f]{32})-([0-9a-f]{64})$/.exec(location.hash) ?? [];
  if (!id || !key) return null;
  history.replaceState(null, '', location.pathname + location.search);
  return { id, key };
}
/** Whether this page was opened with the link for trying this version. Its key opens worlds without the family code, and this browser keeps it. */
export function byTeam(): boolean {
  const key = /^#team=([0-9a-f]{64})$/.exec(location.hash)?.[1];
  if (!key) return false;
  kept.write(TEAM, key); history.replaceState(null, '', location.pathname + location.search);
  return true;
}
export const hasTeamKey = () => isSecret(kept.read(TEAM));
/** The code that this page was opened with. It stays in the address until `inviteUsed`, so that somebody who reloads while the game loads is still invited. */
export const invited = () => /^#join=([\w-]{1,20})$/.exec(location.hash)?.[1] ?? '';
export const inviteUsed = () => { if (invited()) history.replaceState(null, '', location.pathname + location.search); };
export async function copy(text: string): Promise<boolean> { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
