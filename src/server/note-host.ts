// The Cloudflare side of notes from inside the game: one Durable Object holds them, and no world. What it does is in note-save.ts.
import { DurableObject } from 'cloudflare:workers';
import { ANSWERS_PATH, MINE, TESTS_PATH } from '../rules/notes';
import type { Env } from './index';
import { NoteSave } from './note-save';
import type { Row } from './save';

export class NoteHost extends DurableObject<Env> {
  private readonly save: NoteSave;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const { storage } = ctx;
    this.save = new NoteSave({
      run: (sql, ...values) => storage.sql.exec(sql, ...values).toArray() as Row[],
      together: work => storage.transactionSync(work),
    }, () => Date.now());
  }

  /** index.ts has already checked who may do what, and how long it is. */
  override async fetch(request: Request): Promise<Response> {
    const headers = { 'Cache-Control': 'no-store' }, { pathname, searchParams: query } = new URL(request.url);
    if (pathname === TESTS_PATH) {
      if (request.method === 'GET') return Response.json(this.save.tests(), { headers });
      const kept = this.save.test(await request.text());
      return Response.json({ kept }, { status: kept ? 200 : 400, headers });
    }
    if (pathname === ANSWERS_PATH) {
      if (request.method === 'POST') { const kept = this.save.answer(await request.text()); return Response.json({ kept }, { status: kept ? 200 : 400, headers }); }
      // index.ts lets only a browser's own secret or Claude's key come this far.
      const mine = request.headers.get(MINE);
      return Response.json(mine ? this.save.mine(mine, (query.get('testing') ?? '').slice(0, 40)) : this.save.waiting(), { headers });
    }
    if (request.method === 'POST') { const id = this.save.add(await request.text()); return Response.json({ id }, { status: id === null ? 400 : 200, headers }); }
    if (!query.has('picture')) return Response.json(this.save.after(Number(query.get('after')) || 0), { headers });
    const picture = this.save.picture(Number(query.get('picture')) || 0);
    return picture ? new Response(Uint8Array.from(atob(picture), c => c.charCodeAt(0)), { headers: { ...headers, 'Content-Type': 'image/jpeg' } }) : Response.json({ state: 'not-found' }, { status: 404, headers });
  }
}
