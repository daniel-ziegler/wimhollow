// The front door. Cloudflare serves scripts and pictures before this runs, so only /api/ requests get here, and the page itself (lab.ts).
import { codeIsSet, codeMatches, hasNotePass, hasPass, isAging, makeNotePass, makePassCookie, readsNotes, readsSpeeds, isKey } from './door';
import { ALPHA } from '../rules/alpha';
import { ATTEMPTS_PATH } from '../rules/attempts';
import { BOARDS_PATH } from './boards';
import { TEAM_PRINT, FRIENDS_ASKS, FRIENDS_PATH, isWorldId, newWorldId, readCode as inviteCode, type FriendsAsk } from '../rules/friends';
import { HOME, isSharedWorld } from '../rules/lands';
import { BUSY_PATH, KEY_PRINT, KNOCKS, TOGETHER } from '../rules/together';
import { ANSWERS_PATH, copyFrom, isMine, MINE, MOST, NOTE_PASS_PATH, NOTES_PATH, takesNotes, TESTS_PATH } from '../rules/notes';
import { MARKS_PATH } from '../rules/marks';
import { PLAYTEST_PATH } from '../rules/playtest';
import { MOST_PICTURE, MOST_REPORT, REPORT_DONE_PATH, REPORT_PICTURE_PATH, REPORTS_PATH } from '../rules/reports';
import { MOST_PLAY, PLAYS_FORGET_PATH, PLAYS_PATH } from '../rules/plays';
import { WIM_PATH } from '../rules/wim-lines';
import { MOST_SOUND, SOUNDS_PATH } from '../rules/sound-files';
import { MOST_IN_REPORT, SPEEDS_PATH } from '../rules/speeds';
import { randomBytes } from './friends-save';
import { HEALTH_PATH } from './health';
import { FRIENDS, type WorldHost } from './host-cloudflare';
import { page } from './lab';
import { FROM, type NoteHost } from './note-host';
import { INSIDE, type PlaytestHost } from './playtest-host';
import type { SpeedHost } from './speed-host';

export { WorldHost } from './host-cloudflare';
export { NoteHost } from './note-host';
export { PlaytestHost } from './playtest-host';
export { SpeedHost } from './speed-host';

export interface Env {
  WORLD: DurableObjectNamespace<WorldHost>;
  /** Recordings of playtests, apart from every world. */
  PLAYTESTS: DurableObjectNamespace<PlaytestHost>;
  /** Everyone's frame rates, apart from every world. */
  SPEEDS: DurableObjectNamespace<SpeedHost>;
  /** Notes that people write while they play, apart from every world. */
  NOTES: DurableObjectNamespace<NoteHost>;
  GUESSES: RateLimit;
  /** The files of the page, and the land that the build made ahead. */
  ASSETS: Fetcher;
  /** Set in the Cloudflare dashboard as a secret. Never in the repository, which is public. */
  FAMILY_CODE?: string;
  /** Also a secret, and optional: with it, characters answer live (docs/deploy.md). */
  ANTHROPIC_API_KEY?: string;
}

