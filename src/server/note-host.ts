// The Cloudflare side of notes from inside the game: one Durable Object holds them, and no world. What it does is in note-save.ts.
import { DurableObject } from 'cloudflare:workers';
import { ANSWERS_PATH, MINE, TESTS_PATH } from '../rules/notes';
import { REPORT_DONE_PATH, REPORT_PICTURE_PATH, REPORTS_PATH } from '../rules/reports';
import { PLAYS_FORGET_PATH, PLAYS_PATH } from '../rules/plays';
import type { Env } from './index';
import { NoteSave } from './note-save';
import { PlaySave } from './play-save';
import { ReportSave } from './report-save';
import { CodeSave } from './code-save';
import type { Database, Row } from './save';
import { WimSave } from './wim-save';
import { WIM_PATH } from '../rules/wim-lines';
import { answerSounds, SoundSave } from './sound-save';
import { MARKS_PATH } from '../rules/marks';
import { MarkSave } from './mark-save';
import { SOUNDS_PATH } from '../rules/sound-files';

/** The network that a report comes from, as index.ts saw it. */
export const FROM = 'X-Report-From';

const TIDIES_MS = 86_400_000;

export class NoteHost extends DurableObject<Env> {
  private readonly save: NoteSave;
  private readonly db: Database;
  /** Only in the one that is named `wim`, which has no notes. */
  private wim: WimSave | undefined;
  /** Only in the one that is named `reports`, which has no notes either. */
  private reports: ReportSave | undefined;

  /** Only in the one that is named `sounds`. */
  private sounds: SoundSave | undefined;

  /** Only in the one that is named `marks`. */
  private marks: MarkSave | undefined;

  /** Only in the one that is named `plays`. */
  private plays: PlaySave | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const { storage } = ctx;
    this.db = {
      run: (sql, ...values) => storage.sql.exec(sql, ...values).toArray() as Row[],
      together: work => storage.transactionSync(work),
    };
    this.save = new NoteSave(this.db, () => Date.now());
  }

  private get playSave() { return this.plays ??= new PlaySave(this.db, () => Date.now()); }
  /** Only in the one that is named `friends`: the invite codes of friends' worlds. index.ts and the worlds call these. */
  private codes: CodeSave | undefined;
  private get codeSave() { return this.codes ??= new CodeSave(this.db, () => Date.now()); }
  async mayOpenWorld(network: string): Promise<boolean> {
    const may = this.codeSave.mayOpen(network);
    if ((await this.ctx.storage.getAlarm()) === null) { await this.ctx.storage.put('codes', true); await this.ctx.storage.setAlarm(Date.now() + TIDIES_MS); }
    return may;
  }
  addCode(code: string, world: string): boolean { return this.codeSave.add(code, world); }
  findCode(code: string): string | null { return this.codeSave.find(code); }
  dropCode(code: string) { this.codeSave.drop(code); }

  /** Once a day in the one with plays, so that what is too old goes even when nobody plays any more, and in the one with codes for the networks. */
  override async alarm() { if ((await this.ctx.storage.get('codes')) ? this.codeSave.tidy() : this.playSave.tidy()) await this.ctx.storage.setAlarm(Date.now() + TIDIES_MS); }

  /** index.ts has already checked who may do what, and how long it is. */
  override async fetch(request: Request): Promise<Response> {
    const headers = { 'Cache-Control': 'no-store' }, { pathname, searchParams: query } = new URL(request.url);
    if (pathname === WIM_PATH) {
      const wim = this.wim ??= new WimSave(this.db, () => Date.now()), kept = request.method === 'GET' || wim.write(await request.text());
      return Response.json(kept ? wim.all() : { state: 'not-kept' }, { status: kept ? 200 : 400, headers });
    }
    if (pathname === MARKS_PATH) { const marks = this.marks ??= new MarkSave(this.db, () => Date.now()), said = request.method === 'GET' ? marks.of(query.get('who') ?? '') : marks.sync(await request.text()); return Response.json(said ?? { state: 'wrong' }, { status: said ? 200 : 400, headers }); }
    if (pathname === SOUNDS_PATH) return answerSounds(this.sounds ??= new SoundSave(this.db, () => Date.now()), request);
    if (pathname === REPORT_PICTURE_PATH) {
      const reports = this.reports ??= new ReportSave(this.db, () => Date.now());
      if (request.method !== 'GET') { const kept = reports.addPicture(query.get('key') ?? '', new Uint8Array(await request.arrayBuffer())); return Response.json({ kept }, { status: kept ? 200 : 400, headers }); }
      const jpeg = reports.picture(Number(query.get('id')) || 0);
      // A stranger sent it, so a browser may show it as a picture and as nothing else.
      return jpeg === null ? Response.json({ state: 'not-found' }, { status: 404, headers }) : new Response(Uint8Array.from(atob(jpeg), c => c.charCodeAt(0)), { headers: { ...headers, 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'same-origin' } });
    }
    if (pathname === REPORTS_PATH || pathname === REPORT_DONE_PATH) {
      const reports = this.reports ??= new ReportSave(this.db, () => Date.now()), before = Number(query.get('before'));
      if (request.method === 'GET') return Response.json(reports.list(before > 0 ? before : null), { headers });
      if (pathname === REPORT_DONE_PATH) { const done = reports.done(await request.text()); return Response.json({ done }, { status: done ? 200 : 400, headers }); }
      const said = reports.add(await request.text(), request.headers.get(FROM) ?? '');
      return Response.json(said, { status: { kept: 200, wrong: 400, wait: 429 }[said.state], headers });
    }
    if (pathname === PLAYS_PATH || pathname === PLAYS_FORGET_PATH) {
      const plays = this.playSave;
      if (request.method === 'GET') {
        const lines = plays.lines(Number(query.get('days')) || 7), text = new TextEncoder();
        return new Response(new ReadableStream<Uint8Array>({ pull(to) { const next = lines.next(); if (next.done) to.close(); else to.enqueue(text.encode(next.value)); } }), { headers: { ...headers, 'Content-Type': 'application/x-ndjson' } });
      }
      if (pathname === PLAYS_FORGET_PATH) { const gone = plays.forget(await request.text()); return Response.json({ gone }, { status: gone ? 200 : 400, headers }); }
      const state = plays.add(await request.text());
      if (state === 'kept' && (await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + TIDIES_MS);
      return Response.json({ state }, { status: { kept: 200, wrong: 400, wait: 429 }[state], headers });
    }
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
