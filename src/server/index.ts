// The front door. Pages and scripts are served by Cloudflare before this runs, so only /api/ requests get here.
import { codeIsSet, codeMatches, hasPass, makePassCookie } from './door';
import { ATTEMPTS_PATH } from '../rules/attempts';
import { HOME, isWorldName } from '../rules/lands';
import type { WorldHost } from './host-cloudflare';

export { WorldHost } from './host-cloudflare';

export interface Env {
  WORLD: DurableObjectNamespace<WorldHost>;
  GUESSES: RateLimit;
  /** Set in the Cloudflare dashboard as a secret. Never in the repository, which is public. */
  FAMILY_CODE?: string;
}

const answer = (status: number, body: object, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

/** Limits guesses by network, because one home can use billions of IPv6 addresses. */
const network = (ip: string) => ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    const code = env.FAMILY_CODE;
    if (!codeIsSet(code)) return answer(503, { state: 'not-set-up' });
    const inside = () => hasPass(code, request.headers.get('Cookie'), Date.now());

    if (url.pathname === '/api/status' && request.method === 'GET')
      return answer(200, { state: (await inside()) ? 'inside' : 'outside' });

    // Everyone's attempts at the puzzles, for whoever has been let in. Only reads, so opening the address by itself works too.
    if (url.pathname === ATTEMPTS_PATH && request.method === 'GET') {
      if (!(await inside())) return answer(401, { state: 'outside' });
      const name = url.searchParams.get('name') ?? HOME;
      return isWorldName(name) ? env.WORLD.getByName(name).fetch(request) : answer(404, { state: 'not-found' });
    }

    // Everything below changes something, so it must come from our own page and not another website.
    if (request.headers.get('Origin') !== url.origin) return answer(403, { state: 'wrong-site' });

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
      return isWorldName(name) ? env.WORLD.getByName(name).fetch(request) : answer(404, { state: 'not-found' });
    }
    return answer(404, { state: 'not-found' });
  },
} satisfies ExportedHandler<Env>;

async function readCode(request: Request): Promise<string | null> {
  if (Number(request.headers.get('Content-Length') ?? Infinity) > 1000) return null;
  try {
    const body: unknown = await request.json();
    const code = (body as { code?: unknown } | null)?.code;
    return typeof code === 'string' && code.length <= 200 ? code : null;
  } catch { return null; }
}