const answer = (status: number, body: object, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

/** Where the sound files are, apart from everything else. The live game has no NoteHost (wrangler.jsonc on `main`), so they are with the frame rates there. Whoever adds NoteHost there uploads them once more. */
const soundStore = (env: Env) => ((env.NOTES as Env['NOTES'] | undefined) ?? env.SPEEDS).getByName('sounds');

/** Limits guesses by network, because one home can use billions of IPv6 addresses. */
const network = (ip: string) => ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;

/** All that the alpha's server does beside friends' worlds: take reports and how people play, show both to whoever has the family code, and give out the sounds that the team put there. */
const IN_ALPHA = ['/api/status', '/api/enter', REPORTS_PATH, REPORT_DONE_PATH, REPORT_PICTURE_PATH, PLAYS_PATH, PLAYS_FORGET_PATH, SOUNDS_PATH];

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return page(request, env.ASSETS);
    // Whether anybody is in there, and nothing about who: a new version only goes to where people play once it says no.
    if (url.pathname === BUSY_PATH && request.method === 'GET' && !ALPHA) return (await env.GUESSES.limit({ key: 'busy' })).success ? env.WORLD.getByName(TOGETHER).fetch(request) : answer(429, { state: 'wait' });
    // The camps for several people (/?test=together): whoever has the key from the link comes in. It arrives as a protocol of the connection, so that it is in no address.
    if (url.pathname === '/api/together') {
      const [knocks, key] = (request.headers.get('Sec-WebSocket-Protocol') ?? '').split(',').map(p => p.trim());
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket' || request.headers.get('Origin') !== url.origin) return answer(403, { state: 'wrong-site' });
      if (knocks !== KNOCKS || !key || !(await isKey(key, KEY_PRINT))) return answer(401, { state: 'outside' });
      return env.WORLD.getByName(TOGETHER).fetch(request);
    }
    // Friends' worlds need no family code: an invite code opens them, and then a secret of one's own.
    if (url.pathname.startsWith(`${FRIENDS_PATH}/`)) return friends(request, env, url);
    if (url.pathname === '/api/world' && url.searchParams.has('friends')) {
      const id = url.searchParams.get('friends');
      if (!isWorldId(id) || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return answer(404, { state: 'not-found' });
      return request.headers.get('Origin') === url.origin ? env.WORLD.getByName(FRIENDS + id).fetch(request) : answer(403, { state: 'wrong-site' });
    }
    // What was answered of the list of things to try, for all of somebody's devices (rules/marks.ts). The list is on a copy without the family code, and there is nothing in it but names of things to try.
    if (url.pathname === MARKS_PATH && takesNotes(url.hostname)) {
      // Asked with GET it only tells, for `npm run lab:waiting`.
      const tells = request.method === 'GET';
      if (!tells && request.method !== 'POST') return answer(404, { state: 'not-found' });
      if (!tells && request.headers.get('Origin') !== url.origin) return answer(403, { state: 'wrong-site' });
      if (!tells && Number(request.headers.get('Content-Length') ?? Infinity) > 100_000) return answer(413, { state: 'too-long' });
      if (!(await env.GUESSES.limit({ key: `marks ${network(request.headers.get('CF-Connecting-IP') ?? 'local')}` })).success) return answer(429, { state: 'wait' });
      return env.NOTES.getByName('marks').fetch(request);
    }
    // The alpha's own Worker (wrangler.alpha.jsonc) has no other worlds and no notes, so nothing else is even asked there.
    if (ALPHA && !IN_ALPHA.includes(url.pathname)) return answer(404, { state: 'not-found' });
    const code = env.FAMILY_CODE;
    // How smoothly the team's pages run on a copy without the family code, such as `dev`. Only a page of that copy may add to it, and only Claude's key reads it.
    if (!codeIsSet(code) && url.pathname === SPEEDS_PATH && takesNotes(url.hostname)) {
      if (request.method === 'GET') return (await readsSpeeds(request.headers.get('Authorization'))) ? env.SPEEDS.getByName('all').fetch(request) : answer(401, { state: 'outside' });
      if (request.method !== 'POST') return answer(404, { state: 'not-found' });
      if (request.headers.get('Origin') !== url.origin) return answer(403, { state: 'wrong-site' });
      if (Number(request.headers.get('Content-Length') ?? Infinity) > MOST_IN_REPORT * 3) return answer(413, { state: 'too-long' });
      if (!(await env.GUESSES.limit({ key: `speeds ${network(request.headers.get('CF-Connecting-IP') ?? 'local')}` })).success) return answer(429, { state: 'wait' });
      return env.SPEEDS.getByName('all').fetch(request);
    }
    if (!codeIsSet(code)) return answer(503, { state: 'not-set-up' });
    const inside = () => hasPass(code, request.headers.get('Cookie'), Date.now());

    if (url.pathname === '/api/status' && request.method === 'GET') {
      if (!(await inside())) return answer(200, { state: 'outside' });
      // Whoever comes back now and then never has to log in again.
      return answer(200, { state: 'inside' }, isAging(request.headers.get('Cookie'), Date.now()) ? { 'Set-Cookie': await makePassCookie(code, Date.now(), url.protocol === 'https:') } : {});
    }

    // How the world is doing, without a pass, because whoever repairs it may have none. It starts the world if nobody plays, so not too often.
    if (url.pathname === HEALTH_PATH && request.method === 'GET') {
      const name = url.searchParams.get('name') ?? HOME;
      if (!isSharedWorld(name)) return answer(404, { state: 'not-found' });
      if (!(await env.GUESSES.limit({ key: 'health' })).success) return answer(429, { state: 'wait' });
      const asked = Date.now();
      try {
        const world = await (await env.WORLD.getByName(name).fetch(request)).json<{ startedAt?: number }>(), before = (world.startedAt ?? 0) - asked;
        // beforeMs: how long Cloudflare took until any of the world's own code ran, if this woke it.
        return answer(200, { ok: true, tookMs: Date.now() - asked, ...(before > 0 && { beforeMs: before }), ...world });
      }
      catch (error) { return answer(503, { ok: false, tookMs: Date.now() - asked, error: String(error).slice(0, 300) }); }
    }

    // Everyone's attempts at the puzzles, for whoever has been let in. Only reads, so opening the address by itself works too.
    if (url.pathname === ATTEMPTS_PATH && request.method === 'GET') {
      if (!(await inside())) return answer(401, { state: 'outside' });
      const name = url.searchParams.get('name') ?? HOME;
      return isSharedWorld(name) ? env.WORLD.getByName(name).fetch(request) : answer(404, { state: 'not-found' });
    }

    // Everyone's patchwork as it is saved, by numbers in place of names, read by the same people as what those who agreed send (docs/plays.md).
    if (url.pathname === BOARDS_PATH && request.method === 'GET') {
      if (!(await inside()) && !(await readsNotes(request.headers.get('Authorization')))) return answer(401, { state: 'outside' });
      const name = url.searchParams.get('name') ?? HOME, back = Number(url.searchParams.get('back') ?? 0);
      return isSharedWorld(name) && Number.isSafeInteger(back) && back >= 0 ? env.WORLD.getByName(name).fetch(request) : answer(404, { state: 'not-found' });
    }

    if (!ALPHA && url.pathname.startsWith(`${PLAYTEST_PATH}/`)) return playtest(request, env, url, await inside());

    // Sound files that can't be in the repository. Everyone who plays hears them, also alone and without the code. The family code and Claude's key put them there.
    if (url.pathname === SOUNDS_PATH) {
      // The terms of these files allow them in the game and not by themselves, so only the game's own pages get them. A browser says where it asks from. Whatever doesn't say so gets nothing, and a very old browser plays without them.
      if (request.method === 'GET') return request.headers.get('Sec-Fetch-Site') === 'same-origin' ? soundStore(env).fetch(request) : answer(404, { state: 'not-found' });
      const claude = await readsNotes(request.headers.get('Authorization'));
      if (request.method !== 'POST' || (!claude && request.headers.get('Origin') !== url.origin)) return answer(403, { state: 'wrong-site' });
      if (!claude && !(await inside())) return answer(401, { state: 'outside' });
      if (Number(request.headers.get('Content-Length') ?? Infinity) > MOST_SOUND) return answer(413, { state: 'too-long' });
      return soundStore(env).fetch(request);
    }

    // Everyone's frame rates. Reading them works by opening the address too, and for Claude with a key.
    if (url.pathname === SPEEDS_PATH && request.method === 'GET') return (await inside()) || (await readsSpeeds(request.headers.get('Authorization'))) ? env.SPEEDS.getByName('all').fetch(request) : answer(401, { state: 'outside' });

    // Notes from inside the game. Only Claude's key reads them, because they can be about what somebody made.
    if (url.pathname === NOTES_PATH && request.method === 'GET') {
      if (!takesNotes(url.hostname) || !(await readsNotes(request.headers.get('Authorization')))) return answer(404, { state: 'not-found' });
      return env.NOTES.getByName('all').fetch(request);
    }

    // Problems that players reported. Only the team reads them: whoever has the family code, and Claude with the key for notes.
    if ((url.pathname === REPORTS_PATH || url.pathname === REPORT_PICTURE_PATH) && request.method === 'GET') return (await inside()) || (await readsNotes(request.headers.get('Authorization'))) ? env.NOTES.getByName('reports').fetch(request) : answer(401, { state: 'outside' });

    // How people play the alpha, read by the same (rules/plays.ts).
    if (url.pathname === PLAYS_PATH && request.method === 'GET') return (await inside()) || (await readsNotes(request.headers.get('Authorization'))) ? env.NOTES.getByName('plays').fetch(request) : answer(401, { state: 'outside' });

    // What there is to try. Players read it, and only Claude's key changes it.
    if (url.pathname === TESTS_PATH && takesNotes(url.hostname)) {
      const claude = await readsNotes(request.headers.get('Authorization'));
      if (!claude && (request.method !== 'GET' || !(await inside()))) return answer(401, { state: 'outside' });
      if (!['GET', 'POST'].includes(request.method) || (request.method === 'POST' && Number(request.headers.get('Content-Length') ?? Infinity) > 10_000)) return answer(400, { state: 'not-found' });
      return env.NOTES.getByName('all').fetch(request);
    }

    // What became of a note: whoever wrote it reads that with the secret of their browser, and only Claude's key changes it.
    if (url.pathname === ANSWERS_PATH && takesNotes(url.hostname)) {
      const claude = await readsNotes(request.headers.get('Authorization')), mine = request.headers.get(MINE);
      if (claude ? mine !== null : request.method !== 'GET' || !isMine(mine) || !(await inside())) return answer(401, { state: 'outside' });
      if (!['GET', 'POST'].includes(request.method) || (request.method === 'POST' && Number(request.headers.get('Content-Length') ?? Infinity) > 5000)) return answer(400, { state: 'not-found' });
      return env.NOTES.getByName('all').fetch(request);
    }

    // What people wrote for Wim on the page /wim. The live game has only its own words.
    if (url.pathname === WIM_PATH && request.method === 'GET' && takesNotes(url.hostname)) return (await inside()) ? env.NOTES.getByName('wim').fetch(request) : answer(401, { state: 'outside' });

    // Comments from a test copy of this same game. Its browser has no login here, but a note pass that was given to that copy.
    const copy = url.pathname === NOTES_PATH ? copyFrom(request.headers.get('Origin'), url.hostname) : null;
    if (copy !== null) {
      const open = { 'Access-Control-Allow-Origin': `https://${copy}`, Vary: 'Origin' };
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...open, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' } });
      const said = request.method !== 'POST' ? answer(404, { state: 'not-found' }) : await hasNotePass(code, copy, request.headers.get('Authorization'), Date.now()) ? await addNote(request, env) : answer(401, { state: 'outside' });
      return new Response(said.body, { status: said.status, headers: { ...Object.fromEntries(said.headers), ...open } });
    }

    // Everything below changes something, so it must come from our own page and not another website.
    if (request.headers.get('Origin') !== url.origin) return answer(403, { state: 'wrong-site' });

    // Anyone who plays can report a problem, without the family code. So it takes little, and not often (rules/reports.ts).
    if (url.pathname === REPORTS_PATH && request.method === 'POST') {
      const from = network(request.headers.get('CF-Connecting-IP') ?? 'local');
      if (Number(request.headers.get('Content-Length') ?? Infinity) > MOST_REPORT) return answer(413, { state: 'too-long' });
      if (!(await env.GUESSES.limit({ key: `report ${from}` })).success) return answer(429, { state: 'wait' });
      return env.NOTES.getByName('reports').fetch(new Request(url, { method: 'POST', body: await request.text(), headers: { [FROM]: from } }));
    }
    // The pictures of a report, one by one after its words, so that the words arrive whatever happens to these. Only the key that the report got adds any.
    if (url.pathname === REPORT_PICTURE_PATH && request.method === 'POST') {
      if (Number(request.headers.get('Content-Length') ?? Infinity) > MOST_PICTURE) return answer(413, { state: 'too-long' });
      if (!(await env.GUESSES.limit({ key: `report picture ${network(request.headers.get('CF-Connecting-IP') ?? 'local')}` })).success) return answer(429, { state: 'wait' });
      return env.NOTES.getByName('reports').fetch(new Request(url, { method: 'POST', body: await request.arrayBuffer() }));
    }
    if (url.pathname === REPORT_DONE_PATH && request.method === 'POST') {
      if (!(await inside())) return answer(401, { state: 'outside' });
      if (Number(request.headers.get('Content-Length') ?? Infinity) > MOST_REPORT) return answer(413, { state: 'too-long' });
      return env.NOTES.getByName('reports').fetch(request);
    }

    // Whoever agreed to it sends how they play, without the family code, and can have it deleted.
    if ((url.pathname === PLAYS_PATH || url.pathname === PLAYS_FORGET_PATH) && request.method === 'POST') {
      if (Number(request.headers.get('Content-Length') ?? Infinity) > MOST_PLAY * 2) return answer(413, { state: 'too-long' });
      if (!(await env.GUESSES.limit({ key: `play ${network(request.headers.get('CF-Connecting-IP') ?? 'local')}` })).success) return answer(429, { state: 'wait' });
      return env.NOTES.getByName('plays').fetch(new Request(url, { method: 'POST', body: await request.text() }));
    }

    if (url.pathname === SPEEDS_PATH && request.method === 'POST') return (await inside()) ? env.SPEEDS.getByName('all').fetch(request) : answer(401, { state: 'outside' });

    if (url.pathname === WIM_PATH && request.method === 'POST' && takesNotes(url.hostname)) {
      if (!(await inside())) return answer(401, { state: 'outside' });
      if (Number(request.headers.get('Content-Length') ?? Infinity) > 200_000) return answer(413, { state: 'too-long' });
      return env.NOTES.getByName('wim').fetch(request);
    }

    if (url.pathname === NOTES_PATH && request.method === 'POST' && takesNotes(url.hostname)) {
      return (await inside()) ? addNote(request, env) : answer(401, { state: 'outside' });
    }
    if (url.pathname === NOTE_PASS_PATH && request.method === 'POST' && takesNotes(url.hostname)) {
      if (!(await inside())) return answer(401, { state: 'outside' });
      const wants = copyFrom(url.searchParams.get('for'), url.hostname);
      return wants === null ? answer(400, { state: 'not-a-copy' }) : answer(200, { pass: await makeNotePass(code, wants, Date.now()) });
    }

    if (url.pathname === '/api/enter' && request.method === 'POST') {
      const { success } = await env.GUESSES.limit({ key: network(request.headers.get('CF-Connecting-IP') ?? 'local') });
      if (!success) return answer(429, { state: 'wait' });
      const guess = await readCode(request);
      if (guess === null || !(await codeMatches(code, guess))) return answer(401, { state: 'wrong-code' });
      return answer(200, { state: 'inside' }, { 'Set-Cookie': await makePassCookie(code, Date.now(), url.protocol === 'https:') });
    }

    if (url.pathname === '/api/world' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      if (!(await inside())) return answer(401, { state: 'outside' });
      const name = url.searchParams.get('name') ?? HOME;
      return isSharedWorld(name) ? env.WORLD.getByName(name).fetch(request) : answer(404, { state: 'not-found' });
    }
    return answer(404, { state: 'not-found' });
  },
} satisfies ExportedHandler<Env>;

