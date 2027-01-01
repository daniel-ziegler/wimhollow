// The test pages at the prototype's address come from another build. If this breaks, the game's own page breaks with it.
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { LAB, labOf, listOf } from '../src/rules/lab';
import { page } from '../src/server/lab';

const home = 'wimhollow.someone.workers.dev', at = `https://prototype-${home}`;
const assets = { fetch: async (request: Request) => new Response(`own ${new URL(request.url).pathname}`, { headers: { 'Content-Security-Policy': "connect-src 'self'" } }) };
const ask = async (url: string, init?: RequestInit) => { const said = await page(new Request(url, init), assets); return { text: await said.text(), guard: said.headers.get('Content-Security-Policy') }; };
afterEach(() => { vi.unstubAllGlobals(); });

it('test pages show the lab, the game never does, and without the lab they still open', async () => {
  const asked: [string, RequestInit][] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => { asked.push([url, init]); return new Response('lab', { headers: { 'Content-Security-Policy': 'loose', 'Set-Cookie': 'a=b' } }); });
  for (const path of ['/?test=feel', '/version.json?test', '/assets/only-there.js']) expect(await ask(at + path, { headers: { Cookie: 'secret' } })).toEqual({ text: 'lab', guard: "connect-src 'self'" });
  expect(asked.map(([url]) => url)).toEqual(['/', '/version.json', '/assets/only-there.js'].map(path => `https://${LAB}-${home}${path}`));
  // Nobody's login leaves the prototype.
  expect(asked.some(([, init]) => 'headers' in init)).toBe(false);

  asked.length = 0;
  for (const url of [`${at}/`, `${at}/?alone`, `${at}/version.json`, `${at}/?test=feel&own`, `${at}/?test=tray&upstairs`, `https://${home}/?test=feel`, `https://some-branch-${home}/?test=feel`]) expect((await ask(url)).text).toMatch(/^own/);
  expect(asked).toEqual([]);
  expect(labOf(`${LAB}-${home}`)).toBeNull();
  // Old links lead to the one list, and never on from there.
  expect([`${LAB}-${home}`, `prototype-${home}`, `dev-${home}`, `some-branch-${home}`, home].map(listOf)).toEqual([`dev-${home}`, `dev-${home}`, null, null, null]);

  for (const broken of [async () => new Response('error code: 1042', { status: 404 }), async () => { throw new Error('gone'); }]) { vi.stubGlobal('fetch', broken); expect((await ask(`${at}/?test=feel`)).text).toBe('own /'); }
});

it('only the second list may have its next page made ready, because that also allows fetching from anywhere', async () => {
  const strict = /Content-Security-Policy: (.*)/.exec(readFileSync('public/_headers', 'utf8'))![1]!, word = "'inline-speculation-rules'";
  const files = { fetch: async () => new Response('own', { headers: { 'Content-Security-Policy': strict } }) }, guard = async (url: string) => (await page(new Request(url), files)).headers.get('Content-Security-Policy');
  expect(strict).toContain("script-src 'self';");
  expect(strict).not.toContain(word);
  for (const lab of [async () => new Response('lab', { headers: { 'Content-Security-Policy': 'loose' } }), async () => { throw new Error('gone'); }]) {
    vi.stubGlobal('fetch', lab);
    for (const url of [`${at}/`, `${at}/?alone`, `${at}/?test=feel`, `${at}/?test=rest2`, `${at}/?item=rest`, `${at}/404?test=rest`, `${at}/version.json?test=rest`, `https://${home}/`]) expect(await guard(url), url).toBe(strict);
    for (const url of [`${at}/?test=rest`, `${at}/?test=rest&item=cave`, `${at}/?test=rest&own`]) expect(await guard(url), url).toBe(strict.replace("script-src 'self'", `script-src 'self' ${word}`));
  }
});

it('Cloudflare asks the Worker for files that only the lab has', () => {
  // With its own page for missing files, Cloudflare answers 404 by itself, and no test page starts.
  expect(readFileSync('wrangler.jsonc', 'utf8')).toMatch(/"not_found_handling": "none"/);
});
