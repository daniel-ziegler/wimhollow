// The Cloudflare side of everyone's frame rates: one Durable Object holds them, and no world. What it does is in speed-save.ts.
import { DurableObject } from 'cloudflare:workers';
import { MOST_IN_REPORT } from '../rules/speeds';
import type { Env } from './index';
import type { Row } from './save';
import { SpeedSave } from './speed-save';

export class SpeedHost extends DurableObject<Env> {
  private readonly save: SpeedSave;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const { storage } = ctx;
    this.save = new SpeedSave({
      run: (sql, ...values) => storage.sql.exec(sql, ...values).toArray() as Row[],
      together: work => storage.transactionSync(work),
    }, () => Date.now());
  }

  /** index.ts has already checked the pass. */
  override async fetch(request: Request): Promise<Response> {
    const { save } = this, fresh = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' };
    if (request.method === 'POST') {
      const kept = Number(request.headers.get('Content-Length') ?? 0) <= MOST_IN_REPORT * 3 && save.add(await request.text());
      return Response.json({ kept }, { status: kept ? 200 : 400, headers: { 'Cache-Control': 'no-store' } });
    }
    if (!new URL(request.url).searchParams.has('all')) return new Response(save.words(), { headers: fresh });
    const lines = save.all(), text = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({ pull(to) { const next = lines.next(); if (next.done) to.close(); else to.enqueue(text.encode(next.value)); } });
    return new Response(body, { headers: { ...fresh, 'Content-Disposition': `attachment; filename="wimhollow-speeds-${new Date().toISOString().slice(0, 16).replace(':', '')}.jsonl"` } });
  }
}
