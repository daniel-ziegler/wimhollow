// The files of the page. Cloudflare serves nearly all of them by itself. Only the page, its version and files that this build doesn't have come here, because at the prototype's address the test pages come from the lab (rules/lab.ts).
// These pages run in the browser alone, so the lab reaches no world that anyone shares. The server behind /api is always the prototype's own.
import { ALPHA } from '../rules/alpha';
import { labOf, showsLab } from '../rules/lab';

/** It is asked twice, because once in a while it doesn't answer, such as while a new build goes online. */
const WAITS_MS = 4000, TRIES = 2, YEAR = 'public, max-age=31536000, immutable';
/** The headers of our own page that the lab's gets too, whatever its build says. */
const GUARDS = ['Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy', 'X-Robots-Tag'];

/** Our own file, or the page that says there is none. Cloudflare doesn't answer with that page by itself, because then it would never ask this Worker for the lab's files (`not_found_handling` in wrangler.jsonc). */
async function orMissing(assets: { fetch(request: Request): Promise<Response> }, request: Request): Promise<Response> {
  const found = await assets.fetch(request);
  if (found.status !== 404) return found;
  const says = await assets.fetch(new Request(new URL('/404', request.url)));
  return new Response(request.method === 'HEAD' ? null : says.body, { status: 404, headers: says.headers });
}

/** The second list of things to try (client/ui/next-ready.ts) has Chrome open its next line in the background, and only this word in the page's rules allows that. It would also let a page fetch from anywhere, so no other page gets it. */
const MAKES_READY = " 'inline-speculation-rules'", POLICY = 'Content-Security-Policy';
export async function page(request: Request, assets: { fetch(request: Request): Promise<Response> }): Promise<Response> {
  const said = await found(request, assets), url = new URL(request.url), rules = said.headers.get(POLICY);
  if (ALPHA || url.pathname !== '/' || !['rest', 'screens', 'tonight'].includes(url.searchParams.get('test') ?? '') || !rules) return said;
  const headers = new Headers(said.headers);
  headers.set(POLICY, rules.replace(/script-src [^;]*/, sources => sources + MAKES_READY));
  return new Response(said.body, { status: said.status, headers });
}

async function found(request: Request, assets: { fetch(request: Request): Promise<Response> }): Promise<Response> {
  const url = new URL(request.url), lab = labOf(url.hostname), file = url.pathname.startsWith('/assets/'), own = () => orMissing(assets, request);
  if (!lab || request.method !== 'GET' || !(file || (['/', '/version.json'].includes(url.pathname) && showsLab(url.searchParams)))) return own();
  const ours = await assets.fetch(new Request(new URL('/', url)));
  let why = '';
  for (let tries = 0; tries < TRIES; tries++) try {
    // Nothing of the visitor goes along, above all not their login.
    const there = await fetch(`https://${lab}${url.pathname}`, { redirect: 'manual', signal: AbortSignal.timeout(WAITS_MS) });
    if (there.status === 200) {
      const headers = new Headers({ 'Content-Type': there.headers.get('Content-Type') ?? 'application/octet-stream', 'Cache-Control': file ? YEAR : 'no-cache', 'X-Lab': 'yes' });
      for (const name of GUARDS) { const has = ours.headers.get(name); if (has) headers.set(name, has); }
      return new Response(there.body, { headers });
    }
    why = String(there.status);
    // Only an answer that can change is worth asking for again. A file that isn't there is the prototype's.
    if (there.status < 500 && there.status !== 429 && (file || there.status !== 404)) break;
  } catch (error) { why = String(error).slice(0, 80); }
  // Without the lab, its page is the prototype's own, and says so (client/no-lab.ts).
  const instead = await own(), headers = new Headers(instead.headers);
  why = why.replace(/[^\x20-\x7e]/g, ' ');
  headers.set('X-Lab', why);
  if (url.pathname === '/' && instead.ok) { headers.delete('ETag'); headers.delete('Content-Length'); headers.set('Cache-Control', 'no-store'); return new Response((await instead.text()).replace('</head>', `<meta name="no-lab" content="${why.replace(/[^\w .:-]/g, ' ')}"></head>`), { status: instead.status, headers }); }
  return new Response(instead.body, { status: instead.status, headers });
}
