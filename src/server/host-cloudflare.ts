// The Cloudflare side: one Durable Object holds the world. It is the only copy, so everyone always meets in it.
// To move to another host, replace this file and index.ts.
import { DurableObject } from 'cloudflare:workers';
import { STEP_MS } from '../rules/config';
import { valley } from '../rules/map';
import type { Env } from './index';
import { Room } from './room';
import { Save, type Row } from './save';

export class WorldHost extends DurableObject<Env> {
  private readonly room: Room;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const { storage } = ctx;
    const save = new Save({
      run: (sql, ...values) => storage.sql.exec(sql, ...values).toArray() as Row[],
      together: work => storage.transactionSync(work),
    });
    this.room = new Room(valley(), save, () => Date.now());
  }

  /** index.ts has already checked the pass. Nothing else can reach this. */
  override async fetch(): Promise<Response> {
    const { 0: browser, 1: server } = new WebSocketPair();
    // Plain accept(), not Cloudflare's hibernating sockets: the timer keeps this object awake while anyone plays,
    // and with nobody connected it goes to sleep by itself.
    server.accept();
    const guest = this.room.connect(server);
    server.addEventListener('message', event => this.safely(() => guest.message(event.data)));
    const closed = () => this.safely(() => { guest.closed(); this.runTimer(); });
    server.addEventListener('close', closed);
    server.addEventListener('error', closed);
    this.runTimer();
    return new Response(null, { status: 101, webSocket: browser });
  }

  private runTimer() {
    if (this.room.empty) { if (this.timer !== undefined) clearInterval(this.timer); this.timer = undefined; }
    else this.timer ??= setInterval(() => this.safely(() => { this.room.step(); this.runTimer(); }), STEP_MS);
  }

  /** After an unexpected error, memory and save may differ. Restart from the save, and browsers reconnect. */
  private safely(work: () => void) {
    try { work(); } catch (error) {
      console.error('World error, restarting from the save', error);
      this.ctx.abort('World error');
    }
  }
}
