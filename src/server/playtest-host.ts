// The Cloudflare side of recording playtests: one Durable Object holds all recordings, and no world. What it does is in playtest-save.ts.
import { DurableObject } from 'cloudflare:workers';
import { MOST_IN_PART, PLAYTEST_PATH } from '../rules/playtest';
import type { Env } from './index';
import { PlaytestSave } from './playtest-save';
import type { Row } from './save';

/** What index.ts adds to a request: whether they have the family code. */
export const INSIDE = 'inside';

export class PlaytestHost extends DurableObject<Env> {
  private readonly save: PlaytestSave;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const { storage } = ctx;
    this.save = new PlaytestSave({
      run: (sql, ...values) => storage.sql.exec(sql, ...values).toArray() as Row[],
      together: work => storage.transactionSync(work),
    }, () => Date.now(), () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''));
  }

  /** index.ts has already checked who may do what. */
  override async fetch(request: Request): Promise<Response> {
    const { save } = this, { pathname, searchParams: query } = new URL(request.url), what = pathname.slice(PLAYTEST_PATH.length + 1), inside = query.get(INSIDE) === 'yes';
    const answer = (body: object, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
    switch (what) {
      case 'state': return answer(save.state(inside, query.get('key')));
      case 'add': return answer(save.add(inside, query, await limited(request)));
      case 'start': save.start(); return answer(save.list());
      case 'stop': save.stop(); return answer(save.list());
      case 'mark': return answer({ kept: save.mark(Number(query.get('at'))) });
      case 'delete': save.delete(Number(query.get('id'))); return answer(save.list());
      case 'list': return answer(save.list());
      case 'file': {
        const lines = save.file(Number(query.get('id'))), first = lines.next(), text = new TextEncoder();
        if (first.done) return answer({ state: 'not-found' }, 404);
        const day = new Date(save.list().past.concat(save.list().on ?? []).find(p => p.id === Number(query.get('id')))?.started ?? Date.now()).toISOString().slice(0, 16).replace(':', '');
        const body = new ReadableStream<Uint8Array>({
          start(to) { to.enqueue(text.encode(first.value)); },
          pull(to) { const next = lines.next(); if (next.done) to.close(); else to.enqueue(text.encode(next.value)); },
        });
        return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="wimhollow-playtest-${day}.txt"`, 'Cache-Control': 'no-store' } });
      }
      default: return answer({ state: 'not-found' }, 404);
    }
  }
}

/** The text of a request, or nothing if it is too long. */
async function limited(request: Request): Promise<string> {
  if (Number(request.headers.get('Content-Length') ?? Infinity) > MOST_IN_PART) return '';
  const text = await request.text();
  return text.length > MOST_IN_PART ? '' : text;
}
