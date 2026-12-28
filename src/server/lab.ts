// The files of the page. Cloudflare serves nearly all of them by itself. Only the page, its version and files that this build doesn't have come here, because at the prototype's address the test pages come from the lab (rules/lab.ts).
// These pages run in the browser alone, so the lab reaches no world that anyone shares. The server behind /api is always the prototype's own.
import { labOf, showsLab } from '../rules/lab';

const WAITS_MS = 4000, YEAR = 'public, max-age=31536000, immutable';
/** The headers of our own page that the lab's gets too, whatever its build says. */
const GUARDS = ['Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy', 'X-Robots-Tag'];

export async function page(request: Request, assets: { fetch(request: Request): Promise<Response> }): Promise<Response> {
  const url = new URL(request.url), lab = labOf(url.hostname), file = url.pathname.startsWith('/assets/'), own = () => assets.fetch(request);
  if (!lab || request.method !== 'GET' || !(file || (['/', '/version.json'].includes(url.pathname) && showsLab(url.searchParams)))) return own();
  const ours = await assets.fetch(new Request(new URL('/', url)));
  let why: string;
  try {
    // Nothing of the visitor goes along, above all not their login.
    const there = await fetch(`https://${lab}${url.pathname}`, { redirect: 'manual', signal: AbortSignal.timeout(WAITS_MS) });
    if (there.status === 200) {
      const headers = new Headers({ 'Content-Type': there.headers.get('Content-Type') ?? 'application/octet-stream', 'Cache-Control': file ? YEAR : 'no-cache', 'X-Lab': 'yes' });
      for (const name of GUARDS) { const has = ours.headers.get(name); if (has) headers.set(name, has); }
      return new Response(there.body, { headers });
    }
    why = String(there.status);
  } catch (error) { why = String(error).slice(0, 80); }
  // Without the lab, its page is the prototype's own.
  const instead = await own(), headers = new Headers(instead.headers);
  headers.set('X-Lab', why.replace(/[^\x20-\x7e]/g, ' '));
  return new Response(instead.body, { status: instead.status, headers });
}
