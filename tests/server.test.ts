// Runs the real server on Cloudflare's own engine, on this computer, and talks to it like browsers do.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';
import { build } from 'vite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import WebSocket from 'ws';
import { RESET_WORD, RETURN_WORD } from '../src/rules/features/testing';
import { MOST_FRIENDS } from '../src/rules/friends';
import { HOME, WORLDS } from '../src/rules/lands';
import { CLOSE, type ClientMessage, type ServerMessage } from '../src/rules/protocol';

const PORT = 8790, SITE = `http://localhost:${PORT}`, CODE = 'code only for this test';
const folder = mkdtempSync(path(tmpdir(), 'wimhollow-'));
let server: ChildProcess | undefined;

async function start() {
  server = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--port', String(PORT), '--persist-to', folder, '--env-file', path(folder, 'vars')],
    { stdio: 'ignore', detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(`${SITE}/api/status`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error('The server did not start');
}
/** Ends it without warning, like a crash. */
async function crash() {
  if (server?.pid) { const gone = new Promise(r => server!.once('exit', r)); process.kill(-server.pid, 'SIGKILL'); await gone; }
  server = undefined;
}
// It builds the whole game first. On GitHub, beside other tests, that and the start took 145 seconds when nothing was wrong.
beforeAll(async () => { writeFileSync(path(folder, 'vars'), `FAMILY_CODE="${CODE}"\n`); process.env.FEW_LANDS = '1'; await build({ logLevel: 'error' }); await start(); }, 420_000);
afterAll(async () => { await crash(); rmSync(folder, { recursive: true, force: true }); });

const enter = (code: string, origin = SITE) => fetch(`${SITE}/api/enter`, { method: 'POST', body: JSON.stringify({ code }), headers: { Origin: origin } });
const connect = (cookie: string, origin = SITE, world = '') => new WebSocket(`ws://localhost:${PORT}/api/world${world}`, { headers: { Cookie: cookie, Origin: origin } });
const refusedWith = (socket: WebSocket) => new Promise(done => { socket.on('unexpected-response', (_, r) => done(r.statusCode)); socket.on('open', () => done('open')); socket.on('error', () => {}); });

async function join(name: string, cookie: string, world?: string) {
  const heard: ServerMessage[] = [], socket = connect(cookie, SITE, world);
  let check = () => {};
  socket.on('message', data => { heard.push(JSON.parse(String(data))); check(); });
  const wait = <T extends ServerMessage['t']>(t: T, ok: (m: Extract<ServerMessage, { t: T }>) => boolean = () => true) =>
    new Promise<Extract<ServerMessage, { t: T }>>((done, fail) => {
      const timer = setTimeout(() => fail(new Error(`${name} never heard ${t}`)), 5000);
      check = () => { const m = heard.find(h => h.t === t && ok(h as never)); if (m) { clearTimeout(timer); done(m as never); } };
      check();
    });
  await new Promise((done, fail) => { socket.on('open', done); socket.on('error', fail); });
  const say = (m: ClientMessage) => socket.send(JSON.stringify(m));
  say({ t: 'hello', name });
  return { say, wait, socket, welcome: await wait('welcome') };
}

it('keeps strangers out, lets the family share a world, and remembers it after a crash', async () => {
  expect((await fetch(SITE)).headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
  expect((await enter('wrong code entirely')).status).toBe(401);
  expect((await enter(CODE, 'https://elsewhere.example')).status).toBe(403);
  expect(await refusedWith(connect(''))).toBe(401);

  expect((await fetch(`${SITE}/api/notes/tests`)).status).toBe(401);
  for (const method of ['GET', 'POST']) expect((await fetch(`${SITE}/api/wim`, { method, headers: { Origin: SITE }, ...(method === 'POST' && { body: '{}' }) })).status).toBe(401);
  // Notes: nobody writes one without the code, and not even the code reads them.
  const note = (cookie = '') => fetch(`${SITE}/api/notes`, { method: 'POST', headers: { Origin: SITE, Cookie: cookie }, body: JSON.stringify({ name: 'Ada', text: 'It stuttered', about: {}, picture: '' }) });
  expect((await note()).status).toBe(401);
  const entered = await enter(CODE);
  expect(entered.status).toBe(200);
  const cookie = entered.headers.get('Set-Cookie')!.split(';')[0]!;
  expect(entered.headers.get('Set-Cookie')).toMatch(/HttpOnly; SameSite=Strict/);
  expect(await (await note(cookie)).json()).toEqual({ id: 1 });
  // Sent again because the answer never came back, it is still one note.
  const twice = () => fetch(`${SITE}/api/notes`, { method: 'POST', headers: { Origin: SITE, Cookie: cookie }, body: JSON.stringify({ name: 'Ada', text: 'It stuttered', about: {}, picture: '', once: 'c'.repeat(32) }) }).then(r => r.json());
  expect([await twice(), await twice()]).toEqual([{ id: 2 }, { id: 2 }]);
  expect((await fetch(`${SITE}/api/notes`, { headers: { Cookie: cookie } })).status).toBe(404);
  expect((await fetch(`${SITE}/api/notes/tests`, { method: 'POST', headers: { Origin: SITE, Cookie: cookie }, body: JSON.stringify({ id: 'x', title: 'X', line: '', checked: true, who: '' }) })).status).toBe(401);
  expect((await fetch(`${SITE}/api/notes`, { headers: { Cookie: cookie, Authorization: `Bearer ${'0'.repeat(64)}` } })).status).toBe(404);
  expect((await fetch(`${SITE}/api/speed?all`, { headers: { Authorization: `Bearer ${'0'.repeat(64)}` } })).status).toBe(401);
  // What became of a note shows only to the browser that wrote it, and only the key changes it.
  const answers = (headers: Record<string, string>, body?: string) => fetch(`${SITE}/api/notes/answers`, { method: body ? 'POST' : 'GET', headers: { Origin: SITE, Cookie: cookie, ...headers }, ...(body && { body }) });
  const [hers, his] = ['a'.repeat(32), 'b'.repeat(32)];
  await fetch(`${SITE}/api/notes`, { method: 'POST', headers: { Origin: SITE, Cookie: cookie }, body: JSON.stringify({ name: 'Ada', text: 'Too slow', about: {}, picture: '', mine: hers }) });
  expect(await (await answers({ 'X-Notes-Of': hers })).json()).toMatchObject({ notes: [{ id: 3, text: 'Too slow', state: 'sent' }] });
  expect(await (await answers({ 'X-Notes-Of': his })).json()).toMatchObject({ notes: [] });
  expect((await answers({ 'X-Notes-Of': hers, Cookie: '' })).status).toBe(401);
  expect((await answers({})).status).toBe(401);
  expect((await answers({ 'X-Notes-Of': hers }, JSON.stringify({ id: 3, state: 'ready', answer: '', made: 0 }))).status).toBe(401);
  expect(await refusedWith(connect(cookie, 'https://elsewhere.example'))).toBe(403);

  const [ada, ben] = [await join('Ada', cookie), await join('Ben', cookie)];
  expect(ben.welcome.players).toHaveLength(2);
  const first = ada.welcome.players.find(p => p.id === ada.welcome.you)!;
  ada.say({ t: 'walk', seq: 2, moves: [{ dx: 1, dz: 0 }, { dx: 1, dz: 0 }] });
  await ben.wait('tick', m => m.moved.some(([id, x]) => id === ada.welcome.you && x > first.x + 0.2));
  ada.say({ t: 'place', kind: 'lantern', x: Math.floor(first.x) + 1, z: Math.floor(first.z) });
  const { object } = await ben.wait('placed');

  // The plain address is the one world, with its land and its bags, and links with its name lead to the same place.
  expect(ada.welcome).toMatchObject({ wild: { land: WORLDS[HOME] }, adventure: {} });
  const dee = await join('Dee', cookie, `?name=${HOME}`);
  expect(dee.welcome.players.map(p => p.name)).toEqual(['Ada', 'Ben', 'Dee']);
  dee.say({ t: 'ask', feature: 'testing', ask: { give: 'branch' } });
  await dee.wait('bag', m => m.bag.branch === 1);
  dee.socket.close();

  // The forest is another world: nobody from this one is in it, and it has no bags.
  const cy = await join('Cy', cookie, '?name=forest');
  expect(cy.welcome).toMatchObject({ players: [{ name: 'Cy' }], objects: [], wild: { land: 'forest-1' } });
  expect(cy.welcome).not.toHaveProperty('adventure');
  expect(await refusedWith(connect(cookie, SITE, '?name=nowhere'))).toBe(404);
  cy.socket.close();

  // The first valley still opens with a save of its own.
  const eve = await join('Eve', cookie, '?name=main');
  expect(eve.welcome).toMatchObject({ players: [{ name: 'Eve' }], objects: [] });
  expect(eve.welcome).not.toHaveProperty('wild');
  eve.socket.close();

  const dropped = new Promise(done => ben.socket.on('close', done));
  await crash();
  await dropped;
  await start();
  const again = await join('Ben', cookie);
  expect(again.welcome.objects).toEqual([object]);
  expect(again.welcome.players).toHaveLength(1);
  const later = await join('Dee', cookie, `?name=${HOME}`);
  expect(later.welcome.adventure!.bag).toEqual({ branch: 1 });

  // A reset empties the world for everyone, also for whoever is in it, and it stays that way after a crash.
  const out = Promise.all([later, again].map(({ socket }) => new Promise(done => socket.on('close', done))));
  later.say({ t: 'ask', feature: 'testing', ask: { world: RESET_WORD } });
  expect(await out).toEqual([CLOSE.fresh, CLOSE.fresh]);
  const fresh = await join('Dee', cookie);
  expect(fresh.welcome).toMatchObject({ players: [{ name: 'Dee' }], objects: [], adventure: { bag: {}, recipes: { length: ada.welcome.adventure!.recipes.length } } });
  await crash();
  await start();
  const still = await join('Ben', cookie);
  expect(still.welcome).toMatchObject({ players: [{ name: 'Ben' }], objects: [], adventure: { bag: {}, recipes: { length: ada.welcome.adventure!.recipes.length } } });

  // The world from before can come back, on this engine too, and it stays.
  const gone = new Promise(done => still.socket.on('close', done));
  still.say({ t: 'ask', feature: 'testing', ask: { world: RETURN_WORD } });
  expect(await gone).toBe(CLOSE.fresh);
  await crash();
  await start();
  const returned = await join('Dee', cookie);
  expect(returned.welcome).toMatchObject({ objects: [object], adventure: { bag: { branch: 1 } } });
  returned.socket.close();
}, 90_000); // The server starts three more times in here and makes the world's large land each time.

it('opens a world for friends only to those with its code, as nobody but themselves', async () => {
  const cookie = (await enter(CODE)).headers.get('Set-Cookie')!.split(';')[0]!, [ada, ben, eve] = ['a', 'b', 'e'].map(letter => letter.repeat(64)) as [string, string, string];
  const ask = async (what: string, asks: object, headers: Record<string, string> = {}) => { const r = await fetch(`${SITE}/api/friends/${what}`, { method: 'POST', headers: { Origin: SITE, ...headers }, body: JSON.stringify(asks) }); return { status: r.status, ...await r.json() as { state: string; id: string; code: string; name: string; people: object[] } }; };
  /** What the server says to whoever comes with this secret: the welcome, or the number it closes with. */
  const visit = (id: string, secret?: string, name = 'Ada') => new Promise<{ socket: WebSocket; said: Extract<ServerMessage, { t: 'welcome' }> | number }>(done => {
    const socket = connect('', SITE, `?friends=${id}`);
    socket.on('open', () => socket.send(JSON.stringify({ t: 'hello', name, secret })));
    socket.on('message', data => { const m = JSON.parse(String(data)) as ServerMessage; if (m.t === 'welcome') done({ socket, said: m }); });
    socket.on('close', said => done({ socket, said })); socket.on('error', () => {});
  });
  const closed = (socket: WebSocket) => new Promise(done => socket.on('close', done)), names = (said: unknown) => (said as { players: { name: string }[] }).players.map(p => p.name);
  const plan = { title: 'Ours', name: 'Ada', difficulty: 'hard', secret: ada, key: '9'.repeat(64) };
  // On this Worker only the family opens one, and never from another website.
  expect((await ask('make', plan)).status).toBe(401);
  expect((await ask('make', plan, { Cookie: cookie, Origin: 'https://elsewhere.example' })).status).toBe(403);
  const { id, code } = await ask('make', plan, { Cookie: cookie });

  expect((await ask('join', { code: 'AAAA-AAAA', name: 'Eve', secret: eve })).state).toBe('no-world');
  expect((await ask('join', { code, name: 'ada', secret: eve })).state).toBe('name-taken');
  for (const what of ['state', 'renew', 'delete', 'remove']) expect((await ask(what, { id, name: 'Ada', secret: eve })).status).toBe(403);
  // The world's own number isn't enough, and nor is a name.
  expect([(await visit(id, eve)).said, (await visit(id)).said, (await visit('0'.repeat(32), ada)).said]).toEqual([CLOSE.removed, CLOSE.badMessage, CLOSE.gone]);
  expect(await ask('join', { code: code.toLowerCase(), name: 'Ben', secret: ben })).toMatchObject({ state: 'done', id, name: 'Ben' });
  for (const what of ['renew', 'delete', 'remove', 'difficulty']) expect((await ask(what, { id, name: 'Ada', difficulty: 'easy', secret: ben })).status).toBe(403);
  expect(await ask('state', { id, secret: ben })).toMatchObject({ code: null });

  // Whoever comes is who the secret says, not who they say.
  const hers = await visit(id, ada), his = await visit(id, ben, 'Ada');
  expect(names(his.said)).toEqual(['Ada', 'Ben']);
  // Nobody hands out items here.
  his.socket.send(JSON.stringify({ t: 'ask', feature: 'testing', ask: { give: 'branch' } }));
  // Whoever comes when the world is full waits outside.
  const more = await Promise.all(Array.from({ length: MOST_FRIENDS - 1 }, async (_, i) => { const own = (i + 16).toString(16).padStart(64, '0'); expect((await ask('join', { code, name: `Guest ${i}`, secret: own }, { 'CF-Connecting-IP': `10.0.${i}.1` })).state).toBe('done'); return own; }));
  const late = more.pop()!, others = await Promise.all(more.map(own => visit(id, own)));
  expect(others.filter(o => typeof o.said === 'number')).toEqual([]);
  expect((await visit(id, late)).said).toBe(CLOSE.full);
  for (const { socket } of others) socket.close();

  const out = closed(his.socket), after = await ask('remove', { id, name: 'Ben', secret: ada });
  expect(await out).toBe(CLOSE.removed);
  expect(after.code).not.toBe(code);
  expect([(await visit(id, ben)).said, (await ask('join', { code, name: 'Ben', secret: ben })).state]).toEqual([CLOSE.removed, 'no-world']);
  await ask('join', { code: after.code, name: 'Ben', secret: ben });

  // It is still there after a crash, without its host.
  hers.socket.terminate();
  await crash(); await start();
  const back = await visit(id, ben);
  expect(back.said).toMatchObject({ wild: { land: WORLDS[HOME] }, adventure: { bag: {} } });
  expect(names(back.said)).toEqual(['Ben']);

  // The host lost what their browser kept, and comes back with their link. Nobody else becomes the host.
  const moved = '7'.repeat(64);
  expect((await ask('back', { id, key: '8'.repeat(64), secret: ben })).status).toBe(403);
  expect((await ask('key', { id, key: '8'.repeat(64), secret: ben })).status).toBe(403);
  expect(await ask('back', { id, key: plan.key, secret: moved })).toMatchObject({ state: 'done', name: 'Ada' });
  expect((await ask('delete', { id, secret: ada })).status).toBe(403);

  const end = closed(back.socket);
  expect((await ask('delete', { id, secret: moved })).status).toBe(200);
  expect(await end).toBe(CLOSE.gone);
  expect([(await visit(id, ada)).said, (await ask('join', { code: after.code, name: 'Ben', secret: ben })).state]).toEqual([CLOSE.gone, 'no-world']);
}, 90_000);

it('stops someone guessing codes', async () => {
  let status = 0;
  // 20 are allowed in each minute of the clock, so when a minute ends in between, 40 can all get through.
  for (let i = 0; i < 60 && status !== 429; i++) status = (await enter(`guess number ${i}`)).status;
  expect(status).toBe(429);
});