/** Opening, joining and looking after friends' worlds. The world itself decides who may do what (host-cloudflare.ts). */
async function friends(request: Request, env: Env, url: URL): Promise<Response> {
  const what = url.pathname.slice(FRIENDS_PATH.length + 1) as FriendsAsk;
  if (!FRIENDS_ASKS.includes(what) || request.method !== 'POST') return answer(404, { state: 'not-found' });
  if (request.headers.get('Origin') !== url.origin) return answer(403, { state: 'wrong-site' });
  if (Number(request.headers.get('Content-Length') ?? Infinity) > 2000) return answer(413, { state: 'wrong' });
  let asks: Record<string, unknown> | null = null;
  try { asks = await request.json(); } catch { /* not ours */ }
  if (typeof asks !== 'object' || asks === null) return answer(400, { state: 'wrong' });
  const from = network(request.headers.get('CF-Connecting-IP') ?? 'local'), codes = env.NOTES.getByName('friends');
  let id = asks.id;
  if (what === 'make') {
    // On the prototype and test copies only the team opens worlds. Whoever has their invite code can still come.
    if (!ALPHA && !(typeof asks.team === 'string' && await isKey(asks.team, TEAM_PRINT)) && !(codeIsSet(env.FAMILY_CODE) && await hasPass(env.FAMILY_CODE, request.headers.get('Cookie'), Date.now()))) return answer(401, { state: 'outside' });
    if (!(await env.GUESSES.limit({ key: `open ${from}` })).success || !(await codes.mayOpenWorld(from))) return answer(429, { state: 'wait' });
    id = newWorldId(randomBytes);
  } else if (what === 'join') {
    if (!(await env.GUESSES.limit({ key: `join ${from}` })).success) return answer(429, { state: 'wait' });
    const code = inviteCode(asks.code);
    id = code && await codes.findCode(code);
    if (!id) return answer(404, { state: 'no-world' });
  }
  if (what === 'back' && !(await env.GUESSES.limit({ key: `join ${from}` })).success) return answer(429, { state: 'wait' });
  if (!isWorldId(id)) return answer(400, { state: 'wrong' });
  // Each of these wakes the world, and a new code is written down.
  if (what !== 'make' && what !== 'join' && what !== 'back' && !(await env.GUESSES.limit({ key: `${what === 'state' ? 'look' : 'host'} ${from}` })).success) return answer(429, { state: 'wait' });
  const { status, body } = await env.WORLD.getByName(FRIENDS + id).askFriends(what, { ...asks, id });
  return answer(status, body);
}

