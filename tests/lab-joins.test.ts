// The lab: a page that couldn't get it says so, and the lists of what is new join without a conflict and without losing a line.
import { afterEach, expect, it, vi } from 'vitest';
import { page } from '../src/server/lab';
// @ts-expect-error a script without types
import { joinLists } from '../scripts/lab/join-list.mjs';

afterEach(() => { vi.unstubAllGlobals(); });
const own = { fetch: async (request: Request) => new Response(new URL(request.url).pathname === '/' ? '<head></head>own' : 'own', { headers: { ETag: 'x' } }) }, open = (path: string) => page(new Request(`https://prototype-wimhollow.example.workers.dev${path}`), own);
it('asks the lab again when it doesn’t answer, and says so if it never does', async () => {
  const lab = vi.fn().mockRejectedValueOnce(new Error('slow')).mockResolvedValue(new Response('lab'));
  vi.stubGlobal('fetch', lab);
  expect([await (await open('/?test=feel')).text(), lab.mock.calls.length]).toEqual(['lab', 2]);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 503 })));
  const instead = await open('/?test=feel');
  expect([await instead.text(), instead.headers.get('X-Lab'), instead.headers.get('Cache-Control')]).toEqual(['<head><meta name="no-lab" content="503"></head>own', '503', 'no-store']);
  expect(await (await open('/')).text()).toBe('<head></head>own');
});
it('joins the lists of what is new entry by entry', () => {
  const list = (...lines: string[]) => ['const A = [', ...lines, '];', ''].join('\n'), e = (id: string, round = 0, line = '') => `  { id: '${id}',${round ? ` round: ${round},` : ''} line: '${line}' },`;
  const { text, clean } = joinLists(list(e('a'), e('b'), e('gone')), list(e('mine'), e('a', 1, 'mine'), e('b'), e('gone')), list(e('theirs'), e('a', 2, 'theirs'), e('b', 0, 'new')));
  expect([text, clean]).toEqual([list(e('theirs'), e('a', 2, 'theirs'), e('mine'), e('b', 0, 'new')), true]);
  // One that is asked about again moves up as it did there, and a remark stays above its entry.
  const again = joinLists(list(e('a'), '  // About b.', e('b'), e('c')), list(e('mine'), e('a'), '  // About b.', e('b'), e('c')), list(e('c', 1), e('a'), '  // About b.', e('b')));
  expect([again.text, again.clean]).toEqual([list(e('c', 1), e('mine'), e('a'), '  // About b.', e('b')), true]);
  // What was answered here isn't asked again because the other side changed its line, only for a new round.
  const answered = (id: string) => e(id).replace(' },', ", old: true, said: 'Feels good' },"), kept = joinLists(list(e('b')), list(answered('a'), answered('b')), list(e('a', 0, 'theirs'), e('b', 1)));
  expect([kept.text, kept.clean]).toEqual([list(answered('a'), e('b', 1)), true]);
});
