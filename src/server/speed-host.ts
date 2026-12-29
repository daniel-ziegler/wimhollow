// The Cloudflare side of everyone's frame rates: one Durable Object holds them, and no world. What it does is in speed-save.ts. On the live game, another one of this kind has the sound files (`soundStore` in index.ts).
import { DurableObject } from 'cloudflare:workers';
import { MOST_IN_REPORT, readPeriod } from '../rules/speeds';
import type { Env } from './index';
import { SOUNDS_PATH } from '../rules/sound-files';
import type { Database, Row } from './save';
import { answerSounds, SoundSave } from './sound-save';
import { SpeedSave } from './speed-save';

export class SpeedHost extends DurableObject<Env> {
  private readonly db: Database;
  private readonly save: SpeedSave;
  /** Only in the one that is named `sounds`. */
  private sounds: SoundSave | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const { storage } = ctx;
    this.db = {
      run: (sql, ...values) => storage.sql.exec(sql, ...values).toArray() as Row[],
      together: work => storage.transactionSync(work),
    };
    this.save = new SpeedSave(this.db, () => Date.now());
  }

  /** index.ts has already checked the pass or key. */
  override async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname === SOUNDS_PATH) return answerSounds(this.sounds ??= new SoundSave(this.db, () => Date.now()), request);
    const { save } = this, fresh = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' };
    if (request.method === 'POST') {
      const kept = Number(request.headers.get('Content-Length') ?? 0) <= MOST_IN_REPORT * 3 && save.add(await request.text());
      return Response.json({ kept }, { status: kept ? 200 : 400, headers: { 'Cache-Control': 'no-store' } });
    }
    const asked = new URL(request.url).searchParams, period = readPeriod(asked.get('after'), asked.get('before'));
    if (!period) return new Response('after and before are times, such as 2026-12-28T06:11Z.', { status: 400, headers: fresh });
    if (!asked.has('all')) return new Response(save.words(period), { headers: fresh });
    const lines = save.all(period), text = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({ pull(to) { const next = lines.next(); if (next.done) to.close(); else to.enqueue(text.encode(next.value)); } });
    return new Response(body, { headers: { ...fresh, 'Content-Disposition': `attachment; filename="wimhollow-speeds-${new Date().toISOString().slice(0, 16).replace(':', '')}.jsonl"` } });
  }
}