/** Whoever calls this has checked who it is. */
async function addNote(request: Request, env: Env): Promise<Response> {
  if (!(await env.GUESSES.limit({ key: `note ${network(request.headers.get('CF-Connecting-IP') ?? 'local')}` })).success) return answer(429, { state: 'wait' });
  if (Number(request.headers.get('Content-Length') ?? Infinity) > (MOST.text + MOST.about) * 4 + MOST.picture) return answer(413, { state: 'too-long' });
  return env.NOTES.getByName('all').fetch(request);
}

/** What changes nothing. */
const PLAYTEST_READS = ['state', 'list', 'file'];
/** For recording a page needs the family code or the playtest's key. Everything else, such as reading a recording, takes the code. */
const PLAYTEST_OPEN = ['state', 'add'];
async function playtest(request: Request, env: Env, url: URL, inside: boolean): Promise<Response> {
  const what = url.pathname.slice(PLAYTEST_PATH.length + 1), key = url.searchParams.get('key');
  if (request.method !== (PLAYTEST_READS.includes(what) ? 'GET' : 'POST')) return answer(405, { state: 'not-found' });
  if (request.method === 'POST' && request.headers.get('Origin') !== url.origin) return answer(403, { state: 'wrong-site' });
  if (!inside && !(PLAYTEST_OPEN.includes(what) && key)) return PLAYTEST_OPEN.includes(what) ? answer(200, { id: null, now: Date.now() }) : answer(401, { state: 'outside' });
  url.searchParams.set(INSIDE, inside ? 'yes' : 'no');
  return env.PLAYTESTS.getByName('all').fetch(new Request(url, request));
}

async function readCode(request: Request): Promise<string | null> {
  if (Number(request.headers.get('Content-Length') ?? Infinity) > 1000) return null;
  try {
    const body: unknown = await request.json();
    const code = (body as { code?: unknown } | null)?.code;
    return typeof code === 'string' && code.length <= 200 ? code : null;
  } catch { return null; }
}
